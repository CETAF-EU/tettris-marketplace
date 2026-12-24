import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Form, Table } from 'react-bootstrap';
import axios from 'axios';
import { getStoredAuthToken } from 'api/auth/session';

type Evidence = { id: string; filename: string; category: string; size: number; verified_at: string | null };
type Props = { expertId: string; staffToken?: string; erasurePending?: boolean };
const base = import.meta.env.VITE_API_URL;

export default function PrivateEvidence({ expertId, staffToken, erasurePending = false }: Props) {
    const staff = !!staffToken;
    const endpoint = base + '/private-documents/' + (staff ? 'staff' : 'owner');
    const [enabled, setEnabled] = useState(false);
    const [documents, setDocuments] = useState<Evidence[]>([]);
    const [category, setCategory] = useState('epic');
    const [file, setFile] = useState<File | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [fileKey, setFileKey] = useState(0);
    const headers = useCallback(() => ({
        'x-marketplace-token': import.meta.env.VITE_MARKETPLACE_API_TOKEN,
        Authorization: 'Bearer ' + (staffToken ?? getStoredAuthToken() ?? ''),
    }), [staffToken]);

    const load = useCallback(async (signal?: AbortSignal) => {
        try {
            const response = await axios.get(endpoint, { params: { expert_id: expertId }, headers: headers(), signal });
            if (!signal?.aborted) setDocuments(response.data);
        } catch { if (!signal?.aborted) setError('Unable to retrieve private evidence.'); }
    }, [endpoint, expertId, headers]);

    useEffect(() => {
        const controller = new AbortController();
        setDocuments([]); setEnabled(false); setError('');
        void load(controller.signal);
        if (!staff) axios.get(base + '/privacy/features', { headers: headers(), signal: controller.signal }).then(response => {
            if (!controller.signal.aborted) setEnabled(response.data.private_documents === true);
        }).catch(() => { /* disabled until verified */ });
        return () => controller.abort();
    }, [load, staff, headers]);

    async function upload(event: FormEvent) {
        event.preventDefault();
        if (!file || !enabled) return;
        if (file.type !== 'application/pdf' || file.size > 10 * 1024 * 1024) { setError('Choose a PDF document of at most 10 MB.'); return; }
        setBusy(true); setError('');
        const body = new FormData();
        body.append('expert_id', expertId); body.append('category', category); body.append('file', file);
        try {
            await axios.post(endpoint, body, { headers: headers() });
            setFile(null); setFileKey(k => k + 1); await load();
        } catch (err) {
            const detail = axios.isAxiosError(err) ? err.response?.data?.detail : undefined;
            setError(typeof detail === 'string' ? detail : 'Upload failed.');
        } finally { setBusy(false); }
    }

    async function download(id: string) {
        setBusy(true); setError('');
        try {
            const response = await axios.get(endpoint + '/' + encodeURIComponent(id), { headers: headers(), responseType: 'blob' });
            const url = URL.createObjectURL(response.data);
            const anchor = document.createElement('a');
            anchor.href = url; anchor.download = 'evidence.pdf'; anchor.click();
            setTimeout(() => URL.revokeObjectURL(url), 5000);
        } catch { setError('Unable to download evidence.'); }
        finally { setBusy(false); }
    }

    async function change(id: string, operation: 'remove' | 'verify') {
        if (operation === 'remove' && !window.confirm('Remove this private evidence document?')) return;
        if (operation === 'verify' && !window.confirm('Confirm that you have reviewed this document and verified its evidence.')) return;
        setBusy(true); setError('');
        try {
            if (operation === 'remove') await axios.delete(endpoint + '/' + encodeURIComponent(id), { headers: headers() });
            else await axios.post(endpoint + '/' + encodeURIComponent(id) + '/verify', {}, { headers: headers() });
            await load();
        } catch { setError('Unable to update document.'); }
        finally { setBusy(false); }
    }

    // Private collection is off until storage + privacy approval. Existing
    // documents remain accessible to their owner for access/removal.
    if (!staff && !enabled && !documents.length && !error) return null;
    return <Card className="my-3 p-3">
        <h3 className="fs-5">Private certificate and diploma evidence</h3>
        <p>These PDFs are not published in the catalogue. Only the verified profile owner and authorized CETAF staff can access them.</p>
        {error && <Alert variant="danger" role="alert">{error}</Alert>}
        {documents.length > 0 ? <Table responsive><thead><tr><th>File</th><th>Type</th><th>Review</th><th>Actions</th></tr></thead><tbody>
            {documents.map(doc => <tr key={doc.id}><td>{doc.filename}</td><td>{doc.category}</td><td>{doc.verified_at ? 'Verified' : 'Pending'}</td><td><div className="d-flex flex-wrap gap-2">
                <Button size="sm" variant="outline-primary" disabled={busy} onClick={() => void download(doc.id)}>Download</Button>
                {staff && !doc.verified_at && <Button size="sm" variant="outline-success" disabled={busy} onClick={() => void change(doc.id, 'verify')}>Verify</Button>}
                {(!staff || erasurePending) && <Button size="sm" variant="outline-danger" disabled={busy} onClick={() => void change(doc.id, 'remove')}>Remove</Button>}
            </div></td></tr>)}
        </tbody></Table> : <p>No evidence documents.</p>}
        {!staff && enabled && !erasurePending && <Form onSubmit={upload}>
            <Form.Label>Evidence type</Form.Label><Form.Select value={category} onChange={event => setCategory(event.target.value)}><option value="epic">EPIC certificate</option><option value="diploma">Diploma</option><option value="course">Course certificate</option><option value="other">Other evidence</option></Form.Select>
            <Form.Label className="mt-2">PDF (max 10 MB, five documents)</Form.Label><Form.Control key={fileKey} type="file" accept="application/pdf,.pdf" required onChange={event => setFile((event.target as HTMLInputElement).files?.[0] ?? null)} />
            <Button className="mt-2" type="submit" disabled={!file || busy || documents.length >= 5}>Upload for review</Button>
        </Form>}
    </Card>;
}
