import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Container, Form, Row, Table } from 'react-bootstrap';
import axios from 'axios';
import Header from 'components/general/header/Header';
import Footer from 'components/general/footer/Footer';
import PrivateEvidence from 'components/taxonomicExpert/components/PrivateEvidence';

type Kind = 'expert' | 'service';
type Status = 'proposed' | 'accepted' | 'rejected';
type Session = { token: string; email: string; role: 'administrator' | 'moderator' };
type RecordSummary = { id: string; name: string; status: Status };
type Detail = { record: Record<string, unknown>; revision: string; lifecycle: { status?: string }; third_party_confirmation_required: boolean };
type StaffAccount = { id: number; email: string; role: string; active: number };
type Invitation = { id: number; email: string; role: 'administrator' | 'moderator'; expires: number };
type PrivacyRequest = { record_id: string; status: string; requested_at: string; target_date?: string };
type Audit = { id: number; at: string; actor: string; action: string; record_id: string; reason: string };

const requestHeaders = (token?: string) => ({
    'x-marketplace-token': import.meta.env.VITE_MARKETPLACE_API_TOKEN,
    ...(token ? { Authorization: 'Bearer ' + token } : {}),
});
const statusLabels: Record<Status, string> = { proposed: 'Awaiting review', accepted: 'Approved', rejected: 'Rejected' };
const statusColors: Record<Status, string> = { proposed: 'warning', accepted: 'success', rejected: 'danger' };
const formatField = (field: string) => field.replace(/^(schema:|ods:)/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
const api = import.meta.env.VITE_API_URL + '/staff';
const errorMessage = (error: unknown) => {
    if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail;
        return typeof detail === 'string' ? detail : 'Unable to complete the request. Check the information and try again.';
    }
    return 'Unable to complete the request.';
};

function RecordValue({ value }: { value: unknown }) {
    if (value === null || value === undefined || value === '') return <span className="text-muted">Not provided</span>;
    if (Array.isArray(value)) return value.length ? <ul className="mb-0">{value.map((item, index) => <li key={index}><RecordValue value={item} /></li>)}</ul> : <span className="text-muted">None</span>;
    if (typeof value === 'object') return <dl className="mb-0">{Object.entries(value).map(([field, item]) =>
        <div key={field} className="mb-2"><dt className="fw-semibold">{formatField(field)}</dt><dd className="mb-1"><RecordValue value={item} /></dd></div>)}</dl>;
    return <span style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{String(value)}</span>;
}

