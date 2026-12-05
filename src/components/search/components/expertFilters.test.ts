import { describe, expect, it } from 'vitest';
import Filters from 'sources/searchFilters/TaxonomicExpertFilters.json';
import { canonicalExpertFilters } from './expertFilters';

describe('expert filter options', () => {
    it('uses the exact stored values for all sub-disciplines and research areas', () => {
        const filters = canonicalExpertFilters(Filters.taxonomicExpertFilters);
        const sub = filters.find(f => f.name === 'subTaxonomicGroup')!;
        const research = filters.find(f => f.name === 'appliedResearch')!;
        expect(sub.options).toHaveLength(37);
        expect(sub.options).toContainEqual({label: 'Algae', value: 'Algae'});
        expect(research.options).toHaveLength(143);
        expect(filters.filter(f => f.name.startsWith('sub'))).toHaveLength(1);
    });
});
