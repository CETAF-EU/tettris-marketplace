import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/*
 * Keeps .env.example in step with the settings the site uses: the placeholders
 * the dockerfile builds with, the ones docker-entrypoint.sh fills in at start-up,
 * and the import.meta.env values the code reads.
 * tettris-marketplace-infrastructure reads .env.example to check its Railway
 * variables against it.
 */
// A string, not a URL object: under jsdom, URL is jsdom's class, which Node refuses.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const sorted = (names: Iterable<string>) => [...new Set(names)].sort();

const templateNames = () =>
    sorted([...read('.env.example').matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map((match) => match[1]));

// The names in the loop that fills in the placeholders, not every VITE_ name in the script.
const entrypointNames = () => {
    const loop = read('docker-entrypoint.sh').match(/^for var in([\s\S]*?); do$/m);
    if (!loop) throw new Error("docker-entrypoint.sh's loop over the placeholders wasn't found");
    return sorted(loop[1].split(/[\s\\]+/).filter(Boolean));
};

const dockerfilePlaceholders = () =>
    sorted([...read('dockerfile').matchAll(/\b(VITE_[A-Z0-9_]+)=__\1__/g)].map((match) => match[1]));

const sourceFiles = (folder: string): string[] =>
    readdirSync(folder).flatMap((name) => {
        const path = join(folder, name);
        if (statSync(path).isDirectory()) return sourceFiles(path);
        return /\.(ts|tsx)$/.test(name) ? [path] : [];
    });

const namesReadByCode = () =>
    sorted(sourceFiles(join(root, 'src')).flatMap((path) =>
        [...readFileSync(path, 'utf8').matchAll(/import\.meta\.env\.(VITE_[A-Z0-9_]+)/g)].map((match) => match[1])));

describe('.env.example', () => {
    it('finds the settings it checks', () => {
        // Guards against patterns that match nothing and pass every other test.
        expect(entrypointNames()).toContain('VITE_API_URL');
        expect(namesReadByCode()).toContain('VITE_API_URL');
    });

    it('lists exactly the values docker-entrypoint.sh fills in', () => {
        expect(templateNames()).toEqual(entrypointNames());
    });

    it('matches the placeholders the dockerfile builds with', () => {
        expect(dockerfilePlaceholders()).toEqual(entrypointNames());
    });

    it('covers every import.meta.env value the code reads', () => {
        const missing = namesReadByCode().filter((name) => !entrypointNames().includes(name));
        expect(missing).toEqual([]);
    });
});
