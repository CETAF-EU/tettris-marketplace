import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TaxonomicExpert } from 'app/Types';
import { clearRegistrationSession } from 'api/auth/registrationSession';
import FormBuilder from './FormBuilder';

// jsdom lacks blob-backed workers. Keep the actual captcha hook and widget.
const startWorker = vi.fn(function () { return { postMessage: vi.fn(), terminate: vi.fn() }; });
const fetchPuzzle = vi.fn().mockRejectedValue(new Error('Unexpected puzzle request'));
const blobUrlDescriptor = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');

beforeAll(() => {
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: () => 'blob:captcha-worker' });
});

afterAll(() => {
    if (blobUrlDescriptor) {
        Object.defineProperty(URL, 'createObjectURL', blobUrlDescriptor);
    } else {
        Reflect.deleteProperty(URL, 'createObjectURL');
    }
});

const savedExpert = { taxonomicExpert: { '@id': 'test/expert' } } as TaxonomicExpert;
const imageUrl = 'https://marketplace.example.invalid/uploads/files/profile.png';
const expertForm = {
    person: {
        title: 'Person',
        type: 'object',
        jsonPath: "$['schema:person']",
        fields: [{
            title: 'Profile picture',
            type: 'image',
            description: '',
            jsonPath: "$['schema:person']['schema:ProfilePicture']",
            required: true,
        }],
    },
};

function renderForm(kind: 'service' | 'create' | 'update') {
    const isExpert = kind !== 'service';
    window.history.replaceState(null, '', isExpert ? '/te/registerYourExpertise' : '/ts/propose');
    const complete = vi.fn();
    const { container } = render(
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <FormBuilder
                formTemplate={isExpert ? expertForm : {}}
                OrcidData={{}}
                TaxonomicExpert={kind === 'update' ? savedExpert : null}
                Email={null}
                SetCompleted={complete}
            />
        </MemoryRouter>,
    );
    return { container, complete, submit: screen.getByRole('button', { name: 'Submit' }) };
}

beforeEach(() => {
    vi.clearAllMocks();
    clearRegistrationSession();
    vi.stubEnv('VITE_API_URL', '/api');
    vi.stubGlobal('Worker', startWorker);
    vi.stubGlobal('fetch', fetchPuzzle);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
});

describe('Friendly Captcha in submission forms', () => {
    it('submits a service with no widget or solution when the switch is off', async () => {
        vi.stubEnv('VITE_FRIENDLY_CAPTCHA_ENABLED', '  FALSE  ');
        const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: {} });
        const { container, complete, submit } = renderForm('service');

        expect(container.querySelector('#use-friendly-captcha-container')).toBeNull();
        expect(startWorker).not.toHaveBeenCalled();
        expect(submit).toBeEnabled();
        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(submit);

        await waitFor(() => expect(complete).toHaveBeenCalledOnce());
        expect(post).toHaveBeenCalledOnce();
        expect(post).toHaveBeenCalledWith('/api/cordra/services', expect.objectContaining({
            captcha_solution: null,
        }), expect.anything());
        expect(fetchPuzzle).not.toHaveBeenCalled();
    });

    it.each(['create', 'update'] as const)('uploads the expert picture before %s with the switch off', async (kind) => {
        vi.stubEnv('VITE_FRIENDLY_CAPTCHA_ENABLED', 'false');
        vi.spyOn(axios, 'get').mockResolvedValue({ data: { profile_photo_collection: true } });
        const post = vi.spyOn(axios, 'post')
            .mockResolvedValueOnce({ data: { url: imageUrl } })
            .mockResolvedValueOnce({ data: { taxonomic_expert: savedExpert } });
        const put = vi.spyOn(axios, 'put').mockResolvedValue({ data: { taxonomicExpert: savedExpert } });
        const { container, complete, submit } = renderForm(kind);

        await waitFor(() => expect(container.querySelector('input[type="file"]')).toBeInTheDocument());
        const picture = new File(['synthetic'], 'profile.png', { type: 'image/png' });
        fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [picture] } });
        await screen.findByRole('img', { name: 'Current profile' });
        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(submit);

        await waitFor(() => expect(complete).toHaveBeenCalledOnce());
        expect(post).toHaveBeenNthCalledWith(1, '/api/uploads/upload-image', expect.any(FormData), expect.anything());
        const payload = expect.objectContaining({
            captcha_solution: null,
            taxonomic_expert_record: expect.objectContaining({
                'schema:person': expect.objectContaining({ 'schema:ProfilePicture': imageUrl }),
            }),
        });
        if (kind === 'create') {
            expect(post).toHaveBeenNthCalledWith(2, '/api/cordra/experts', payload, expect.anything());
        } else {
            expect(put).toHaveBeenCalledOnce();
            expect(put).toHaveBeenCalledWith('/api/cordra/experts/test%2Fexpert', payload, expect.anything());
        }
        expect(startWorker).not.toHaveBeenCalled();
        expect(fetchPuzzle).not.toHaveBeenCalled();
    });

    it.each([undefined, '', '__VITE_FRIENDLY_CAPTCHA_ENABLED__', '  TrUe  ', 'unexpected'])(
        'requires a captcha solution with switch value %s', (value) => {
            vi.stubEnv('VITE_FRIENDLY_CAPTCHA_ENABLED', value ?? '');
            if (value === undefined) delete process.env.VITE_FRIENDLY_CAPTCHA_ENABLED;
            const { container, submit } = renderForm('service');

            expect(container.querySelector('#use-friendly-captcha-container')).toBeInTheDocument();
            expect(startWorker).toHaveBeenCalled();
            expect(submit).toBeDisabled();
        },
    );
});
