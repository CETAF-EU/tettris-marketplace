import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import PersonAffiliation, { identifierUrl } from './PersonAffiliation';
import type { Author } from 'app/Types';

describe('person attribution', () => {
    it('expands bare ORCID identifiers and refuses non-web URLs', () => {
        expect(identifierUrl('0000-0002-1694-233x')).toBe('https://orcid.org/0000-0002-1694-233X');
        expect(identifierUrl('javascript:alert(1)')).toBeNull();
    });
    it('renders schema:Person with the author name and full ORCID link', () => {
        const author = { '@type': 'schema:Person', 'schema:identifier': '0000-0002-1825-0097', 'schema:name': 'Synthetic Author' } as unknown as Author;
        render(<PersonAffiliation name="authors" objectsArray={[author]} />);
        expect(screen.getByText('Synthetic Author')).toBeInTheDocument();
        expect(screen.getByRole('link')).toHaveAttribute('href', 'https://orcid.org/0000-0002-1825-0097');
    });
});
