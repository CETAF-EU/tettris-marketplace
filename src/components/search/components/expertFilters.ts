import type { Filter } from 'app/Types';
import ExpertForm from 'sources/forms/TaxonomicExpertForm.json';

// The form values mirror the current Cordra schema. Use the same values
// for searching; do not send the obsolete camelCase sub-group aliases.
export function canonicalExpertFilters(filters: Filter[]): Filter[] {
    const sub = ExpertForm.Taxon.fields.find(field => field.jsonPath.includes("schema:additionalType"));
    const research = ExpertForm.Taxon.fields.find(field => field.jsonPath.includes("schema:ResearchProject"));
    return filters.filter(filter => !filter.name.startsWith('sub') || filter.name === 'subTaxonomicGroup')
        .map(filter => {
            if (filter.name === 'subTaxonomicGroup') return {
                ...filter,
                options: (sub?.options ?? []).map(value => ({ label: value, value })),
            };
            if (filter.name === 'appliedResearch') return {
                ...filter,
                options: (research?.options ?? []).map(value => ({
                    label: value.replace(/^\d+ - /, ''), value,
                })).sort((a, b) => a.label.localeCompare(b.label)),
            };
            return filter;
        });
}
