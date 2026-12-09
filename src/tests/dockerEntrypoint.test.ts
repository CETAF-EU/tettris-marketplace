// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';

/*
 * Runs docker-entrypoint.sh in the image's own runtime base, the dockerfile's
 * last FROM. Its BusyBox tools differ from GNU's: its grep has no --include,
 * which once switched the placeholder check off without a word.
 * Needs Docker. Outside CI, the tests are skipped when Docker isn't running;
 * in CI they always run.
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

const runtimeBase = () => {
    const bases = [...read('dockerfile').matchAll(/^FROM (\S+)/gm)].map((match) => match[1]);
    return bases[bases.length - 1];
};

const placeholderNames = () =>
    [...read('dockerfile').matchAll(/\b(VITE_[A-Z0-9_]+)=__\1__/g)].map((match) => match[1]);

it('provides an optional runtime placeholder for the captcha switch', () => {
    expect(placeholderNames()).toContain('VITE_FRIENDLY_CAPTCHA_ENABLED');
    const entrypoint = read('docker-entrypoint.sh');
    const replacementLoop = entrypoint.match(/^for var in([\s\S]*?); do$/m)?.[1];
    expect(replacementLoop).toMatch(/\bVITE_FRIENDLY_CAPTCHA_ENABLED\b/);
    expect(entrypoint).not.toMatch(/^required_vars=.*\bVITE_FRIENDLY_CAPTCHA_ENABLED\b/m);
});

// The required values; the others are left unset, so they become empty.
const ENV: Record<string, string> = {
    VITE_API_URL: '/api',
    VITE_HANDLE_URL: 'https://hdl.handle.net/',
    VITE_DEV: 'true',
};

const docker = (args: string[], input?: string) =>
    spawnSync('docker', args, { input, encoding: 'utf8', timeout: 300_000 });

const dockerRunning = docker(['version']).status === 0;

const BUILT_FILES = ['index.html', 'assets/index.js', 'assets/index.css'];

// A built site of the given files, then the entrypoint, with a stand-in for
// serve that prints its arguments and the files it would serve.
const start = (files: Record<string, string>, extraEnv: Record<string, string> = {}) => {
    const script = [
        'set -eu',
        "cat > /entrypoint.sh <<'ENTRYPOINT'",
        read('docker-entrypoint.sh').replace(/\n$/, ''),
        'ENTRYPOINT',
        'mkdir -p /app/build/assets /stub',
        ...Object.entries(files).map(([path, text]) => `printf '%s\\n' '${text}' > '/app/build/${path}'`),
        "cat > /stub/serve <<'SERVE'",
        '#!/bin/sh',
        'echo "serve $*"',
        `cd /app/build && cat ${BUILT_FILES.join(' ')}`,
        'SERVE',
        'chmod +x /stub/serve',
        'cd /app',
        'PATH="/stub:$PATH" exec sh /entrypoint.sh',
    ].join('\n');
    const env = Object.entries({ ...ENV, ...extraEnv }).flatMap(([name, value]) => ['-e', `${name}=${value}`]);
    return docker(['run', '--rm', '-i', ...env, runtimeBase(), 'sh', '-s'], script);
};

describe.skipIf(!dockerRunning && process.env.CI !== 'true')('docker-entrypoint.sh in the runtime image', () => {
    beforeAll(() => {
        if (docker(['image', 'inspect', runtimeBase()]).status === 0) return;
        const pull = docker(['pull', runtimeBase()]);
        expect(pull.status, pull.stderr).toBe(0);
    }, 300_000);

    it('runs in a base pinned by digest', () => {
        expect(runtimeBase()).toMatch(/^node:[0-9.]+-alpine[0-9.]+@sha256:[0-9a-f]{64}$/);
    });

    it('fills in every placeholder, then starts serve', () => {
        // Guards against a pattern that matches nothing.
        expect(placeholderNames()).toContain('VITE_API_URL');
        // As Vite builds them: each value a string literal in the JavaScript. The
        // entrypoint escapes / as \/, which a string literal reads as /.
        const literals = placeholderNames().map((name) => `"__${name}__"`).join(',');
        const result = start({ 'index.html': 'html', 'assets/index.js': `[${literals}]`, 'assets/index.css': 'css' });

        expect(result.status, result.stderr).toBe(0);
        expect(result.stdout).toContain('serve -s build -l 3000');
        const served = result.stdout.split('\n').find((line) => line.startsWith('['));
        expect(JSON.parse(served ?? 'null')).toEqual(placeholderNames().map((name) => ENV[name] ?? ''));
    }, 60_000);

    it('passes the configured captcha switch through to the served JavaScript', () => {
        const result = start({
            'index.html': 'html',
            'assets/index.js': '["__VITE_FRIENDLY_CAPTCHA_ENABLED__"]',
            'assets/index.css': 'css',
        }, { VITE_FRIENDLY_CAPTCHA_ENABLED: 'false' });

        expect(result.status, result.stderr).toBe(0);
        expect(result.stdout).toContain('["false"]');
    }, 60_000);

    it.each(BUILT_FILES)('stops when a placeholder is left in %s', (leftIn) => {
        const files = Object.fromEntries(BUILT_FILES.map((path) => [path, '__VITE_API_URL__']));
        files[leftIn] = '__VITE_API_URL__ __VITE_NOT_IN_THE_LOOP__';
        const result = start(files);

        expect(result.status).toBe(1);
        expect(result.stderr).toContain('ERROR: Unresolved VITE placeholders found in built assets');
        expect(result.stderr).toContain(`/app/build/${leftIn}`);
        expect(result.stdout).not.toContain('serve ');
    }, 60_000);
});
