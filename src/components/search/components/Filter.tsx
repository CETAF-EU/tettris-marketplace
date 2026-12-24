import { useId } from 'react';
import { Field } from 'formik';
import Select, { components, OptionProps, StylesConfig } from 'react-select';
import { Filter as FilterType } from 'app/Types';
import { MakeReadableString } from 'app/Utilities';
import { DatePicker } from 'components/general/FormComponents';
import styles from './filtersBar.module.scss';

type Option = { label: string; value: string };
type Props = {
    filter: FilterType;
    currentValue?: string | string[] | number | boolean | Date;
    SetFilterValue: Function;
};

const optionStyles = <Multi extends boolean>(): StylesConfig<Option, Multi> => ({
    control: (base, state) => ({
        ...base, minHeight: 40, height: 40, borderRadius: 2, borderColor: state.isFocused ? '#555' : '#9a9a9a',
        boxShadow: state.isFocused ? '0 0 0 1px #555' : 'none', fontSize: '0.875rem', flexWrap: 'nowrap',
        ':hover': { borderColor: '#555' },
    }),
    valueContainer: base => ({ ...base, minWidth: 0, flexWrap: 'nowrap', overflow: 'hidden', padding: '0 9px' }),
    input: base => ({ ...base, margin: 0, padding: 0 }),
    placeholder: base => ({ ...base, color: '#666', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }),
    singleValue: base => ({ ...base, color: '#333', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }),
    indicatorsContainer: base => ({ ...base, height: 38 }),
    indicatorSeparator: () => ({ display: 'none' }),
    clearIndicator: base => ({ ...base, padding: '4px', color: '#666' }),
    dropdownIndicator: base => ({ ...base, padding: '5px', color: '#555' }),
    menu: base => ({ ...base, zIndex: 100, minWidth: '100%', width: 'max-content', maxWidth: 'min(320px, 85vw)', color: '#333', fontSize: '0.875rem' }),
    menuList: base => ({ ...base, maxHeight: 250 }),
    option: (base, state) => ({
        ...base, color: '#333', backgroundColor: state.isSelected ? '#e5eef0' : state.isFocused ? '#f0f3f4' : '#fff',
        fontWeight: state.isSelected ? 600 : 400, overflowWrap: 'anywhere',
    }),
});

function CheckedOption(props: OptionProps<Option, true>) {
    return <components.Option {...props}>
        <span className={styles.optionRow}><span className={styles.checkmark} aria-hidden="true">{props.isSelected ? '✓' : ''}</span><span>{props.label}</span></span>
    </components.Option>;
}

export default function Filter({ filter, currentValue, SetFilterValue }: Props) {
    const id = useId();
    const label = MakeReadableString(filter.name);
    const labelElement = <label htmlFor={id} className={styles.label} title={label}>{label}</label>;
    if (filter.type === 'select' && filter.options) {
        const options: Option[] = filter.options.map(option => ({ label: MakeReadableString(option.label), value: String(option.value) }));
        if (filter.name === 'serviceType') {
            return <>{labelElement}<Select<Option, false>
                inputId={id} instanceId={id}
                options={options} value={options.find(option => option.value === currentValue) ?? options[0]}
                onChange={item => { if (item) SetFilterValue(item.value); }} styles={optionStyles<false>()}
                isClearable={false} menuPlacement="auto" /></>;
        }
        const values = Array.isArray(currentValue) ? currentValue : typeof currentValue === 'string' && currentValue ? [currentValue] : [];
        const selected = values.map(value => options.find(option => option.value === value) ?? { label: value, value });
        const summary = selected.length === 0 ? 'Any' : selected.length === 1 ? selected[0].label : `${selected.length} selected`;
        return <>{labelElement}<div title={selected.map(option => option.label).join(', ') || undefined}>
            <Select<Option, true> inputId={id} instanceId={id} isMulti isClearable
                closeMenuOnSelect={false} hideSelectedOptions={false} controlShouldRenderValue={false}
                options={options} value={selected} onChange={items => SetFilterValue(items.map(item => item.value))}
                placeholder={summary} styles={optionStyles<true>()} components={{ Option: CheckedOption }} menuPlacement="auto"
                aria-label={`${label}: ${summary}`} />
        </div></>;
    }
    if (filter.type === 'date') return <>{labelElement}<DatePicker
        selected={currentValue instanceof Date ? currentValue : undefined}
        placeholder="Publishing date" OnChange={(date: Date) => SetFilterValue(date)} /></>;
    return <>{labelElement}<Field id={id} name={filter.name} placeholder={MakeReadableString(filter.placeholder ?? filter.name)} className={styles.input} /></>;
}
