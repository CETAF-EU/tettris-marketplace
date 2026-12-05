import type { Dict } from 'app/Types';

const isPlainObject = (value: unknown): value is Dict =>
    value !== null && typeof value === 'object' &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

export const isBlankSubmissionValue = (value: unknown): boolean => {
    if (value === undefined || value === null) return true;
    if (typeof value === 'string') return value.trim() === '';
    if (Array.isArray(value)) return value.every(isBlankSubmissionValue);
    if (isPlainObject(value)) return Object.values(value).every(isBlankSubmissionValue);
    return false;
};

// Only explicitly present fields are serialized. Empty fields on an update
// are null, allowing the server's merge to clear them instead of restoring old values.
export const prepareSubmission = (values: Dict, update = false): Dict => {
    const clean = (value: unknown, patch: boolean, key?: string): unknown => {
        if (isBlankSubmissionValue(value)) return patch ? null : undefined;
        if (Array.isArray(value)) {
            // Some service metadata arrays use defined positional slots.
            if (key === 'schema:additionalProperty') return value.map(item => clean(item, false) ?? null);
            return value.map(item => clean(item, false)).filter(item => item !== undefined);
        }
        if (isPlainObject(value)) {
            return Object.fromEntries(Object.entries(value).map(([key, item]) =>
                [key, clean(item, patch, key)]).filter(([, item]) => item !== undefined));
        }
        return value;
    };
    return Object.fromEntries(Object.entries(values).map(([key, value]) =>
        [key, clean(value, update, key)]).filter(([, value]) => value !== undefined));
};

export const makeExpertConsent = () => ({
    version: 'expert-consent-v1' as const,
    accepted: true as const,
    timestamp: new Date().toISOString(),
});
export type ExpertConsent = ReturnType<typeof makeExpertConsent>;
