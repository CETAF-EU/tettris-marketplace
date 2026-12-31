const formatField = (field: string) => field.replace(/^(schema:|ods:)/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
export default function RecordValue({ value }: { value: unknown }) {
    if (value === null || value === undefined || value === '') return <span className="text-muted">Not provided</span>;
    if (Array.isArray(value)) return value.length ? <ul className="mb-0">{value.map((item, index) => <li key={index}><RecordValue value={item} /></li>)}</ul> : <span className="text-muted">None</span>;
    if (typeof value === 'object') return <dl className="mb-0">{Object.entries(value).map(([field, item]) =>
        <div key={field} className="mb-2"><dt className="fw-semibold">{formatField(field)}</dt><dd className="mb-1"><RecordValue value={item} /></dd></div>)}</dl>;
    return <span style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{String(value)}</span>;
}

