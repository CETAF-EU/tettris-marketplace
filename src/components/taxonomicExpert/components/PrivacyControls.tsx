import { useEffect, useState } from 'react';
import { Alert, Button, Card } from 'react-bootstrap';
import axios from 'axios';
import { getStoredAuthToken } from 'api/auth/session';

type PrivacyState = { status: string; renewed_at?: string; requested_at?: string; message?: string };

const requestHeaders = () => ({
    'x-marketplace-token': import.meta.env.VITE_MARKETPLACE_API_TOKEN,
    Authorization: 'Bearer ' + (getStoredAuthToken() ?? ''),
});

export default function PrivacyControls({ id, onErasureRequested }: { id: string; onErasureRequested: (value: boolean) => void }) {
    const [state, setState] = useState<PrivacyState | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const api = import.meta.env.VITE_API_URL + '/privacy/profile';

    // Opening the owner form following a verified sign-in is meaningful
    // activity. This is an explicit POST rather than changing data on a GET.
    useEffect(() => {
        const controller = new AbortController();
        const headers = requestHeaders();
        async function load() {
            try {
                const response = await axios.get<PrivacyState>(api, { params: { id }, headers, signal: controller.signal });
                if (controller.signal.aborted) return;
                setState(response.data);
                if (response.data.status === 'active') {
                    const renewal = await axios.post<PrivacyState>(api, { id, action: 'renew' }, { headers, signal: controller.signal });
                    if (!controller.signal.aborted) setState(renewal.data);
                }
            } catch {
                if (!controller.signal.aborted) setError('Unable to verify your privacy settings. Please try again or contact support.');
            }
        }
        void load();
        return () => controller.abort();
    }, [id, api]);

    useEffect(() => {
        onErasureRequested(state?.status === 'erasure' || state?.status === 'erased');
    }, [state?.status, onErasureRequested]);

    async function act(action: 'renew' | 'withdrawn' | 'erasure') {
        if (action !== 'renew' && !window.confirm(action === 'erasure'
            ? 'Request deletion of your profile? Public access will be removed and CETAF will review erasure of the record and attachments.'
            : 'Withdraw your consent? Your profile will no longer be publicly visible. You can later resubmit with renewed consent.')) return;
        setBusy(true); setError(''); setMessage('');
        try {
            const response = await axios.post<PrivacyState>(api, { id, action }, { headers: requestHeaders() });
            setState(response.data);
            setMessage(response.data.message ?? 'Your profile renewal has been recorded.');
        } catch (err) {
            const detail = axios.isAxiosError(err) ? err.response?.data?.detail : undefined;
            setError(typeof detail === 'string' ? detail : 'Unable to save the request. Please try again.');
            // A failed Cordra update may still have durably recorded withdrawal.
            try { setState((await axios.get<PrivacyState>(api, { params: { id }, headers: requestHeaders() })).data); } catch { /* do not claim success */ }
        } finally { setBusy(false); }
    }

    return <Card className="p-3 my-3">
        <h2 className="fs-5">Your profile and privacy</h2>
        {state && <p>Profile privacy status: <strong>{state.status === 'active' ? 'Active' : state.status === 'erasure' ? 'Deletion requested' : state.status}</strong>.</p>}
        {state?.renewed_at && <p>Last confirmed activity: {new Date(state.renewed_at).toLocaleDateString()}.</p>}
        {state?.status === 'erasure' && <Alert variant="warning">Your deletion request is recorded. CETAF will review erasure of the profile and related files; no further profile edits are available.</Alert>}
        {state?.status === 'withdrawn' && <Alert variant="info">Your profile is no longer public. To request publication again, submit your profile with renewed consent.</Alert>}
        {state?.status === 'expired' && <Alert variant="info">Your profile has expired and is no longer public. Submit your profile with renewed consent to request publication.</Alert>}
        {error && <Alert variant="danger" role="alert">{error}</Alert>}
        {message && <Alert variant="success">{message}</Alert>}
        {state && !['erasure', 'erased'].includes(state.status) && <div className="d-flex flex-wrap gap-2">
            {state.status === 'active' && <Button variant="outline-primary" disabled={busy} onClick={() => void act('renew')}>Confirm profile is current</Button>}
            {state.status === 'active' && <Button variant="outline-secondary" disabled={busy} onClick={() => void act('withdrawn')}>Withdraw consent</Button>}
            <Button variant="outline-danger" disabled={busy} onClick={() => void act('erasure')}>Request profile deletion</Button>
        </div>}
    </Card>;
}
