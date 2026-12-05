import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import checkIfOrcidExists from './checkIfOrcidExists';
import { consumeOrcidAuthorization } from './orcidState';
import { clearStoredAuthToken, extractAuthToken, storeAuthToken } from 'api/auth/session';
import { TaxonomicExpert, Dict } from 'app/Types';

const ORCID_TOKEN_URL = `${import.meta.env.VITE_API_URL}/orcid/token`;
const MARKETPLACE_API_TOKEN = import.meta.env.VITE_MARKETPLACE_API_TOKEN;

interface OrcidUserData {
    orcid: string;
    name: string;
    email?: string;
}

interface OrcidLoginResult {
    userData: OrcidUserData;
    existingExpert: TaxonomicExpert | null;
}

type ExpertEmailDataResponse = {
    taxonomic_expert?: Dict;
    taxonomicExpert?: Dict;
    user_email?: string;
    email_source?: string;
};

const attachEmailToExpert = (expert: TaxonomicExpert | null, email: string | null): TaxonomicExpert | null => {
    if (!expert || !email) {
        return expert;
    }

    const normalizedEmail = email.trim();
    if (!normalizedEmail) {
        return expert;
    }

    const candidate = expert as unknown as Dict;
    const content = candidate.attributes?.content as Dict | undefined;

    const expertRecord = (
        candidate.taxonomicExpert
        ?? candidate.taxonomic_expert
        ?? content?.taxonomicExpert
        ?? content?.taxonomic_expert
        ?? (content && typeof content === 'object' ? content : null)
        ?? candidate
    ) as Dict | undefined;

    if (!expertRecord || typeof expertRecord !== 'object') {
        return expert;
    }

    const person = (
        expertRecord['schema:person']
        ?? expertRecord.person
        ?? {}
    ) as Dict;

    const nextPerson: Dict = {
        ...person,
        'schema:email': normalizedEmail,
        email: normalizedEmail,
    };

    const expertId = (
        expertRecord['@id']
        ?? candidate.id
        ?? candidate['@id']
        ?? candidate.attributes?.id
    );
    if (typeof expertId !== 'string' || expertId.trim().length === 0) {
        return expert;
    }

    const nextExpertRecord: Dict = {
        ...expertRecord,
        'schema:person': nextPerson,
    };

    return {
        taxonomicExpert: {
            ...nextExpertRecord,
            '@id': expertId,
        },
    };
};

const extractExpertRecord = (candidate: unknown): Dict | null => {
    if (!candidate || typeof candidate !== 'object') {
        return null;
    }

    const source = candidate as Dict;
    const content = source.attributes?.content as Dict | undefined;

    const normalizedRecord = (
        source.taxonomicExpert
        ?? source.taxonomic_expert
        ?? source.attributes?.content?.taxonomicExpert
        ?? source.attributes?.content?.taxonomic_expert
        ?? content
        ?? source
    ) as Dict | undefined;

    if (!normalizedRecord || typeof normalizedRecord !== 'object') {
        return null;
    }

    // Some payloads are doubly wrapped (e.g. { taxonomicExpert: { taxonomicExpert: {...} } }).
    if (normalizedRecord.taxonomicExpert && typeof normalizedRecord.taxonomicExpert === 'object') {
        return extractExpertRecord(normalizedRecord.taxonomicExpert);
    }

    if (normalizedRecord.taxonomic_expert && typeof normalizedRecord.taxonomic_expert === 'object') {
        return extractExpertRecord(normalizedRecord.taxonomic_expert);
    }

    return normalizedRecord;
};

