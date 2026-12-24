import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Footer from 'components/general/footer/Footer';

// Link to the actual Marketplace API, not the private Cordra admin API.
const API_DOCS = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') + '/docs';

describe('footer', () => {
    it("links API Docs to the Marketplace API documentation, in both layouts", () => {
        render(<Footer />);

        const links = screen.getAllByRole('link', { name: 'API Docs' });

        expect(links).toHaveLength(2);
        for (const link of links) {
            expect(link).toHaveAttribute('href', API_DOCS);
        }
    });

    it('places the CETAF moderation panel directly before Support on mobile and desktop', () => {
        const { container } = render(<Footer />);
        const links = Array.from(container.querySelectorAll('a'));
        for (const support of links.filter(link => link.getAttribute('href') === '/support')) {
            const previous = links[links.indexOf(support) - 1];
            expect(previous).toHaveAttribute('href', '/staff');
            expect(previous).toHaveTextContent('CETAF moderation panel');
        }
        expect(screen.getAllByRole('link', { name: 'CETAF moderation panel' })).toHaveLength(2);
    });

    it('has no link into /cordra, which is restricted to staff', () => {
        const { container } = render(<Footer />);

        for (const link of container.querySelectorAll('a')) {
            expect(link.getAttribute('href') ?? '').not.toMatch(/\/cordra(\/|#|$)/);
        }
    });
});
