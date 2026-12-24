import { useEffect, useMemo, useState } from 'react';
import { Container, Row, Col, Card } from 'react-bootstrap';

/* Import Sources */
import TaxonomicExpertFormJSON from 'sources/forms/TaxonomicExpertForm.json';
import TaxonomicServiceFormJSON from 'sources/forms/TaxonomicServiceForm.json';

/* Import Components */
import Header from 'components/general/header/Header';
import Footer from 'components/general/footer/Footer';
import { BreadCrumbs } from 'components/general/CustomComponents';
import FormBuilder from 'components/general/FormComponents/FormBuilder';
import PrivacyControls from 'components/taxonomicExpert/components/PrivacyControls';
import PrivateEvidence from 'components/taxonomicExpert/components/PrivateEvidence';
import ServiceEmailLogin from 'components/general/FormComponents/ServiceEmailLogin';
import { Color, getColor } from '../ColorPage';
import { useOrcidCallback } from 'api/orcid/auth';
import { beginOrcidAuthorization } from 'api/orcid/orcidState';
import { clearStoredAuthToken } from 'api/auth/session';
import checkIfEmailExists from 'api/email/checkIfEmailExists';
import requestUserToken from 'api/email/UserToken';
import { codeFailure, type CodeFailure } from 'api/email/codeFeedback';
import { useCodeRetry } from 'api/email/useCodeRetry';
import verifyUserToken from 'api/email/VerifyUserToken.ts';
import linkOrcidEmail from 'api/auth/LinkOrcidEmail';
import { Dict, TaxonomicExpert } from 'app/Types';
import { cloneDeep } from 'lodash';
import {
    clearRegistrationSession,
    getRegistrationSession,
    RegistrationLoginMethod,
    RegistrationOrcidUserData,
    updateRegistrationSession
} from 'api/auth/registrationSession';

const EMAIL_JSON_PATH = "$['schema:person']['schema:email']";
const NAME_JSON_PATH = "$['schema:person']['schema:name']";
const ORCID_JSON_PATH = "$['schema:person']['schema:orcid']";
const NO_ORCID_JSON_PATH = "$['schema:person']['schema:noOrcid']";

