import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StaffDashboard from './StaffDashboard';

vi.mock('components/general/header/Header', () => ({ default: () => null }));
vi.mock('components/general/footer/Footer', () => ({ default: () => null }));
vi.mock('components/taxonomicExpert/components/PrivateEvidence', () => ({ default: () => null }));

afterEach(() => { vi.restoreAllMocks(); });

describe('initial staff administrator setup', () => {
    it('allows the fixed-recipient setup and requires matching new passwords, then returns to sign in', async () => {
        vi.spyOn(axios, 'get').mockResolvedValue({ data: { available: true, email: 'info@cetaf.org' } });
        const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: {} });
        const { container } = render(<StaffDashboard />);
        expect(await screen.findByText('info@cetaf.org')).toBeInTheDocument();
        expect(screen.getByRole('main')).toHaveClass('overflow-auto');
        fireEvent.click(screen.getByRole('button', { name: 'Send setup code' }));
        await screen.findByLabelText('Six-digit setup code');
        expect(screen.getByText('The mail server accepted the setup email. Check your inbox and spam or junk folder.')).toBeInTheDocument();
        expect(post).toHaveBeenNthCalledWith(1, expect.stringContaining('/staff/setup/request-code'), {}, expect.anything());
        fireEvent.change(screen.getByLabelText('Six-digit setup code'), { target: { value: '123456' } });
        fireEvent.change(screen.getByLabelText('New administrator password'), { target: { value: 'synthetic-password' } });
        fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'different-password' } });
        fireEvent.click(screen.getByRole('button', { name: 'Create administrator account' }));
        expect(await screen.findByText('The passwords do not match.')).toBeInTheDocument();
        expect(post).toHaveBeenCalledTimes(1);
        fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'synthetic-password' } });
        fireEvent.click(screen.getByRole('button', { name: 'Create administrator account' }));
        await screen.findByText('Administrator account created. Sign in with your new password.');
        expect(post).toHaveBeenNthCalledWith(2, expect.stringContaining('/staff/setup/complete'), { code: '123456', password: 'synthetic-password' }, expect.anything());
        expect(container.querySelector('input[type="email"]')).toHaveValue('info@cetaf.org');
        expect(screen.queryByText('Set up the first administrator')).not.toBeInTheDocument();
    });

    it('reports an SMTP failure without opening the password setup form', async () => {
        vi.spyOn(axios, 'get').mockResolvedValue({ data: { available: true, email: 'initial@example.invalid' } });
        const detail = 'Unable to deliver the setup code. Contact the deployment operator.';
        vi.spyOn(axios, 'post').mockRejectedValue({ isAxiosError: true, response: { status: 503, data: { detail } } });
        render(<StaffDashboard />);
        fireEvent.click(await screen.findByRole('button', { name: 'Send setup code' }));
        expect(await screen.findByRole('alert')).toHaveTextContent(detail);
        expect(screen.queryByLabelText('Six-digit setup code')).not.toBeInTheDocument();
        expect(screen.queryByText(/mail server accepted/)).not.toBeInTheDocument();
    });

    it('does not offer bootstrap when the backend says it is closed', async () => {
        const get = vi.spyOn(axios, 'get').mockResolvedValue({ data: { available: false, email: null } });
        render(<StaffDashboard />);
        await waitFor(() => expect(get).toHaveBeenCalled());
        expect(screen.queryByRole('button', { name: 'Send setup code' })).not.toBeInTheDocument();
    });
});

describe('staff moderation and invitations', () => {
    it('lets an administrator change an approved record only with a reason', async () => {
        vi.spyOn(axios, 'get').mockImplementation(async (url, config) => {
            if (url.endsWith('/setup')) return { data: { available: false } };
            if (url.endsWith('/records')) return { data: { total: config?.params?.status === 'accepted' ? 1 : 0, items: config?.params?.status === 'accepted' ? [{ id: 'synthetic/expert', name: 'Example expert', status: 'accepted' }] : [] } };
            return { data: { record: { '@id': 'synthetic/expert', 'schema:person': { 'schema:name': 'Example expert' } }, revision: 'r', lifecycle: {}, third_party_confirmation_required: false } };
        });
        const post = vi.spyOn(axios, 'post').mockImplementation(async url => ({ data: url.endsWith('/login') ? { token: 'test-token', role: 'administrator', email: 'admin@example.invalid' } : {} }));
        render(<StaffDashboard />);
        fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'admin@example.invalid' } });
        fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'synthetic-password' } });
        fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
        const approved = await screen.findByRole('button', { name: 'Approved' });
        await waitFor(() => expect(approved).toBeEnabled());
        fireEvent.click(approved);
        const item = await screen.findByRole('button', { name: /Example expert/ });
        await waitFor(() => expect(item).toBeEnabled());
        fireEvent.click(item);
        const reject = await screen.findByRole('button', { name: 'Reject and unpublish' });
        expect(reject).toBeDisabled();
        const reason = screen.getByLabelText(/Reason for decision/);
        expect(reason).toBeRequired();
        fireEvent.change(reason, { target: { value: '   ' } });
        expect(reject).toBeDisabled();
        fireEvent.change(reason, { target: { value: 'Correction needed' } });
        expect(reject).toBeEnabled();
        fireEvent.click(reject);
        await waitFor(() => expect(post).toHaveBeenCalledWith(expect.stringContaining('/staff/review'), expect.objectContaining({ decision: 'rejected', reason: 'Correction needed', id: 'synthetic/expert' }), expect.anything()));
    });

    it('sends an invite without a password and allows the recipient to activate', async () => {
        vi.spyOn(axios, 'get').mockImplementation(async url => ({ data: url.endsWith('/setup') ? { available: false } : url.endsWith('/records') ? { total: 0, items: [] } : [] }));
        const post = vi.spyOn(axios, 'post').mockImplementation(async url => ({ data: url.endsWith('/login') ? { token: 'test-token', role: 'administrator', email: 'admin@example.invalid' } : { email: 'new@example.invalid' } }));
        const view = render(<StaffDashboard />);
        fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'admin@example.invalid' } });
        fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'synthetic-password' } });
        fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
        const accounts = await screen.findByRole('button', { name: 'Staff accounts' });
        await waitFor(() => expect(accounts).toBeEnabled());
        fireEvent.click(accounts);
        fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'new@example.invalid' } });
        const send = screen.getByRole('button', { name: 'Send invitation' });
        await waitFor(() => expect(send).toBeEnabled());
        fireEvent.click(send);
        await waitFor(() => expect(post).toHaveBeenCalledWith(expect.stringContaining('/staff/accounts'), { email: 'new@example.invalid', role: 'moderator' }, expect.anything()));
        view.unmount();
        window.history.replaceState(null, '', '/staff#invite=' + 'a'.repeat(43));
        render(<StaffDashboard />);
        expect(window.location.hash).toBe('');
        fireEvent.change(screen.getByLabelText('New password (12+ characters)'), { target: { value: 'synthetic-password' } });
        fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'synthetic-password' } });
        fireEvent.click(screen.getByRole('button', { name: 'Activate account' }));
        await screen.findByText('Your staff account is ready. Sign in with your new password.');
        expect(screen.getByLabelText('Email')).toHaveValue('new@example.invalid');
        window.history.replaceState(null, '', '/');
    });
});
