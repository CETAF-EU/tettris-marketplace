import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import FiltersBar from './FiltersBar';

function Location() {
    return <output data-testid="location">{useLocation().search}</output>;
}
function open(url: string) {
    return render(<MemoryRouter initialEntries={[url]}><FiltersBar /><Location /></MemoryRouter>);
}
const params = () => new URLSearchParams(screen.getByTestId('location').textContent ?? '');

describe('compact catalogue filters', () => {
    it('shows a selection count without chips, lets the user deselect an option and submits repeated filters', async () => {
        open('/search?language=hr&language=da&language=lb&language=nl&language=en&language=et');
        expect(screen.getByRole('combobox', { name: 'Language: 6 selected' })).toBeInTheDocument();
        expect(screen.getByText('6 selected')).toBeInTheDocument();
        expect(screen.queryByText('Croatian')).not.toBeInTheDocument();
        fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Language: 6 selected' }));
        const list = await screen.findByRole('listbox');
        const croatian = within(list).getByRole('option', { name: /Croatian/ });
        expect(croatian).toHaveAttribute('aria-selected', 'true');
        fireEvent.click(croatian);
        expect(screen.getByRole('combobox', { name: 'Language: 5 selected' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Search' }));
        await waitFor(() => expect(params().getAll('language')).toEqual(['da', 'lb', 'nl', 'en', 'et']));
        fireEvent.click(screen.getByRole('button', { name: 'Reset all filters' }));
        await waitFor(() => expect(params().getAll('language')).toEqual([]));
        expect(screen.getByRole('combobox', { name: 'Language: Any' })).toBeInTheDocument();
    });

    it('switches catalogue types without carrying filters over, preserves the query, and loads expert options', async () => {
        open('/search?query=beetle&language=en');
        fireEvent.change(screen.getByLabelText('Search query'), { target: { value: 'moss' } });
        fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Service Type' }));
        fireEvent.click(await screen.findByRole('option', { name: 'Taxonomic Expert' }));
        await waitFor(() => expect(params().get('serviceType')).toBe('taxonomicExpert'));
        expect(params().get('query')).toBe('moss');
        expect(params().getAll('language')).toEqual([]);
        expect(screen.getByRole('combobox', { name: 'Location: Any' })).toBeInTheDocument();
        expect(screen.getByRole('combobox', { name: 'Sub Taxonomic Group: Any' })).toBeInTheDocument();
        expect(screen.queryByLabelText('Taxonomic Range')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Reset all filters' }));
        await waitFor(() => expect(params().get('query')).toBeNull());
        expect(params().get('serviceType')).toBe('taxonomicExpert');
    });
});
