import { render, screen } from '@testing-library/react';
import { AxiosError } from 'axios';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { setupStore } from 'app/Store';
import GetTaxonomicExpert from 'api/taxonomicExpert/GetTaxonomicExpert';
import GetTaxonomicService from 'api/taxonomicService/GetTaxonomicService';
import TaxonomicExpert from 'components/taxonomicExpert/TaxonomicExpert';
import TaxonomicService from 'components/taxonomicService/TaxonomicService';

vi.mock('api/taxonomicService/GetTaxonomicService', () => ({ default: vi.fn() }));
vi.mock('api/taxonomicExpert/GetTaxonomicExpert', () => ({ default: vi.fn() }));
vi.mock('components/general/header/Header', () => ({ default: () => null }));
vi.mock('components/general/footer/Footer', () => ({ default: () => null }));

const ID = '20.500.14547/abc123';

function httpError(status: number) {
    const error = new AxiosError(`Request failed with status code ${status}`);
    Object.assign(error, { response: { status }, request: {} });
    return error;
}

function renderAt(path: string) {
    render(
        <Provider store={setupStore()}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/ts/:prefix/:suffix" element={<TaxonomicService />} />
                    <Route path="/te/:prefix/:suffix" element={<TaxonomicExpert />} />
                </Routes>
            </MemoryRouter>
        </Provider>
    );
}

describe('a record that is missing or not public', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    it('shows that the taxonomic service is not available, without the raw error', async () => {
        vi.mocked(GetTaxonomicService).mockRejectedValue(httpError(404));
        renderAt(`/ts/${ID}`);

        expect(await screen.findByText(
            'This taxonomic service is not available. It may have been removed, or be awaiting review.'
        )).toBeInTheDocument();
        expect(screen.queryByText(/status code 404/)).not.toBeInTheDocument();
    });

    it('keeps the generic message for other service errors', async () => {
        vi.mocked(GetTaxonomicService).mockRejectedValue(httpError(500));
        renderAt(`/ts/${ID}`);

        expect(await screen.findByText(
            `An error occurred whilst searching for Taxonomic Service with ID: ${ID}`
        )).toBeInTheDocument();
        expect(screen.getByText('Request failed with status code 500')).toBeInTheDocument();
    });

    it('shows that the expert profile is not available, without the raw error', async () => {
        vi.mocked(GetTaxonomicExpert).mockRejectedValue(httpError(404));
        renderAt(`/te/${ID}`);

        expect(await screen.findByText(
            'This expert profile is not available. It may have been removed, or be awaiting review.'
        )).toBeInTheDocument();
        expect(screen.queryByText(/status code 404/)).not.toBeInTheDocument();
    });

    it('names the taxonomic expert in the generic message for other expert errors', async () => {
        vi.mocked(GetTaxonomicExpert).mockRejectedValue(httpError(500));
        renderAt(`/te/${ID}`);

        expect(await screen.findByText(
            `An error occurred whilst searching for Taxonomic Expert with ID: ${ID}`
        )).toBeInTheDocument();
        expect(screen.queryByText(/Taxonomic Service/)).not.toBeInTheDocument();
    });
});
