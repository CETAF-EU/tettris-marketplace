import { describe, expect, it } from 'vitest';
import Form from './TaxonomicServiceForm.json';
import Filters from '../searchFilters/TaxonomicServiceFilters.json';

describe('service language metadata', () => {
    it('uses the same current codes and names for submission and search', () => {
        const fields = Object.values(Form).flatMap(section => section.fields as unknown as Array<{ jsonPath: string; options?: string[]; mapping?: Record<string, string> }>);
        const language = fields.find(f => f.jsonPath.includes('availableLanguage'))!;
        const filters = Filters.taxonomicServiceFilters.find(f => f.name === 'language')!.options!;
        expect([...language.options!].sort()).toEqual(filters.map(f => f.value).sort());
        expect(language.options).toContain('tr');
        expect(language.options).toContain('sl');
        expect(language.options).not.toContain('tk');
        for (const [code, label] of [['tr','Turkish'],['sl','Slovenian'],['et','Estonian'],['pt','Portuguese'],['uk','Ukrainian']]) {
            expect(language.mapping![code]).toBe(label);
            expect(filters).toContainEqual({ value: code, label });
        }
    });
});
