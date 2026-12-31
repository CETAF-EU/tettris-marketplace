import { useEffect, useState } from 'react';
import { Button, Card, Table } from 'react-bootstrap';
import axios from 'axios';

type Audit = { id: number; at: string; actor: string; action: string; record_id: string; reason: string };
type Props = { api: string; headers: Record<string, string>; onError: (error: unknown) => void };

export default function AuditPanel({ api, headers, onError }: Props) {
    const [rows, setRows] = useState<Audit[]>([]);
    const [more, setMore] = useState(false);
    const [busy, setBusy] = useState(false);
    const [cursor, setCursor] = useState<number | null>(null);
    const [history, setHistory] = useState<Array<number | null>>([]);
    const [refresh, setRefresh] = useState(0);
    const token = headers.Authorization;
    const marketplaceToken = headers['x-marketplace-token'];
    useEffect(() => {
        const controller = new AbortController();
        setBusy(true);
        axios.get(api + '/audit', { headers: { Authorization: token, 'x-marketplace-token': marketplaceToken }, signal: controller.signal, params: { limit: 51, ...(cursor !== null ? { before_id: cursor } : {}) } })
            .then(r => { if (!controller.signal.aborted) { setRows(r.data.slice(0, 50)); setMore(r.data.length > 50); } })
            .catch(error => { if (!controller.signal.aborted) onError(error); })
            .finally(() => { if (!controller.signal.aborted) setBusy(false); });
        return () => controller.abort();
    }, [api, token, marketplaceToken, cursor, refresh, onError]);

    async function download() {
        setBusy(true);
        try {
            const result = await axios.get(api + '/audit/export', { headers, responseType: 'blob' });
            const url = URL.createObjectURL(result.data);
            const anchor = document.createElement('a');
            anchor.href = url; anchor.download = 'marketplace-staff-audit.csv'; anchor.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (error) { onError(error); }
        finally { setBusy(false); }
    }

    return <Card className="p-3">
        <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
            <h2 className="fs-5 mb-0">Audit history</h2>
            <div className="d-flex gap-2 flex-wrap"><Button variant="outline-secondary" disabled={busy} onClick={() => {setHistory([]); setCursor(null); setRefresh(n => n+1);}}>Refresh</Button><Button variant="outline-primary" disabled={busy} onClick={() => void download()}>Export CSV</Button></div>
        </div>
        <p className="small text-muted">Private moderation and staff activity, newest first. Export includes the complete audit history.</p>
        <Table responsive><thead><tr><th>Date</th><th>Actor</th><th>Action</th><th>Record</th><th>Reason</th></tr></thead><tbody>
            {rows.map(item => <tr key={item.id}><td>{new Date(item.at).toLocaleString()}</td><td>{item.actor}</td><td>{item.action}</td><td>{item.record_id}</td><td>{item.reason}</td></tr>)}
        </tbody></Table>
        {!rows.length && !busy && <p className="text-muted">No audit entries on this page.</p>}
        <div className="d-flex flex-wrap gap-2 align-items-center">
            <Button size="sm" variant="outline-secondary" disabled={busy || !history.length} onClick={() => {setCursor(history[history.length - 1]); setHistory(h => h.slice(0, -1));}}>Newer entries</Button>
            <span className="small">Page {history.length + 1}</span>
            <Button size="sm" variant="outline-secondary" disabled={busy || !more || !rows.length} onClick={() => {setHistory(h => [...h, cursor]); setCursor(rows[rows.length-1].id);}}>Older entries</Button>
            {busy && <span role="status">Loading…</span>}
        </div>
    </Card>;
}
