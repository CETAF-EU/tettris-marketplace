import axios from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { storeAuthToken } from 'api/auth/session';
import checkIfOrcidExists from './checkIfOrcidExists';

vi.mock('axios', () => ({ default: { get: vi.fn() } }));

describe('ORCID owner-only lookup', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
    });

    it('does not perform a Cordra search without a bearer token', async () => {
        const result = await checkIfOrcidExists('0000-0002-1825-0097');
        expect(result).toBeNull();
        expect(axios.get).not.toHaveBeenCalled();
    });

    it('queries mine and rejects a different ORCID record', async () => {
        storeAuthToken('synthetic-auth');
        vi.mocked(axios.get).mockResolvedValue({
            data: {
                taxonomicExperts: [{
                    taxonomicExpert: {
                        '@id': '20.5000/other',
                        'schema:person': { 'schema:orcid': '0000-0003-1111-2222' },
                    },
                }],
                metadata: { totalRecords: 1 },
            },
        });
        const result = await checkIfOrcidExists('0000-0002-1825-0097');
        expect(result).toBeNull();

        const [, options] = vi.mocked(axios.get).mock.calls[0];
        expect(options?.params?.scope).toBe('mine');
        expect(options?.params?.query).toBeUndefined();
        expect(options?.headers?.Authorization).toBe('Bearer synthetic-auth');
    });
    it('matches a legacy ORCID URL and preserves uppercase X', async () => {
        storeAuthToken('synthetic-auth');
        vi.mocked(axios.get).mockResolvedValue({
            data: { taxonomicExperts: [{ taxonomicExpert: {
                '@id': 'test/expert', 'schema:person': { 'schema:orcid': 'https://orcid.org/0000-0002-1694-233x' },
            } }], metadata: { totalRecords: 1 } },
        });
        expect(await checkIfOrcidExists('0000-0002-1694-233X', true)).not.toBeNull();
    });

    it('does not silently treat an unavailable ownership lookup as a new profile', async () => {
        storeAuthToken('synthetic-auth');
        vi.mocked(axios.get).mockRejectedValue(new Error('Unavailable'));
        await expect(checkIfOrcidExists('0000-0002-1825-0097', true)).rejects.toThrow('Unavailable');
    });
});
