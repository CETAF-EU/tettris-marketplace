import { describe, it, expect } from 'vitest';
import ExpertForm from './TaxonomicExpertForm.json';

describe('expert form country and field limits', () => {
    const fields = Object.values(ExpertForm).flatMap(section => section.fields as unknown as Array<{ jsonPath: string; options?: string[]; mapping?: Record<string, string>; maxChars?: number }>);
    const field = (path: string) => fields.find(item => item.jsonPath === path)!;
    it('shows all existing country names with distinct ISO alpha-2 codes', () => {
        const location = field("$['schema:person']['schema:location']");
        expect(location.options).toHaveLength(196);
        const codes = location.options!.map(name => {
            const label = location.mapping![name];
            expect(label.startsWith(name + ' (')).toBe(true);
            expect(label).toMatch(/\([A-Z]{2}\)$/);
            return label.slice(-3,-1);
        });
        expect(new Set(codes).size).toBe(196);
        expect(location.mapping!['Belgium']).toBe('Belgium (BE)');
        expect(location.mapping!['United Kingdom']).toBe('United Kingdom (GB)');
    });
    it('keeps form name, email and scope within the current schema limits', () => {
        expect(field("$['schema:person']['schema:name']").maxChars).toBe(128);
        expect(field("$['schema:person']['schema:email']").maxChars).toBe(128);
        expect(field("$['schema:Taxon']['schema:about']").maxChars).toBe(2048);
    });
});