export function useOrcidCallback() {
    const [userData, setUserData] = useState<OrcidUserData | null>(null);
    const [existingExpert, setExistingExpert] = useState<TaxonomicExpert | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    const urlParams = new URLSearchParams(globalThis.location.search);
    const code = urlParams.get('code');
    const state = urlParams.get('state');
    const providerError = urlParams.get('error');
    const callbackStarted = useRef(false);

    useEffect(() => {
        if ((!code && !providerError) || callbackStarted.current) return;
        callbackStarted.current = true;

        // Remove credentials from browser history before any asynchronous work.
        const url = new URL(globalThis.location.href);
        for (const key of ['code', 'state', 'error', 'error_description', 'error_uri']) {
            url.searchParams.delete(key);
        }
        globalThis.history.replaceState({}, document.title, url.pathname + url.search + url.hash);

        (async () => {
            setIsLoading(true);
            try {
                const verifier = consumeOrcidAuthorization(state);
                if (providerError || !code || !state || !verifier) {
                    throw new Error('ORCID authorization was cancelled, expired or did not match this browser. Please sign in again.');
                }
                const data = await loginWithOrcid(code, state, verifier);
                setUserData(data.userData);
                setExistingExpert(data.existingExpert);
            } catch (err: any) {
                setError(err.message);
            } finally {
                setIsLoading(false);
            }
        })();
    }, [code, state, providerError]);

    const resolveExpertId = (expert: TaxonomicExpert | null): string | null => {
        if (!expert) {
            return null;
        }

        const candidate = expert as unknown as Dict;
        const expertRecord = (
            candidate.taxonomicExpert
            ?? candidate.taxonomic_expert
            ?? candidate.attributes?.content?.taxonomicExpert
            ?? candidate.attributes?.content?.taxonomic_expert
            ?? candidate.attributes?.content
            ?? candidate
        ) as Dict | undefined;

        const resolvedId = (
            expertRecord?.['@id']
            ?? candidate.id
            ?? candidate['@id']
            ?? candidate.attributes?.id
        );

        return typeof resolvedId === 'string' && resolvedId.trim().length > 0
            ? resolvedId
            : null;
    };

    const fetchExpertEmailData = async (expertId: string, accessToken: string): Promise<string | null> => {
        try {
            const response = await axios.get<ExpertEmailDataResponse>(
                `${import.meta.env.VITE_API_URL}/cordra/experts/${encodeURIComponent(expertId)}/email-data`,
                {
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                        ...(MARKETPLACE_API_TOKEN ? { 'x-marketplace-token': MARKETPLACE_API_TOKEN } : {}),
                    },
                }
            );

            const payload = response.data;
            const expertRecord = (
                extractExpertRecord(payload.taxonomic_expert)
                ?? extractExpertRecord(payload.taxonomicExpert)
                ?? extractExpertRecord(payload)
            );
            const person = (expertRecord?.['schema:person'] ?? expertRecord?.person) as Dict | undefined;
            const emailFromPerson = person?.['schema:email'] ?? person?.email;

            if (typeof emailFromPerson === 'string' && emailFromPerson.trim().length > 0) {
                return emailFromPerson.trim();
            }

            const userEmail = payload.user_email;
            if (typeof userEmail === 'string' && userEmail.trim().length > 0 && !userEmail.endsWith('@orcid.invalid')) {
                return userEmail.trim();
            }

            return null;
        } catch (error) {
            console.error('Failed to retrieve expert email-data:', error);
            return null;
        }
    };

    async function loginWithOrcid(code: string, state: string, verifier: string): Promise<OrcidLoginResult> {
        try {
            clearStoredAuthToken();

            const response = await axios.post(
                ORCID_TOKEN_URL,
                { code, state, verifier },
                {
                    headers: MARKETPLACE_API_TOKEN
                        ? { 'x-marketplace-token': MARKETPLACE_API_TOKEN }
                        : undefined
                }
            );

            if (response.status !== 200) {
                throw new Error('Failed to login with ORCID');
            }

            const authToken = extractAuthToken(response.data);
            if (!authToken) throw new Error('ORCID session token is missing.');
            storeAuthToken(authToken);

            // ORCID response has structure: { access_token, token_type, user: { id, email, is_verified, ... } }
            // The ORCID is stored in user.email as "ORCID@orcid.invalid"
            const userData_obj = (response.data as Record<string, unknown>).user as Record<string, unknown> | undefined;
            
            if (!userData_obj) {
                throw new Error('User data not found in token response');
            }

            // Extract ORCID from email field (format: "0009-0004-5632-8045@orcid.invalid")
            const emailFromUser = userData_obj.email as string | undefined;
            const claimedOrcid = userData_obj.orcid_id;
            const orcidValue = typeof claimedOrcid === 'string'
                ? claimedOrcid.trim()
                : (emailFromUser?.endsWith('@orcid.invalid')
                    ? emailFromUser.slice(0, -'@orcid.invalid'.length).trim()
                    : null);
            
            // Try to get name from user object (if available)
            const nameValue = (userData_obj.name as string) ?? (userData_obj['schema:name'] as string) ?? '';
            
            if (!orcidValue || typeof orcidValue !== 'string') {
                throw new Error('ORCID not found in token response');
            }

            const userData: OrcidUserData = {
                orcid: orcidValue,
                name: typeof nameValue === 'string' ? nameValue : '',
                ...(typeof userData_obj.email === 'string' && !userData_obj.email.includes('@orcid.invalid') ? { email: userData_obj.email } : {}),
            };
            
            const existingExpert = await checkIfOrcidExists(userData.orcid, true);
            const expertId = resolveExpertId(existingExpert);
            const ownedRecord = extractExpertRecord(existingExpert);
            const ownedPerson = ownedRecord?.['schema:person'] as Dict | undefined;
            const storedEmail = ownedPerson?.['schema:email'];
            const resolvedEmail = typeof storedEmail === 'string' && storedEmail.trim()
                ? storedEmail.trim()
                : expertId
                    ? await fetchExpertEmailData(expertId, authToken)
                    : null;

            const userDataWithEmail: OrcidUserData = resolvedEmail
                ? { ...userData, email: resolvedEmail }
                : userData;
            const existingExpertWithEmail = attachEmailToExpert(existingExpert, resolvedEmail);

            return {
                userData: userDataWithEmail,
                existingExpert: existingExpertWithEmail
            };
        } catch (error: any) {
            clearStoredAuthToken();
            if (axios.isAxiosError(error)) {
                const detail = error.response?.data?.detail;
                throw new Error(typeof detail === 'string' ? detail : 'Failed to login with ORCID');
            }

            console.error('Unexpected ORCID login error:', error);
            throw new Error('Failed to login with ORCID');
        }
    }

    return { userData, existingExpert, isLoading, error };
}
