import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faMagnifyingGlass, faFilterCircleXmark } from '@fortawesome/free-solid-svg-icons';
import { Field, Formik, Form } from 'formik';
import { useId, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Dict, Filter as FilterType } from 'app/Types';
import Filters from 'sources/searchFilters/Filters.json';
import TaxonomicServiceFilters from 'sources/searchFilters/TaxonomicServiceFilters.json';
import TaxonomicExpertFilters from 'sources/searchFilters/TaxonomicExpertFilters.json';
import { canonicalExpertFilters } from './expertFilters';
import Filter from './Filter';
import { Color, getColor } from 'components/general/ColorPage';
import styles from './filtersBar.module.scss';

type Props = { ToggleFilters?: Function };

const expertFilters = canonicalExpertFilters(TaxonomicExpertFilters.taxonomicExpertFilters);
const serviceFilters: FilterType[] = [...TaxonomicServiceFilters.taxonomicServiceFilters];

export default function FiltersBar({ ToggleFilters }: Props) {
    const [searchParams, setSearchParams] = useSearchParams();
    const queryId = useId();
    const serviceType = searchParams.get('serviceType') || 'taxonomicService';
    const filters = useMemo<FilterType[]>(() => [
        ...Filters.filters,
        ...(serviceType === 'taxonomicExpert' ? expertFilters : serviceType === 'taxonomicService' ? serviceFilters : []),
    ], [serviceType]);
    const initialValues = useMemo(() => {
        const values: Dict = { query: searchParams.get('query') ?? '' };
        for (const filter of filters) {
            values[filter.name] = filter.type === 'select' && filter.name !== 'serviceType'
                ? searchParams.getAll(filter.name)
                : searchParams.get(filter.name) ?? filter.default ?? '';
        }
        return values;
    }, [searchParams, filters]);
    const variant = getColor(window.location) as Color;

    function apply(values: Dict) {
        const next = new URLSearchParams();
        Object.entries(values).forEach(([key, value]) => {
            if (Array.isArray(value)) value.forEach(item => next.append(key, String(item)));
            else if (value && value !== 'taxonomicService') next.set(key, String(value));
        });
        setSearchParams(next);
        ToggleFilters?.();
    }

    return <Formik initialValues={initialValues} enableReinitialize onSubmit={apply}>
        {({ values, setFieldValue, resetForm }) => <Form translate="no" className={styles.grid} data-filter-count={filters.length}>
            <div className={styles.field}>
                <label htmlFor={queryId} className={styles.label} title="Search by words in the public catalogue">Search query</label>
                <div className={styles.queryInput}>
                    <FontAwesomeIcon icon={faMagnifyingGlass} aria-hidden="true" />
                    <Field id={queryId} name="query" placeholder={serviceType === 'taxonomicExpert' ? 'John Doe' : 'pollinator academy'} className={styles.input} />
                </div>
            </div>
            {filters.map(filter => <div key={filter.name} className={styles.field}>
                <Filter filter={filter} currentValue={values[filter.name]}
                    SetFilterValue={(value: string | string[] | number | boolean) => {
                        if (filter.name === 'serviceType') {
                            // A type switch clears the old type's filters, preserving the typed query.
                            const next = new URLSearchParams();
                            if (value !== 'taxonomicService') next.set('serviceType', String(value));
                            if (values.query) next.set('query', String(values.query));
                            setSearchParams(next);
                        } else setFieldValue(filter.name, value);
                    }} />
            </div>)}
            <div className={styles.actions}>
                <button type="submit" className={`${styles.searchButton} bgc-${variant} tc-white`}>Search</button>
                <button type="button" className={`${styles.resetButton} bgc-error tc-white`} title="Reset all filters" aria-label="Reset all filters"
                    onClick={() => {
                        const next = new URLSearchParams();
                        if (serviceType !== 'taxonomicService') next.set('serviceType', serviceType);
                        setSearchParams(next);
                        const cleared: Dict = { query: '' };
                        for (const filter of filters) cleared[filter.name] = filter.name === 'serviceType'
                            ? serviceType : filter.type === 'select' ? [] : filter.default ?? '';
                        resetForm({ values: cleared });
                    }}>
                    <FontAwesomeIcon icon={faFilterCircleXmark} aria-hidden="true" />
                </button>
            </div>
        </Form>}
    </Formik>;
}
