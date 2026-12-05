import { describe, expect, it } from 'vitest';
import { prepareSubmission, isBlankSubmissionValue } from './submissionValues';

describe('submission values', () => {
    it('preserves boolean false, zero, dates and uploaded files', () => {
        const date = new Date('2026-12-05T00:00:00Z');
        const image = new File(['image'], 'photo.png');
        expect(prepareSubmission({ active: false, count: 0, date, image, empty: '' })).toEqual({ active: false, count: 0, date, image });
        expect(isBlankSubmissionValue(false)).toBe(false);
        expect(isBlankSubmissionValue(0)).toBe(false);
    });
    it('sends null for explicitly cleared fields on update', () => {
        expect(prepareSubmission({ person: { name: 'Test', links: [], biography: '', count: 0 }, omitted: undefined }, true))
            .toEqual({ person: { name: 'Test', links: null, biography: null, count: 0 }, omitted: null });
    });
    it('removes empty array entries on creation', () => {
        expect(prepareSubmission({ list: ['', 'test', false, 0] })).toEqual({ list: ['test', false, 0] });
    });
    it('does not shift positional service metadata slots', () => {
        expect(prepareSubmission({ 'schema:additionalProperty': [[], ['store'], 'free'] }))
            .toEqual({ 'schema:additionalProperty': [null, ['store'], 'free'] });
    });
});
