import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { beginOrcidAuthorization, consumeOrcidAuthorization } from './orcidState';

vi.mock('axios', () => ({ default: { post: vi.fn() } }));

const STATE = 'a'.repeat(43);
describe('ORCID browser state', () => {
    beforeEach(() => {
        sessionStorage.clear();
        vi.clearAllMocks();
    });

    it('binds the callback to the originating tab and consumes it once', async () => {
        // jsdom may not supply SubtleCrypto; the browser path uses native SHA-256.
        vi.stubGlobal('crypto', {
            getRandomValues: (value: Uint8Array) => value.fill(7),
            subtle: { digest: vi.fn().mockResolvedValue(new Uint8Array(32).buffer) },
        });
        try {
            vi.mocked(axios.post).mockResolvedValue({
                data: { state: STATE, authorization_url: 'https://orcid.org/oauth/authorize?state=' + STATE },
            });
            expect(await beginOrcidAuthorization()).toContain(STATE);
            expect(consumeOrcidAuthorization(STATE)).toBe('07'.repeat(32));
            expect(consumeOrcidAuthorization(STATE)).toBeNull();
            await beginOrcidAuthorization();
            expect(consumeOrcidAuthorization('wrong')).toBeNull();
            expect(consumeOrcidAuthorization(STATE)).toBeNull();
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('rejects a callback without a matching pending authorization', () => {
        expect(consumeOrcidAuthorization(STATE)).toBeNull();
        expect(consumeOrcidAuthorization(null)).toBeNull();
    });
});
