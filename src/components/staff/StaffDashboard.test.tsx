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
        fireEvent.click(screen.getByRole('button', { name: 'Send setup code' }));
        await screen.findByLabelText('Six-digit setup code');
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

    it('does not offer bootstrap when the backend says it is closed', async () => {
        const get = vi.spyOn(axios, 'get').mockResolvedValue({ data: { available: false, email: null } });
        render(<StaffDashboard />);
        await waitFor(() => expect(get).toHaveBeenCalled());
        expect(screen.queryByRole('button', { name: 'Send setup code' })).not.toBeInTheDocument();
    });
});
