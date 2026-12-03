import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Footer from 'components/general/footer/Footer';

// The public copy of the API documentation that Cordra's admin UI bundles.
const CORDRA_API_DOCS = 'https://www.cordra.org/documentation/openapi/index.html';

describe('footer', () => {
    it("links API Docs to Cordra's public documentation, in both layouts", () => {
        render(<Footer />);

        const links = screen.getAllByRole('link', { name: 'API Docs' });

        expect(links).toHaveLength(2);
        for (const link of links) {
            expect(link).toHaveAttribute('href', CORDRA_API_DOCS);
        }
    });

    it('has no link into /cordra, which is restricted to staff', () => {
        const { container } = render(<Footer />);

        for (const link of container.querySelectorAll('a')) {
            expect(link.getAttribute('href') ?? '').not.toMatch(/\/cordra(\/|#|$)/);
        }
    });
});