const getExpertDraftValues = (expert: TaxonomicExpert | null): Dict => {
    if (!expert) {
        return {};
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

    if (!expertRecord || typeof expertRecord !== 'object') {
        return {};
    }

    return cloneDeep(expertRecord);
};

const TaxonomicForm = () => {
    const [erasureRequested, setErasureRequested] = useState(false);
    const [completed, setCompleted] = useState<boolean>(false);
    const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
    const [serviceEmailVerified, setServiceEmailVerified] = useState<boolean>(false);
    const [moreLogin, setMoreLogin] = useState<boolean>(false);
    const [email, setEmail] = useState<string>('');
    const [expertExists, setExpertExists] = useState<TaxonomicExpert | null>(null);
    const [loginError, setLoginError] = useState<string>('');
    const [loginInfo, setLoginInfo] = useState<string>('');
    const [pendingEmail, setPendingEmail] = useState<string>('');
    const [tokenRequested, setTokenRequested] = useState<boolean>(false);
    const [isResendingToken, setIsResendingToken] = useState<boolean>(false);
    const [isSubmittingCode, setIsSubmittingCode] = useState(false);
    const retry = useCodeRetry();
    const showCodeFailure = (failure: CodeFailure) => {
        setLoginInfo('');
        setLoginError(failure.message);
        retry.apply(failure);
    };
    const [loginMethod, setLoginMethod] = useState<RegistrationLoginMethod | null>(null);
    const [orcidUserData, setOrcidUserData] = useState<RegistrationOrcidUserData | null>(null);
    const [isSessionHydrated, setIsSessionHydrated] = useState<boolean>(!globalThis.location.pathname.includes('/te'));
    const [isSessionSyncEnabled, setIsSessionSyncEnabled] = useState<boolean>(true);

    const { userData, existingExpert: orcidCallbackExpert, isLoading: isOrcidCallbackLoading, error } = useOrcidCallback();

    const isExpertForm = globalThis.location.pathname.includes('/te');
    const isServiceForm = globalThis.location.pathname.includes('/ts');
    const isReferenceCollectionForm = globalThis.location.pathname.includes('/rf');

    let title = 'Suggest a new taxonomic e-service';
    if (isExpertForm) {
        title = 'Register as a new taxonomic expert';
    } else if (isReferenceCollectionForm) {
        title = 'Reference collections are handled by the help desk';
    }

    let description = 'Use this form to suggest new taxonomic e-services or tools that should be listed in the CETAF Marketplace.\nPlease fill in the required fields and add as much additional information as you can.\nThe CETAF secretariat will review and curate your submission before adding it to the marketplace.\nTo be accepted it needs to be a taxonomic tool or service and it needs to be of sufficient quality\nPlease propose only services that are in production and maintained.';
    if (isExpertForm) {
        description = 'Welcome to the Taxonomic Expert form. This registration form allows you to create a public profile in the CETAF Taxonomic e-Service and Expertise Marketplace.\n\nFor each field, we explain why the information is requested and how it will be used. The information you provide is intended to help others discover, understand and contact taxonomic experts and service providers.\n\nParticipation is voluntary. You will be asked to give explicit consent before submitting your profile.';
    } else if (isReferenceCollectionForm) {
        description = 'Reference collections are managed through the help desk. Please email support@dissco.jitbit.com and the team will help you with your request.';
    }

    const sended = isExpertForm
        ? 'Your submission is received and will be processed by the Marketplace! A CETAF administrator will review the request. The review can take up to 5 working days. Your profile will be published on the Marketplace once the review is completed.\nThank you for using the Taxonomic Marketplace!'
        : 'Your submission is received and will be processed by the Marketplace! A CETAF administrator will review and score the taxonomic service. When the score is sufficient, the service will be published in the Marketplace catalog.\nThank you for using the Taxonomic Marketplace!';

    const formTemplate = isExpertForm ? TaxonomicExpertFormJSON : TaxonomicServiceFormJSON;
    const color = `fs-2 tc-${getColor(globalThis.location)}` as Color;
    const submissionHeading = completed ? 'Submission received' : title;
    const submissionDescription = completed ? sended : description;

    useEffect(() => {
        if (!isExpertForm) {
            return;
        }

        const sessionState = getRegistrationSession();
        setCompleted(sessionState.completed === true);
        setIsLoggedIn(sessionState.isLoggedIn === true);
        setMoreLogin(sessionState.moreLogin === true);
        setEmail(sessionState.verifiedEmail ?? '');
        setExpertExists(sessionState.expertProfile ?? null);
        setPendingEmail(sessionState.pendingEmail ?? '');
        setTokenRequested(sessionState.tokenRequested === true);
        setLoginMethod(sessionState.loginMethod ?? null);
        setOrcidUserData(sessionState.orcidUserData ?? null);
        setIsSessionHydrated(true);
    }, [isExpertForm]);

    useEffect(() => {
        if (!isExpertForm || !isSessionHydrated || !isSessionSyncEnabled) {
            return;
        }

        updateRegistrationSession({
            completed,
            expertProfile: expertExists,
            isLoggedIn,
            loginMethod: loginMethod ?? undefined,
            moreLogin,
            orcidUserData,
            pendingEmail,
            tokenRequested,
            verifiedEmail: email,
        });
    }, [completed, email, expertExists, isExpertForm, isLoggedIn, isSessionHydrated, isSessionSyncEnabled, loginMethod, moreLogin, orcidUserData, pendingEmail, tokenRequested]);

    useEffect(() => {
        if (!userData || isOrcidCallbackLoading) {
            return;
        }

        const applyValidatedOrcidLogin = async () => {
            const existingOrcidExpert = orcidCallbackExpert;
            const draftValues = getExpertDraftValues(existingOrcidExpert);

            setOrcidUserData(userData);
            setEmail(userData.email ?? '');
            setExpertExists(existingOrcidExpert);
            setIsLoggedIn(true);
            setLoginMethod('orcid');
            setTokenRequested(false);
            setPendingEmail('');
            setLoginError('');
            setLoginInfo('');

            updateRegistrationSession({
                draftValues,
                expertProfile: existingOrcidExpert,
                isLoggedIn: true,
                loginMethod: 'orcid',
                orcidUserData: userData,
                pendingEmail: '',
                tokenRequested: false,
                verifiedEmail: userData.email,
            });
        };

        void applyValidatedOrcidLogin().catch(() => {
            setLoginError('Unable to validate ORCID profile. Please try again.');
        });
    }, [isOrcidCallbackLoading, orcidCallbackExpert, userData]);

    const redirectToOrcidAuth = async () => {
        setLoginError('');
        try {
            globalThis.location.href = await beginOrcidAuthorization();
        } catch {
            setLoginError('Unable to start ORCID login. Please try again or sign in by email.');
        }
    };

    const handleGoBackToExpertSearch = () => {
        clearRegistrationSession();
        globalThis.location.href = '/search?serviceType=taxonomicExpert';
    };

    const handleClearOrcidSession = () => {
        retry.reset();
        clearRegistrationSession();
        clearStoredAuthToken();
        setIsSessionSyncEnabled(true);
        setCompleted(false);
        setIsLoggedIn(false);
        setMoreLogin(false);
        setEmail('');
        setExpertExists(null);
        setErasureRequested(false);
        setLoginError('');
        setLoginInfo('');
        setPendingEmail('');
        setTokenRequested(false);
        setIsResendingToken(false);
        setLoginMethod(null);
        setOrcidUserData(null);
    };

    const handleSubmissionCompleted = () => {
        setCompleted(true);

        if (!isExpertForm) {
            return;
        }

        setIsSessionSyncEnabled(false);
        clearRegistrationSession();
    };

    const handleResendToken = async () => {
        if (retry.requestBlocked || isResendingToken || isSubmittingCode) return;
        setLoginInfo('');
        if (!pendingEmail) {
            setLoginError('No email available to resend the token.');
            return;
        }

        setIsResendingToken(true);
        const tokenRequestSucceeded = await requestUserToken(pendingEmail);
        setIsResendingToken(false);

        if (!tokenRequestSucceeded.ok) {
            showCodeFailure(tokenRequestSucceeded);
            return;
        }

        retry.reset();
        setLoginError('');
        setLoginInfo('A new verification token has been sent. Check your email inbox.');
    };

    const lockedFieldValues = useMemo<Record<string, unknown>>(() => {
        const lockedValues: Record<string, unknown> = {};

        if (loginMethod === 'email' && email) {
            lockedValues[EMAIL_JSON_PATH] = email;
            // An email login does not prove control of an ORCID. Existing
            // profile identifiers remain immutable; new users sign in with ORCID.
            const person = getExpertDraftValues(expertExists)['schema:person'];
            const storedOrcid = person?.['schema:orcid'] ?? person?.orcid;
            lockedValues[ORCID_JSON_PATH] = typeof storedOrcid === 'string' ? storedOrcid : '';
            lockedValues[NO_ORCID_JSON_PATH] = !storedOrcid;
        }

        if (loginMethod === 'orcid') {
            if (orcidUserData?.orcid) {
                lockedValues[ORCID_JSON_PATH] = orcidUserData.orcid;
                lockedValues[NO_ORCID_JSON_PATH] = false;
            }
            if (orcidUserData?.email) {
                lockedValues[EMAIL_JSON_PATH] = orcidUserData.email;
            }
            if (orcidUserData?.name && !expertExists) {
                lockedValues[NAME_JSON_PATH] = orcidUserData.name;
            }
        }

        return lockedValues;
    }, [email, loginMethod, orcidUserData, expertExists]);

    const currentOrcidEmail = orcidUserData?.email ?? email;
    const hasVerifiedOrcidEmail = typeof currentOrcidEmail === 'string' && currentOrcidEmail.trim() !== '';
    const requiresOrcidEmailVerification = isExpertForm
        && isLoggedIn
        && loginMethod === 'orcid'
        && !hasVerifiedOrcidEmail;

    const handleOrcidEmailVerificationSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (isSubmittingCode || isResendingToken || retry.locked || (!tokenRequested && retry.requestBlocked)) return;
        setIsSubmittingCode(true);
        setLoginInfo('');
        try {

        const form = event.currentTarget;
        const emailInput = form.elements.namedItem('orcidEmail') as HTMLInputElement | null;
        const emailConfirmInput = form.elements.namedItem('orcidEmailConfirm') as HTMLInputElement | null;
        const tokenInput = form.elements.namedItem('orcidEmailToken') as HTMLInputElement | null;
        const emailValue = emailInput?.value.trim() ?? '';
        const emailConfirmValue = emailConfirmInput?.value.trim() ?? '';
        const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue);

        if (tokenRequested) {
            const tokenValue = tokenInput?.value.trim() || '';
            if (!tokenValue) {
                setLoginError('Please enter the verification token.');
                return;
            }

            try {
                if (!orcidUserData?.orcid) {
                    throw new Error('Your ORCID session is missing. Please sign in again.');
                }
                // Keep the ORCID identity in the signed token when linking email.
                await linkOrcidEmail(pendingEmail, tokenValue, orcidUserData.orcid);
            } catch (error) {
                showCodeFailure(codeFailure(error, 'Unable to verify this email for your ORCID account. Check the code and try again.'));
                return;
            }

            // The email code has now been consumed. If the lookup fails or
            // identifies a different existing profile, do not open a new form.
            try {
                const existingEmailExpert = await checkIfEmailExists(pendingEmail, true);
                const existingId = existingEmailExpert?.taxonomicExpert?.['@id'];
                const currentId = expertExists?.taxonomicExpert?.['@id'];
                if (existingEmailExpert && (!currentId || existingId !== currentId)) {
                    handleClearOrcidSession();
                    setLoginError('This verified email is associated with an existing profile. Sign in by email or contact Marketplace support.');
                    return;
                }
            } catch {
                handleClearOrcidSession();
                setLoginError('Unable to verify your existing profile. Please sign in again before creating a profile.');
                return;
            }

            const updatedOrcidUserData: RegistrationOrcidUserData = orcidUserData
                ? { ...orcidUserData, email: pendingEmail }
                : { email: pendingEmail };

            setOrcidUserData(updatedOrcidUserData);
            setEmail(pendingEmail);
            setTokenRequested(false);
            setPendingEmail('');
            setLoginError('');
            setLoginInfo('');

            updateRegistrationSession({
                orcidUserData: updatedOrcidUserData,
                pendingEmail: '',
                tokenRequested: false,
                verifiedEmail: pendingEmail,
            });
            return;
        }

        if (!emailValid) {
            setLoginError('Invalid email.');
            return;
        }

        if (emailValue !== emailConfirmValue) {
            setLoginError('Email addresses do not match.');
            return;
        }

        // Ownership and any duplicate profile must be checked after the email
        // code has been verified, never via an unverified lookup.
        const tokenRequestSucceeded = await requestUserToken(emailValue);
        if (!tokenRequestSucceeded.ok) {
            showCodeFailure(tokenRequestSucceeded);
            return;
        }

        setPendingEmail(emailValue);
        setTokenRequested(true);
        setLoginError('');
        setLoginInfo('Verification token sent. Check your email and enter the token below.');

        updateRegistrationSession({
            pendingEmail: emailValue,
            tokenRequested: true,
        });
        } finally {
            setIsSubmittingCode(false);
        }
    };

    return (
        <div className="h-100 d-flex flex-column">
            <Header />

            <Container fluid className="flex-grow-1 overflow-scroll">
                <Row className="h-100">
                    <Col xs={{ span: 10, offset: 1 }} lg={{ span: 6, offset: 3 }} className="h-100 pt-4 pt-lg-5 pb-4">
                        <Row>
                            <Col>
                                <BreadCrumbs />
                            </Col>
                        </Row>
                        {isExpertForm && !isLoggedIn && (
                            <Col>
                                <Row>
                                    <Col>
                                        <p className="fs-4 mt-3">
                                            Use this form to register as a taxonomic expert for the Marketplace. If your email or ORCID already exists, your previously submitted profile will be loaded so you can update it.
                                        </p>
                                    </Col>
                                </Row>
                                <Row>
                                    <Col>
                                        <Card className="w-100 px-4 py-3 mt-3">
                                            <Row>
                                                <Col>
                                                    <h2 className="fs-4">Login with ORCID</h2>
                                                    <p className="mt-2">
                                                        To proceed, please log in using your ORCID account. This ensures that your submission is linked to your professional profile.
                                                    </p>
                                                    <div className="d-flex justify-content-between align-items-center mt-3">
                                                        <button
                                                            className="btn btn-primary"
                                                            onClick={redirectToOrcidAuth}
                                                            type="button"
                                                        >
                                                            Login with ORCID
                                                        </button>
                                                        <button
                                                            className="btn btn-link p-0 ms-2"
                                                            style={{ fontSize: '0.95rem' }}
                                                            onClick={() => setMoreLogin((currentValue) => !currentValue)}
                                                            type="button"
                                                        >
                                                            more
                                                        </button>
                                                    </div>
                                                    {error && <p className="text-danger mt-3">{error}</p>}
                                                </Col>
                                            </Row>
                                        </Card>
                                    </Col>
                                </Row>
                            </Col>
                        )}
                        {moreLogin && isExpertForm && !isLoggedIn && (
                            <Row className="my-3">
                                <Col>
                                    <div className="d-flex align-items-center justify-content-center">
                                        <hr className="flex-grow-1" />
                                        <span className="mx-3 text-muted">or</span>
                                        <hr className="flex-grow-1" />
                                    </div>
                                </Col>
                            </Row>
                        )}
                        {moreLogin && isExpertForm && !isLoggedIn && (
                            <Row className="mt-3">
                                <Col>
                                    <Card className="w-100 px-4 py-3">
                                        <Row>
                                            <Col>
                                                <div>
                                                    <div className="d-flex justify-content-between align-items-center mb-3">
                                                        <h2 className="fs-4 mb-0">Register with an Email</h2>
                                                    </div>
                                                    <form
                                                        onSubmit={async (event) => {
                                                            event.preventDefault();
                                                            if (isSubmittingCode || isResendingToken || retry.locked || (!tokenRequested && retry.requestBlocked)) return;
                                                            setIsSubmittingCode(true);
                                                            setLoginInfo('');
                                                            try {
                                                            const form = event.currentTarget;
                                                            const emailInput = form.elements.namedItem('email') as HTMLInputElement | null;
                                                            const emailConfirmInput = form.elements.namedItem('emailConfirm') as HTMLInputElement | null;
                                                            const tokenInput = form.elements.namedItem('token') as HTMLInputElement | null;
                                                            const emailValue = emailInput?.value.trim() ?? '';
                                                            const emailConfirmValue = emailConfirmInput?.value.trim() ?? '';
                                                            const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue);

                                                            if (tokenRequested) {
                                                                const tokenValue = tokenInput?.value.trim() || '';
                                                                if (!tokenValue) {
                                                                    setLoginError('Please enter the verification token.');
                                                                    return;
                                                                }

                                                                const isTokenValid = await verifyUserToken(pendingEmail, tokenValue);
                                                                if (!isTokenValid.ok) {
                                                                    showCodeFailure(isTokenValid);
                                                                    return;
                                                                }

                                                                // Look up pending profiles only after the email code is verified.
                                                                const authenticatedEmail = pendingEmail;
                                                                let existingEmailExpert: TaxonomicExpert | null;
                                                                try {
                                                                    existingEmailExpert = await checkIfEmailExists(authenticatedEmail, true);
                                                                } catch {
                                                                    clearStoredAuthToken();
                                                                    setTokenRequested(false);
                                                                    setLoginError('Unable to verify your existing profile. Please request a new code and try again.');
                                                                    updateRegistrationSession({ tokenRequested: false, isLoggedIn: false, expertProfile: null });
                                                                    return;
                                                                }
                                                                const draftValues = getExpertDraftValues(existingEmailExpert);

                                                                setExpertExists(existingEmailExpert);
                                                                setEmail(authenticatedEmail);
                                                                setIsLoggedIn(true);
                                                                setLoginMethod('email');
                                                                setTokenRequested(false);
                                                                setPendingEmail('');
                                                                setLoginError('');
                                                                setLoginInfo('');

                                                                updateRegistrationSession({
                                                                    draftValues,
                                                                    expertProfile: existingEmailExpert,
                                                                    isLoggedIn: true,
                                                                    loginMethod: 'email',
                                                                    pendingEmail: '',
                                                                    tokenRequested: false,
                                                                    verifiedEmail: authenticatedEmail,
                                                                });
                                                                return;
                                                            }

                                                            if (!emailValid) {
                                                                setLoginError('Invalid email.');
                                                                return;
                                                            }
                                                            if (emailValue !== emailConfirmValue) {
                                                                setLoginError('Email addresses do not match.');
                                                                return;
                                                            }

                                                            // Do not search private profiles before email verification.
                                                            const tokenRequestSucceeded = await requestUserToken(emailValue);
                                                            if (!tokenRequestSucceeded.ok) {
                                                                showCodeFailure(tokenRequestSucceeded);
                                                                return;
                                                            }

                                                            setLoginMethod('email');
                                                            setPendingEmail(emailValue);
                                                            setTokenRequested(true);
                                                            setLoginError('');
                                                            setLoginInfo('Verification token sent. Check your email and enter the token below.');

                                                            updateRegistrationSession({
                                                                loginMethod: 'email',
                                                                pendingEmail: emailValue,
                                                                tokenRequested: true,
                                                            });
                                                            } finally {
                                                                setIsSubmittingCode(false);
                                                            }
                                                        }}
                                                    >
                                                        <div className="mb-3">
                                                            <label htmlFor="email" className="form-label">Email address</label>
                                                            <input
                                                                type="email"
                                                                className={`form-control${loginError ? ' is-invalid' : ''}`}
                                                                id="email"
                                                                name="email"
                                                                onChange={() => { retry.reset(); setLoginError(''); }}
                                                                defaultValue={pendingEmail}
                                                                disabled={tokenRequested}
                                                                required
                                                            />
                                                        </div>
                                                        <div className="mb-3">
                                                            <label htmlFor="emailConfirm" className="form-label">Confirm Email address</label>
                                                            <input
                                                                type="email"
                                                                className={`form-control${loginError ? ' is-invalid' : ''}`}
                                                                id="emailConfirm"
                                                                name="emailConfirm"
                                                                defaultValue={pendingEmail}
                                                                disabled={tokenRequested}
                                                                required
                                                            />
                                                        </div>

                                                        {tokenRequested && (
                                                            <div className="mb-3">
                                                                <label htmlFor="token" className="form-label">Verification token</label>
                                                                <input
                                                                    type="text"
                                                                    className={`form-control${loginError ? ' is-invalid' : ''}`}
                                                                    id="token"
                                                                    name="token"
                                                                    autoComplete="one-time-code"
                                                                    disabled={retry.locked || isSubmittingCode}
                                                                    required
                                                                />
                                                            </div>
                                                        )}

                                                        <button type="submit" className="btn btn-primary mt-2" disabled={isSubmittingCode || isResendingToken || retry.locked || (!tokenRequested && retry.requestBlocked)}>
                                                            {isSubmittingCode ? 'Please wait...' : tokenRequested ? 'Verify token' : 'Register'}
                                                        </button>
                                                        {tokenRequested && (
                                                            <button
                                                                type="button"
                                                                className="btn btn-link mt-2 ms-2"
                                                                onClick={handleResendToken}
                                                                disabled={isResendingToken || isSubmittingCode || retry.requestBlocked}
                                                            >
                                                                {isResendingToken ? 'Resending...' : 'Resend token'}
                                                            </button>
                                                        )}
                                                        {tokenRequested && (
                                                            <button
                                                                type="button"
                                                                className="btn btn-link mt-2 ms-2"
                                                                onClick={() => {
                                                                    retry.reset();
                                                                    setTokenRequested(false);
                                                                    setPendingEmail('');
                                                                    setExpertExists(null);
                                                                    setLoginError('');
                                                                    setLoginInfo('');
                                                                    setIsResendingToken(false);
                                                                }}
                                                            >
                                                                Use another email
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            className="btn btn-link mt-2 ms-2"
                                                            onClick={handleGoBackToExpertSearch}
                                                        >
                                                            Go back to search expert
                                                        </button>
                                                        {loginInfo && <div className="text-success mt-2">{loginInfo}</div>}
                                                        {loginError && <div className="text-danger mt-2" role="alert">{retry.expired ? 'You can now request a new code.' : loginError}{retry.seconds > 0 && ` Try again in ${retry.seconds} seconds.`}</div>}
                                                    </form>
                                                </div>
                                            </Col>
                                        </Row>
                                    </Card>
                                </Col>
                            </Row>
                        )}
                        {isServiceForm && !serviceEmailVerified && (
                            <ServiceEmailLogin onVerified={() => setServiceEmailVerified(true)} />
                        )}
                        {isReferenceCollectionForm ? (
                            <Row className="mt-3">
                                <Col>
                                    <Card className="w-100 px-4 py-3">
                                        <Row>
                                            <Col>
                                                <h1 className={color}>
                                                    {submissionHeading}
                                                </h1>
                                                <p className="mt-3 fs-4" style={{ whiteSpace: 'pre-line' }}>
                                                    {submissionDescription}
                                                </p>
                                            </Col>
                                        </Row>
                                        <Row className="mt-3">
                                            <Col>
                                                <p className="fs-4 mb-2">
                                                    Please send your request to the help desk:
                                                </p>
                                                <a href="mailto:support@dissco.jitbit.com" className="tc-tertiary fs-4 fw-lightBold">
                                                    support@dissco.jitbit.com
                                                </a>
                                            </Col>
                                        </Row>
                                    </Card>
                                </Col>
                            </Row>
                        ) : (isExpertForm ? isLoggedIn : (!isServiceForm || serviceEmailVerified)) && (
                            <Row className="mt-3">
                                <Col>
                                    <Card className="w-100 px-4 py-3">
                                        <Row>
                                            <Col>
                                                <h1 className={color}>
                                                    {submissionHeading}
                                                </h1>
                                                <p className="mt-3 fs-4" style={{ whiteSpace: 'pre-line' }}>
                                                    {submissionDescription}
                                                </p>
                                            </Col>
                                        </Row>
                                        {!completed && requiresOrcidEmailVerification && (
                                            <OrcidEmailVerificationCard
                                                loginError={loginError}
                                                loginInfo={loginInfo}
                                                pendingEmail={pendingEmail}
                                                tokenRequested={tokenRequested}
                                                isResendingToken={isResendingToken}
                                                isSubmittingCode={isSubmittingCode}
                                                retry={retry}
                                                onSubmit={handleOrcidEmailVerificationSubmit}
                                                onResend={handleResendToken}
                                                onClearSession={handleClearOrcidSession}
                                                onResetEmailFlow={() => {
                                                    retry.reset();
                                                    setTokenRequested(false);
                                                    setPendingEmail('');
                                                    setLoginError('');
                                                    setLoginInfo('');
                                                    setIsResendingToken(false);
                                                }}
                                            />
                                        )}
                                        {isExpertForm && !completed && !requiresOrcidEmailVerification && expertExists?.taxonomicExpert?.['@id'] &&
                                            <>
                                                <PrivacyControls id={expertExists.taxonomicExpert['@id']} onErasureRequested={setErasureRequested} />
                                                <PrivateEvidence expertId={expertExists.taxonomicExpert['@id']} erasurePending={erasureRequested} />
                                            </>}
                                        {!completed && isServiceForm && <div className="alert alert-info mt-3">If you name other people as authors or maintainers, inform them that the details are submitted for public listing. CETAF will review confirmation before publication.</div>}
                                        {!completed && !requiresOrcidEmailVerification && !erasureRequested && (
                                            <Row>
                                                <Col>
                                                    <FormBuilder
                                                        formTemplate={formTemplate}
                                                        OrcidData={orcidUserData ?? {}}
                                                        TaxonomicExpert={expertExists}
                                                        Email={email}
                                                        LockedFieldValues={lockedFieldValues}
                                                        OnResetRegistration={isExpertForm ? handleGoBackToExpertSearch : undefined}
                                                        SetCompleted={handleSubmissionCompleted}
                                                    />
                                                </Col>
                                            </Row>
                                        )}
                                        {completed && isExpertForm && (
                                            <Row className="mt-3">
                                                <Col>
                                                    <button
                                                        type="button"
                                                        className="btn btn-link p-0"
                                                        onClick={handleGoBackToExpertSearch}
                                                    >
                                                        Go back to search expert
                                                    </button>
                                                </Col>
                                            </Row>
                                        )}
                                    </Card>
                                </Col>
                            </Row>
                        )}
                    </Col>
                </Row>
            </Container>

            <Footer />
        </div>
    );
};

