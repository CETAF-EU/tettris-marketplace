import axios from 'axios';

const STORAGE_KEY = 'marketplace-orcid-authorization';
const API = import.meta.env.VITE_API_URL;

type PendingAuthorization = { state: string; verifier: string };
type AuthorizationResponse = { state: string; authorization_url: string };

const hex = (bytes: Uint8Array) =>
    Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');

export async function beginOrcidAuthorization(): Promise<string> {
    const verifier = hex(globalThis.crypto.getRandomValues(new Uint8Array(32)));
    const challenge = hex(new Uint8Array(await globalThis.crypto.subtle.digest(
        'SHA-256', new TextEncoder().encode(verifier)
    )));
    const response = await axios.post<AuthorizationResponse>(
        `${API}/orcid/authorize`, { challenge },
        { headers: { 'x-marketplace-token': import.meta.env.VITE_MARKETPLACE_API_TOKEN } },
    );
    const { state, authorization_url } = response.data;
    const url = new URL(authorization_url);
    if (!/^[A-Za-z0-9_-]{43}$/.test(state)
        || url.protocol !== 'https:'
        || !['orcid.org', 'sandbox.orcid.org'].includes(url.host)
        || url.pathname !== '/oauth/authorize'
        || url.searchParams.get('state') !== state) {
        throw new Error('Invalid ORCID authorization response.');
    }
    const pending: PendingAuthorization = { state, verifier };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pending));
    return url.toString();
}

export function consumeOrcidAuthorization(state: string | null): string | null {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    if (!state || !raw) return null;
    try {
        const pending = JSON.parse(raw) as PendingAuthorization;
        return pending.state === state && /^[0-9a-f]{64}$/.test(pending.verifier)
            ? pending.verifier : null;
    } catch {
        return null;
    }
}
