export type Kind = 'expert' | 'service';
export type Status = 'proposed' | 'accepted' | 'rejected';
export type Session = { token: string; email: string; role: 'administrator' | 'moderator' };
export type RecordSummary = { id: string; name: string; status: Status };
export type Detail = { record: Record<string, unknown>; revision: string; lifecycle: { status?: string }; third_party_confirmation_required: boolean };