export default function StaffDashboard() {
    // Staff bearer is intentionally memory-only and never stored with
    // regular Marketplace expert sessions.
    const [session, setSession] = useState<Session | null>(null);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [setupEmail, setSetupEmail] = useState<string | null>(null);
    const [setupCodeSent, setSetupCodeSent] = useState(false);
    const [setupCode, setSetupCode] = useState('');
    const [setupPassword, setSetupPassword] = useState('');
    const [setupConfirmPassword, setSetupConfirmPassword] = useState('');
    const [setupBusy, setSetupBusy] = useState(false);
    const [setupError, setSetupError] = useState('');
    const [setupMessage, setSetupMessage] = useState('');
    const [kind, setKind] = useState<Kind>(() => new URLSearchParams(window.location.search).get('kind') === 'service' ? 'service' : 'expert');
    const [status, setStatus] = useState<Status>('proposed');
    const [page, setPage] = useState(1);
    const [items, setItems] = useState<RecordSummary[]>([]);
    const [total, setTotal] = useState(0);
    const [selected, setSelected] = useState<RecordSummary | null>(null);
    const [detail, setDetail] = useState<Detail | null>(null);
    const [reason, setReason] = useState('');
    const [confirmed, setConfirmed] = useState(false);
    const [section, setSection] = useState<'records' | 'privacy' | 'accounts' | 'audit'>('records');
    const [accounts, setAccounts] = useState<StaffAccount[]>([]);
    const [privacy, setPrivacy] = useState<PrivacyRequest[]>([]);
    const [audit, setAudit] = useState<Audit[]>([]);
    const [newEmail, setNewEmail] = useState('');
    const [invitations, setInvitations] = useState<Invitation[]>([]);
    const [inviteToken, setInviteToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('invite') || '');
    const [invitePassword, setInvitePassword] = useState('');
    const [inviteConfirm, setInviteConfirm] = useState('');
    const detailRequest = useRef<AbortController | null>(null);
    const detailHeading = useRef<HTMLHeadingElement | null>(null);
    useEffect(() => {
        if (detail && window.matchMedia?.('(max-width: 991px)').matches) {
            detailHeading.current?.scrollIntoView?.({ block: 'start' });
            detailHeading.current?.focus({ preventScroll: true });
        }
    }, [detail]);
    const [newRole, setNewRole] = useState<'administrator' | 'moderator'>('moderator');
    const [resetId, setResetId] = useState<number | null>(null);
    const [resetPassword, setResetPassword] = useState('');
    const [showPasswordChange, setShowPasswordChange] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [ownNewPassword, setOwnNewPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    useEffect(() => {
        if (inviteToken && window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }, [inviteToken]);

    const clearSelection = useCallback(() => {
        detailRequest.current?.abort();
        setDetail(null); setSelected(null); setReason(''); setConfirmed(false);
    }, []);

    const resetPrivateState = useCallback(() => {
        setSession(null); setBusy(false); clearSelection(); setItems([]); setPrivacy([]);
        setAccounts([]); setInvitations([]); setAudit([]); setNewEmail(''); setResetPassword(''); setReason('');
        setCurrentPassword(''); setOwnNewPassword(''); setShowPasswordChange(false);
    }, [clearSelection]);

    const handleError = useCallback((err: unknown) => {
        setError(errorMessage(err));
        if (axios.isAxiosError(err) && err.response?.status === 401) resetPrivateState();
    }, [resetPrivateState]);

    const load = useCallback(async (signal?: AbortSignal) => {
        if (!session) return;
        try {
            setBusy(true); setError('');
            const headers = requestHeaders(session.token);
            if (section === 'records') {
                const response = await axios.get(api + '/records', { signal, headers, params: { kind, status, page } });
                if (!signal?.aborted) { setItems(response.data.items); setTotal(response.data.total); }
            } else if (section === 'privacy') {
                setPrivacy((await axios.get(api + '/privacy-requests', { signal, headers })).data);
            } else if (section === 'accounts') {
                const [accountResponse, inviteResponse] = await Promise.all([
                    axios.get(api + '/accounts', { signal, headers }),
                    axios.get(api + '/invitations', { signal, headers }),
                ]);
                if (!signal?.aborted) { setAccounts(accountResponse.data); setInvitations(inviteResponse.data); }
            } else {
                setAudit((await axios.get(api + '/audit', { signal, headers })).data);
            }
        } catch (err) {
            if (!signal?.aborted) handleError(err);
        } finally {
            if (!signal?.aborted) setBusy(false);
        }
    }, [session, section, kind, status, page, handleError]);

    useEffect(() => {
        const controller = new AbortController();
        void load(controller.signal);
        return () => controller.abort();
    }, [load]);

    useEffect(() => {
        if (session || inviteToken) return;
        const controller = new AbortController();
        axios.get(api + '/setup', { headers: requestHeaders(), signal: controller.signal })
            .then(response => {
                if (!controller.signal.aborted) setSetupEmail(response.data.available ? response.data.email : null);
            }).catch(() => { /* An unavailable setup endpoint must not unlock an account. */ });
        return () => controller.abort();
    }, [session, inviteToken]);

    async function requestSetupCode() {
        setSetupBusy(true); setSetupError(''); setSetupMessage('');
        try {
            await axios.post(api + '/setup/request-code', {}, { headers: requestHeaders() });
            setSetupCodeSent(true); setSetupMessage('The mail server accepted the setup email. Check your inbox and spam or junk folder.');
        } catch (err) {
            setSetupError(errorMessage(err));
            if (axios.isAxiosError(err) && err.response?.status === 409) setSetupEmail(null);
        } finally { setSetupBusy(false); }
    }

    async function completeSetup(event: FormEvent) {
        event.preventDefault();
        if (setupPassword !== setupConfirmPassword) {
            setSetupError('The passwords do not match.');
            return;
        }
        setSetupBusy(true); setSetupError(''); setSetupMessage('');
        try {
            await axios.post(api + '/setup/complete', { code: setupCode, password: setupPassword }, { headers: requestHeaders() });
            setEmail(setupEmail ?? '');
            setSetupEmail(null); setSetupCodeSent(false);
            setMessage('Administrator account created. Sign in with your new password.');
        } catch (err) {
            setSetupError(errorMessage(err));
            if (axios.isAxiosError(err) && err.response?.status === 409) setSetupEmail(null);
        } finally {
            setSetupCode(''); setSetupPassword(''); setSetupConfirmPassword(''); setSetupBusy(false);
        }
    }

    async function signIn(event: FormEvent) {
        event.preventDefault(); setBusy(true); setError('');
        try {
            const response = await axios.post(api + '/login', { email, password }, { headers: requestHeaders() });
            setSession(response.data); setSection('records');
        } catch (err) { handleError(err); }
        finally { setPassword(''); setBusy(false); }
    }

    async function signOut() {
        try { if (session) await axios.post(api + '/logout', {}, { headers: requestHeaders(session.token) }); }
        catch { /* Remove local access even when the network is unavailable. */ }
        finally { resetPrivateState(); }
    }

    async function changeOwnPassword(event: FormEvent) {
        event.preventDefault(); if (!session) return;
        setBusy(true); setError('');
        try {
            await axios.post(api + '/password', { current_password: currentPassword, new_password: ownNewPassword }, { headers: requestHeaders(session.token) });
            resetPrivateState(); setMessage('Password updated. Sign in again.');
        } catch (err) { handleError(err); }
        finally { setCurrentPassword(''); setOwnNewPassword(''); setBusy(false); }
    }

    async function choose(item: RecordSummary) {
        if (!session) return;
        clearSelection();
        const controller = new AbortController();
        detailRequest.current = controller;
        setSelected(item); setError(''); setMessage(''); setBusy(true);
        try {
            const response = await axios.get(api + '/record', { params: { kind, id: item.id }, headers: requestHeaders(session.token), signal: controller.signal });
            if (!controller.signal.aborted) setDetail(response.data);
        } catch (err) { if (!controller.signal.aborted) handleError(err); }
        finally { if (!controller.signal.aborted) setBusy(false); }
    }

    async function review(decision: Status) {
        if (!session || !selected || !detail || !reason.trim() || detail.record['@id'] !== selected.id) return;
        setBusy(true); setError(''); setMessage('');
        try {
            await axios.post(api + '/review', { kind, id: selected.id, revision: detail.revision, decision, reason, third_party_confirmed: confirmed }, { headers: requestHeaders(session.token) });
            clearSelection(); setMessage('Moderation decision saved: ' + statusLabels[decision] + '.'); 
            if (items.length === 1 && page > 1) setPage(p => p - 1); else await load();
        } catch (err) { handleError(err); }
        finally { setBusy(false); }
    }

    async function sendInvitation(invitee: string, role: Invitation['role']) {
        if (!session) return;
        setBusy(true); setError(''); setMessage('');
        try {
            await axios.post(api + '/accounts', { email: invitee, role }, { headers: requestHeaders(session.token) });
            setNewEmail(''); setMessage('Invitation sent. The link expires in seven days.'); await load();
        } catch (err) { handleError(err); }
        finally { setBusy(false); }
    }

    async function revokeInvitation(id: number) {
        if (!session) return;
        setBusy(true); setError(''); setMessage('');
        try {
            await axios.delete(api + '/invitations/' + id, { headers: requestHeaders(session.token) });
            setMessage('Invitation revoked.'); await load();
        } catch (err) { handleError(err); }
        finally { setBusy(false); }
    }

    async function acceptInvitation(event: FormEvent) {
        event.preventDefault();
        if (invitePassword !== inviteConfirm) { setError('The passwords do not match.'); return; }
        setBusy(true); setError(''); setMessage('');
        try {
            const response = await axios.post(api + '/invitations/accept', { token: inviteToken, password: invitePassword }, { headers: requestHeaders() });
            setEmail(response.data.email); setInviteToken(''); setMessage('Your staff account is ready. Sign in with your new password.');
        } catch (err) { setError(errorMessage(err)); }
        finally { setInvitePassword(''); setInviteConfirm(''); setBusy(false); }
    }

    async function changeAccount(id: number, patch: { active?: boolean; password?: string }) {
        if (!session) return;
        setBusy(true); setError('');
        try { await axios.patch(api + '/accounts/' + id, patch, { headers: requestHeaders(session.token) }); setMessage('Account updated; previous sessions revoked.'); await load(); }
        catch (err) { handleError(err); }
        finally { setResetId(null); setResetPassword(''); setBusy(false); }
    }

    async function completeErasure(id: string) {
        if (!session || !window.confirm('Confirm that the Cordra record, all attachments and other copies have been erased and the backup replay procedure is recorded. This only records the completed operational action.')) return;
        setBusy(true); setError('');
        try { await axios.post(api + '/privacy-requests/complete', { id, confirmed: true }, { headers: requestHeaders(session.token) }); setMessage('Erasure completion recorded.'); await load(); }
        catch (err) { handleError(err); }
        finally { setBusy(false); }
    }

    return <div className="h-100 d-flex flex-column">
        <div className="flex-shrink-0"><Header /></div>
        <Container as="main" className="flex-grow-1 overflow-auto py-4" style={{ minHeight: 0 }}>
            <h1 className="fs-2 fw-bold mb-3">Marketplace staff</h1>
            {error && <Alert variant="danger" role="alert">{error}</Alert>}
            {message && <Alert variant="success">{message}</Alert>}
            {!session && inviteToken ? <Card className="mx-auto mt-4 p-4" style={{ maxWidth: 480 }}>
                <h2 className="fs-4">Accept your staff invitation</h2>
                <p>Choose your own password to activate your Marketplace staff account.</p>
                <Form onSubmit={acceptInvitation}>
                    <Form.Group controlId="invitePassword" className="mb-3"><Form.Label>New password (12+ characters)</Form.Label><Form.Control type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={invitePassword} onChange={e => setInvitePassword(e.target.value)}/></Form.Group>
                    <Form.Group controlId="inviteConfirm" className="mb-3"><Form.Label>Confirm password</Form.Label><Form.Control type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={inviteConfirm} onChange={e => setInviteConfirm(e.target.value)}/></Form.Group>
                    <Button type="submit" disabled={busy}>Activate account</Button>
                    <Button variant="link" disabled={busy} onClick={() => { setInviteToken(''); setInvitePassword(''); setInviteConfirm(''); setError(''); }}>Back to sign-in</Button>
                </Form>
            </Card> : !session ? <Card className="mx-auto mt-4 p-4" style={{ maxWidth: 480 }}>
                <h2 className="fs-4">Staff sign-in</h2>
                <Form onSubmit={signIn}>
                    <Form.Group controlId="staffLoginEmail" className="mb-3"><Form.Label>Email</Form.Label><Form.Control type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} /></Form.Group>
                    <Form.Group controlId="staffLoginPassword" className="mb-3"><Form.Label>Password</Form.Label><Form.Control type="password" autoComplete="current-password" required maxLength={128} value={password} onChange={event => setPassword(event.target.value)} /></Form.Group>
                    <Button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
                </Form>
                <p className="text-muted small mt-3 mb-0">For authorized CETAF staff only. Contact your administrator for account access.</p>
                {setupEmail && <div className="border-top mt-4 pt-3">
                    <h2 className="fs-5">Set up the first administrator</h2>
                    <p className="small">The initial account is <strong>{setupEmail}</strong>. Verify access to this mailbox and choose a new password. There is no default password.</p>
                    {setupError && <Alert variant="danger" role="alert">{setupError}</Alert>}
                    {setupMessage && <Alert variant="success">{setupMessage}</Alert>}
                    <Button type="button" variant="outline-primary" disabled={setupBusy} onClick={() => void requestSetupCode()}>
                        {setupCodeSent ? 'Resend setup code' : 'Send setup code'}
                    </Button>
                    {setupCodeSent && <Form onSubmit={completeSetup} className="mt-3">
                        <Form.Group controlId="staffSetupCode" className="mb-3"><Form.Label>Six-digit setup code</Form.Label><Form.Control type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={setupCode} onChange={event => setSetupCode(event.target.value)} /></Form.Group>
                        <Form.Group controlId="staffSetupPassword" className="mb-3"><Form.Label>New administrator password</Form.Label><Form.Control type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={setupPassword} onChange={event => setSetupPassword(event.target.value)} /></Form.Group>
                        <Form.Group controlId="staffSetupConfirmPassword" className="mb-3"><Form.Label>Confirm password</Form.Label><Form.Control type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={setupConfirmPassword} onChange={event => setSetupConfirmPassword(event.target.value)} /></Form.Group>
                        <Button type="submit" disabled={setupBusy}>Create administrator account</Button>
                    </Form>}
                </div>}
            </Card> : <>
                <div className="d-flex flex-wrap align-items-center gap-2 mb-4">
                    <span>{session.email}</span><Badge bg="secondary">{session.role}</Badge>
                    <Button variant="outline-secondary" className="ms-auto" disabled={busy} onClick={() => setShowPasswordChange(v => !v)}>Change password</Button>
                    <Button variant="outline-secondary" disabled={busy} onClick={signOut}>Sign out</Button>
                </div>
                {showPasswordChange && <Form onSubmit={changeOwnPassword} className="border rounded p-3 mb-3">
                    <Form.Label>Current password</Form.Label><Form.Control type="password" maxLength={128} required autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)}/>
                    <Form.Label className="mt-2">New password (12+ characters)</Form.Label><Form.Control type="password" minLength={12} maxLength={128} required autoComplete="new-password" value={ownNewPassword} onChange={e => setOwnNewPassword(e.target.value)}/>
                    <Button className="mt-3" type="submit" disabled={busy}>Update password</Button>
                </Form>}
                <div className="d-flex flex-wrap gap-2 mb-4" role="navigation" aria-label="Staff sections">
                    {(['records', 'privacy', ...(session.role === 'administrator' ? ['accounts', 'audit'] : [])] as const).map(item =>
                        <Button key={item} variant={section === item ? 'primary' : 'outline-primary'} disabled={busy} onClick={() => { setSection(item as typeof section); clearSelection(); setMessage(''); }}>
                            {{ records: 'Submissions', privacy: 'Privacy requests', accounts: 'Staff accounts', audit: 'Audit history' }[item as typeof section]}
                        </Button>)}
                </div>
                {section === 'records' && <>
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                        <div className="btn-group" role="group" aria-label="Submission type">
                            {(['expert', 'service'] as Kind[]).map(value => <Button key={value} variant={kind === value ? 'primary' : 'outline-primary'} aria-pressed={kind === value} disabled={busy} onClick={() => { if (kind !== value) { setKind(value); setPage(1); clearSelection(); setItems([]); setTotal(0); } }}>{value === 'expert' ? 'Experts' : 'Services'}</Button>)}
                        </div>
                        <Button variant="outline-secondary" disabled={busy} onClick={() => { clearSelection(); void load(); }}>Refresh</Button>
                    </div>
                    <div className="d-flex flex-wrap gap-2 border-bottom pb-3 mb-3" role="group" aria-label="Submission status">
                        {(['proposed', 'accepted', 'rejected'] as Status[]).map(value => <Button key={value} variant={status === value ? 'secondary' : 'outline-secondary'} aria-pressed={status === value} disabled={busy} onClick={() => { if (status !== value) { setStatus(value); setPage(1); clearSelection(); setItems([]); setTotal(0); } }}>{statusLabels[value]}</Button>)}
                    </div>
                    <Row className="g-3"><Col lg={4}><Card className="p-3">
                        <div className="d-flex align-items-center justify-content-between mb-2"><h2 className="fs-5 mb-0">{statusLabels[status]}</h2><Badge bg={statusColors[status]} text={status === 'proposed' ? 'dark' : undefined}>{total}</Badge></div>
                        {!items.length && !busy && <p className="text-muted mb-0">No submissions in this queue.</p>}
                        <div className="list-group list-group-flush">
                            {items.map(item => <button type="button" key={item.id} className={'list-group-item list-group-item-action py-3 text-start ' + (selected?.id === item.id ? 'active' : '')} aria-current={selected?.id === item.id ? 'true' : undefined} disabled={busy} onClick={() => void choose(item)}><strong className="d-block text-break">{item.name}</strong><small className="d-block text-break opacity-75">{item.id}</small></button>)}
                        </div>
                        {total > 0 && <div className="border-top pt-3 mt-2">
                            <div className="small text-muted mb-2">{(page - 1) * 20 + 1}–{Math.min(page * 20, total)} of {total}</div>
                            {total > 20 && <nav aria-label="Submission pages" className="d-flex gap-1 flex-wrap">
                                {Array.from(new Set([1, page - 1, page, page + 1, Math.ceil(total / 20)].filter(n => n >= 1 && n <= Math.ceil(total / 20)))).sort((a,b) => a-b).map(n => <Button key={n} size="sm" variant={n === page ? 'primary' : 'outline-secondary'} aria-label={'Page ' + n} aria-current={n === page ? 'page' : undefined} disabled={busy || n === page} onClick={() => { clearSelection(); setItems([]); setPage(n); }}>{n}</Button>)}
                            </nav>}
                        </div>}
                    </Card></Col><Col lg={8}>{detail && selected ? <Card className="p-3 p-md-4">
                        <div className="d-flex flex-wrap align-items-center gap-2 mb-3"><h2 ref={detailHeading} tabIndex={-1} className="fs-4 mb-0 text-break">{selected.name}</h2><Badge bg={statusColors[selected.status]} text={selected.status === 'proposed' ? 'dark' : undefined}>{statusLabels[selected.status]}</Badge></div>
                        {detail.lifecycle.status && detail.lifecycle.status !== 'active' && <Alert variant="warning">Privacy status: {detail.lifecycle.status}. This record cannot be published.</Alert>}
                        <div className="mb-3"><RecordValue value={detail.record[kind === 'expert' ? 'schema:person' : 'schema:service']}/></div>
                        <details open className="border rounded p-3 mb-3">
                            <summary className="fw-semibold">Submission details</summary>
                            <div className="mt-3"><RecordValue value={Object.fromEntries(Object.entries(detail.record).filter(([field]) => !['schema:person', 'schema:service'].includes(field)))}/></div>
                        </details>
                        {kind === 'expert' && <PrivateEvidence key={selected.id} expertId={selected.id} staffToken={session.token} erasurePending={detail.lifecycle.status === 'erasure'} />}
                        {(selected.status === 'proposed' || session.role === 'administrator') && <Form onSubmit={event => event.preventDefault()} className="border-top pt-3 mt-3">
                            <h3 className="fs-5">{selected.status === 'proposed' ? 'Moderation decision' : 'Change moderation status'}</h3>
                            <Form.Group controlId="staffReviewReason" className="mb-3"><Form.Label>Reason for decision <span className="text-danger" aria-hidden="true">*</span> (required)</Form.Label><Form.Control as="textarea" rows={3} maxLength={1000} value={reason} onChange={event => setReason(event.target.value)} required placeholder="Explain why this decision is being made."/><Form.Text>Required for every status change. Stored in the private audit history. {reason.length}/1000</Form.Text></Form.Group>
                            {selected.status !== 'accepted' && detail.third_party_confirmation_required && <Form.Check className="mb-3" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} label="All named third parties were notified and confirmed publication." />}
                            <div className="d-flex flex-wrap gap-2">
                                {selected.status !== 'accepted' && <Button variant="success" disabled={busy || !reason.trim() || (detail.third_party_confirmation_required && !confirmed) || (!!detail.lifecycle.status && detail.lifecycle.status !== 'active')} onClick={() => void review('accepted')}>Approve</Button>}
                                {selected.status !== 'rejected' && <Button variant="outline-danger" disabled={busy || !reason.trim()} onClick={() => void review('rejected')}>{selected.status === 'accepted' ? 'Reject and unpublish' : 'Reject'}</Button>}
                                {selected.status !== 'proposed' && session.role === 'administrator' && <Button variant="outline-secondary" disabled={busy || !reason.trim()} onClick={() => void review('proposed')}>Return to review</Button>}
                            </div>
                        </Form>}
                    </Card> : <Card className="p-4 text-muted"><p className="mb-0">{busy && selected ? 'Loading submission…' : 'Select a submission from the list to view its details and make a decision.'}</p></Card>}</Col></Row>
                </>}
                {section === 'privacy' && <Card className="p-3"><h2 className="fs-5">Privacy requests</h2><p className="text-muted">These are requests from verified expert profile owners to withdraw their profile from public view or erase their personal data, together with retention expiries. Erasure completion records work already performed; it does not delete the record or backups automatically.</p><Table responsive><thead><tr><th>Record ID</th><th>Status</th><th>Requested</th><th>Target</th><th>Action</th></tr></thead><tbody>
                    {privacy.map(item => <tr key={item.record_id}><td>{item.record_id}</td><td>{{withdrawn: 'Withdrawn', erasure: 'Erasure requested', erased: 'Erasure completed', expired: 'Retention expired'}[item.status] ?? item.status}</td><td>{item.requested_at ? new Date(item.requested_at).toLocaleDateString() : ''}</td><td>{item.target_date ? new Date(item.target_date).toLocaleDateString() : ''}</td><td>{item.status === 'erasure' && session.role === 'administrator' && <Button variant="outline-danger" disabled={busy} onClick={() => void completeErasure(item.record_id)}>Record erasure complete</Button>}</td></tr>)}
                </tbody></Table>{!privacy.length && !busy && <p>No privacy requests.</p>}
                {privacy.filter(item => item.status === 'erasure').map(item => <details key={item.record_id} className="border rounded p-2 mb-2"><summary>Evidence for {item.record_id}</summary><PrivateEvidence expertId={item.record_id} staffToken={session.token} erasurePending/></details>)}</Card>}
                {section === 'accounts' && <Card className="p-3"><h2 className="fs-5">Staff accounts</h2><Table responsive><thead><tr><th>Email</th><th>Role</th><th>State</th><th>Actions</th></tr></thead><tbody>
                    {accounts.map(account => <tr key={account.id}><td>{account.email}</td><td>{account.role}</td><td>{account.active ? 'Active' : 'Disabled'}</td><td>
                        {account.email !== session.email && <div className="d-flex flex-wrap gap-2"><Button size="sm" variant="outline-secondary" disabled={busy} onClick={() => void changeAccount(account.id, { active: !account.active })}>{account.active ? 'Disable' : 'Enable'}</Button><Button size="sm" variant="outline-secondary" disabled={busy} onClick={() => { setResetId(account.id); setResetPassword(''); }}>Reset password</Button></div>}
                        {resetId === account.id && <Form className="mt-2" onSubmit={event => { event.preventDefault(); void changeAccount(account.id, { password: resetPassword }); }}><Form.Label>New password</Form.Label><Form.Control type="password" minLength={12} maxLength={128} autoComplete="new-password" value={resetPassword} onChange={event => setResetPassword(event.target.value)} required/><Button type="submit" size="sm" className="mt-1" disabled={busy}>Save</Button></Form>}
                    </td></tr>)}
                </tbody></Table><h3 className="fs-5 mt-3">Invite staff member</h3><p className="text-muted">The recipient creates their own password using a single-use link valid for seven days.</p><Form onSubmit={event => { event.preventDefault(); void sendInvitation(newEmail, newRole); }}><Row className="g-3"><Col md={5}><Form.Group controlId="staffInviteEmail"><Form.Label>Email</Form.Label><Form.Control type="email" required value={newEmail} onChange={event => setNewEmail(event.target.value)} /></Form.Group></Col><Col md={3}><Form.Group controlId="staffInviteRole"><Form.Label>Role</Form.Label><Form.Select value={newRole} onChange={event => setNewRole(event.target.value as typeof newRole)}><option value="moderator">Moderator</option><option value="administrator">Administrator</option></Form.Select></Form.Group></Col><Col className="align-self-end"><Button type="submit" disabled={busy}>Send invitation</Button></Col></Row></Form>
                    <h3 className="fs-5 mt-4">Invitations</h3>{!invitations.length ? <p className="text-muted">No outstanding invitations.</p> : <Table responsive><thead><tr><th>Email</th><th>Role</th><th>Expiry</th><th>Actions</th></tr></thead><tbody>
                        {invitations.map(invite => <tr key={invite.id}><td>{invite.email}</td><td>{invite.role}</td><td>{invite.expires * 1000 <= Date.now() ? 'Expired' : new Date(invite.expires * 1000).toLocaleString()}</td><td><div className="d-flex gap-2 flex-wrap"><Button size="sm" variant="outline-primary" disabled={busy} onClick={() => void sendInvitation(invite.email, invite.role)}>Resend</Button><Button size="sm" variant="outline-danger" disabled={busy} onClick={() => void revokeInvitation(invite.id)}>Revoke</Button></div></td></tr>)}
                    </tbody></Table>}</Card>}
                {section === 'audit' && <Card className="p-3"><h2 className="fs-5">Recent audit history</h2><Table responsive><thead><tr><th>Date</th><th>Actor</th><th>Action</th><th>Record</th><th>Reason</th></tr></thead><tbody>{audit.map(item => <tr key={item.id}><td>{new Date(item.at).toLocaleString()}</td><td>{item.actor}</td><td>{item.action}</td><td>{item.record_id}</td><td>{item.reason}</td></tr>)}</tbody></Table></Card>}
                {busy && <p role="status" className="mt-3">Loading…</p>}
            </>}
        </Container>
        <div className="flex-shrink-0"><Footer /></div>
    </div>;
}
