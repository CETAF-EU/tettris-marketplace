import { RefObject } from 'react';
import { Alert, Badge, Button, Card, Form } from 'react-bootstrap';
import PrivateEvidence from 'components/taxonomicExpert/components/PrivateEvidence';
import RecordValue from './RecordValue';
import { Detail, Kind, RecordSummary, Session, Status } from './staffTypes';

const statusLabels: Record<Status, string> = { proposed: 'Awaiting review', accepted: 'Approved', rejected: 'Rejected' };
const statusColors: Record<Status, string> = { proposed: 'warning', accepted: 'success', rejected: 'danger' };

type Props = {
    detail: Detail | null;
    selected: RecordSummary | null;
    kind: Kind;
    session: Session;
    busy: boolean;
    reason: string;
    confirmed: boolean;
    headingRef: RefObject<HTMLHeadingElement>;
    onReason: (value: string) => void;
    onConfirmed: (value: boolean) => void;
    onReview: (value: Status) => Promise<void>;
};

export default function SubmissionReview({ detail, selected, kind, session, busy, reason, confirmed, headingRef, onReason, onConfirmed, onReview }: Props) {
    return (detail && selected ? <Card className="p-3 p-md-4">
                        <div className="d-flex flex-wrap align-items-center gap-2 mb-3"><h2 ref={headingRef} tabIndex={-1} className="fs-4 mb-0 text-break">{selected.name}</h2><Badge bg={statusColors[selected.status]} text={selected.status === 'proposed' ? 'dark' : undefined}>{statusLabels[selected.status]}</Badge></div>
                        {detail.lifecycle.status && detail.lifecycle.status !== 'active' && <Alert variant="warning">Privacy status: {detail.lifecycle.status}. This record cannot be published.</Alert>}
                        <div className="mb-3"><RecordValue value={detail.record[kind === 'expert' ? 'schema:person' : 'schema:service']}/></div>
                        <details open className="border rounded p-3 mb-3">
                            <summary className="fw-semibold">Submission details</summary>
                            <div className="mt-3"><RecordValue value={Object.fromEntries(Object.entries(detail.record).filter(([field]) => !['schema:person', 'schema:service'].includes(field)))}/></div>
                        </details>
                        {kind === 'expert' && <PrivateEvidence key={selected.id} expertId={selected.id} staffToken={session.token} erasurePending={detail.lifecycle.status === 'erasure'} />}
                        {(selected.status === 'proposed' || session.role === 'administrator') && <Form onSubmit={event => event.preventDefault()} className="border-top pt-3 mt-3">
                            <h3 className="fs-5">{selected.status === 'proposed' ? 'Moderation decision' : 'Change moderation status'}</h3>
                            <Form.Group controlId="staffReviewReason" className="mb-3"><Form.Label>Reason for decision <span className="text-danger" aria-hidden="true">*</span> (required)</Form.Label><Form.Control as="textarea" rows={3} maxLength={1000} value={reason} onChange={event => onReason(event.target.value)} required placeholder="Explain why this decision is being made."/><Form.Text>Required for every status change. Stored in the private audit history. {reason.length}/1000</Form.Text></Form.Group>
                            {selected.status !== 'accepted' && detail.third_party_confirmation_required && <Form.Check className="mb-3" checked={confirmed} onChange={event => onConfirmed(event.target.checked)} label="All named third parties were notified and confirmed publication." />}
                            <div className="d-flex flex-wrap gap-2">
                                {selected.status !== 'accepted' && <Button variant="success" disabled={busy || !reason.trim() || (detail.third_party_confirmation_required && !confirmed) || (!!detail.lifecycle.status && detail.lifecycle.status !== 'active')} onClick={() => void onReview('accepted')}>Approve</Button>}
                                {selected.status !== 'rejected' && <Button variant="outline-danger" disabled={busy || !reason.trim()} onClick={() => void onReview('rejected')}>{selected.status === 'accepted' ? 'Reject and unpublish' : 'Reject'}</Button>}
                                {selected.status !== 'proposed' && session.role === 'administrator' && <Button variant="outline-secondary" disabled={busy || !reason.trim()} onClick={() => void onReview('proposed')}>Return to review</Button>}
                            </div>
                        </Form>}
                    </Card> : <Card className="p-4 text-muted"><p className="mb-0">{busy && selected ? 'Loading submission…' : 'Select a submission from the list to view its details and make a decision.'}</p></Card>);
}