export default TaxonomicForm;

type OrcidEmailVerificationCardProps = {
    loginError: string;
    loginInfo: string;
    pendingEmail: string;
    tokenRequested: boolean;
    isResendingToken: boolean;
    isSubmittingCode: boolean;
    retry: ReturnType<typeof useCodeRetry>;
    onSubmit: (event: React.FormEvent<HTMLFormElement>) => Promise<void>;
    onResend: () => Promise<void>;
    onClearSession: () => void;
    onResetEmailFlow: () => void;
};

const OrcidEmailVerificationCard = ({
    loginError,
    loginInfo,
    pendingEmail,
    tokenRequested,
    isResendingToken,
    isSubmittingCode,
    retry,
    onSubmit,
    onResend,
    onClearSession,
    onResetEmailFlow,
}: OrcidEmailVerificationCardProps) => {
    return (
        <Row>
            <Col>
                <Card className="w-100 px-4 py-3 mt-3">
                    <Row>
                        <Col>
                            <h2 className="fs-4">Add and verify your email</h2>
                            <p className="mt-2">
                                ORCID verifies your identifier, not ownership of your contact email. Please verify your email with a login code to continue.
                            </p>
                            <form onSubmit={onSubmit}>
                                <div className="mb-3">
                                    <label htmlFor="orcidEmail" className="form-label">Email address</label>
                                    <input
                                        type="email"
                                        className={`form-control${loginError ? ' is-invalid' : ''}`}
                                        id="orcidEmail"
                                        name="orcidEmail"
                                        onChange={retry.reset}
                                        defaultValue={pendingEmail}
                                        disabled={tokenRequested}
                                        required
                                    />
                                </div>
                                <div className="mb-3">
                                    <label htmlFor="orcidEmailConfirm" className="form-label">Confirm Email address</label>
                                    <input
                                        type="email"
                                        className={`form-control${loginError ? ' is-invalid' : ''}`}
                                        id="orcidEmailConfirm"
                                        name="orcidEmailConfirm"
                                        defaultValue={pendingEmail}
                                        disabled={tokenRequested}
                                        required
                                    />
                                </div>

                                {tokenRequested && (
                                    <div className="mb-3">
                                        <label htmlFor="orcidEmailToken" className="form-label">Verification token</label>
                                        <input
                                            type="text"
                                            className={`form-control${loginError ? ' is-invalid' : ''}`}
                                            id="orcidEmailToken"
                                            name="orcidEmailToken"
                                            disabled={retry.locked || isSubmittingCode}
                                            autoComplete="one-time-code"
                                            required
                                        />
                                    </div>
                                )}

                                <button type="submit" className="btn btn-primary mt-2" disabled={isSubmittingCode || isResendingToken || retry.locked || (!tokenRequested && retry.requestBlocked)}>
                                    {isSubmittingCode ? 'Please wait...' : tokenRequested ? 'Verify token' : 'Request verification code'}
                                </button>
                                {tokenRequested && (
                                    <button
                                        type="button"
                                        className="btn btn-link mt-2 ms-2"
                                        onClick={() => {
                                            void onResend();
                                        }}
                                        disabled={isResendingToken || isSubmittingCode || retry.requestBlocked}
                                    >
                                        {isResendingToken ? 'Resending...' : 'Resend token'}
                                    </button>
                                )}
                                {tokenRequested && (
                                    <button
                                        type="button"
                                        className="btn btn-link mt-2 ms-2"
                                        onClick={onResetEmailFlow}
                                    >
                                        Use another email
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="btn btn-link mt-2 ms-2"
                                    onClick={onClearSession}
                                >
                                    Clear session
                                </button>
                                {loginInfo && <div className="text-success mt-2">{loginInfo}</div>}
                                {loginError && <div className="text-danger mt-2" role="alert">{retry.expired ? 'You can now request a new code.' : loginError}{retry.seconds > 0 && ` Try again in ${retry.seconds} seconds.`}</div>}
                            </form>
                        </Col>
                    </Row>
                </Card>
            </Col>
        </Row>
    );
};
