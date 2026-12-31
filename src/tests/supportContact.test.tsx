import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import Policy from 'components/policy/Policy';
import Support from 'components/support/Support';

vi.mock('components/general/header/Header', () => ({ default: () => null }));
vi.mock('components/general/footer/Footer', () => ({ default: () => null }));
vi.mock('app/Hooks', () => ({ useFetch: () => ({ loading: false }) }));

describe('CETAF support requests', () => {
    it.each([['privacy', Policy], ['support', Support]] as const)(
        'offers the same email ticket action on the %s page',
        (_name, Page) => {
            render(<Page />);
            expect(screen.getByRole('link', { name: /create a support ticket by email/i }))
                .toHaveAttribute('href', 'mailto:info@cetaf.org?subject=Marketplace%20support%20request');
            expect(screen.queryByText('Marketplace contact page')).not.toBeInTheDocument();
        },
    );
});
