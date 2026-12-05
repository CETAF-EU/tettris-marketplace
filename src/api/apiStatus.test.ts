import { AxiosError } from 'axios';
import { describe, expect, it } from 'vitest';
import { getApiRequestStatus, isNotFoundError } from './apiStatus';

describe('API request status', () => {
    it.each([401, 403, 404, 422, 500, 503])('does not call an HTTP %i response an offline API', status => {
        const error = new AxiosError('HTTP failure');
        Object.assign(error, { response: { status }, request: {} });
        expect(getApiRequestStatus(error)).toBe('request-failed');
    });

    it('recognizes a network failure without an HTTP response', () => {
        const error = new AxiosError('Network error');
        Object.assign(error, { request: {} });
        expect(getApiRequestStatus(error)).toBe('unreachable');
    });

    it('does not confuse client-side errors with an unreachable API', () => {
        expect(getApiRequestStatus(new Error('Unexpected response'))).toBe('request-failed');
    });
});

describe('not-found errors', () => {
    it('recognizes an HTTP 404 response', () => {
        const error = new AxiosError('Request failed with status code 404');
        Object.assign(error, { response: { status: 404 }, request: {} });
        expect(isNotFoundError(error)).toBe(true);
    });

    it('does not treat an HTTP 500 response as not found', () => {
        const error = new AxiosError('Request failed with status code 500');
        Object.assign(error, { response: { status: 500 }, request: {} });
        expect(isNotFoundError(error)).toBe(false);
    });

    it('does not treat a network failure without a response as not found', () => {
        const error = new AxiosError('Network error');
        Object.assign(error, { request: {} });
        expect(isNotFoundError(error)).toBe(false);
    });
});
