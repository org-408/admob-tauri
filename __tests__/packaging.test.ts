// What ships to crates.io and npm comes from crates/admob-tauri, so the README and LICENSE are copied there.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('published packages', () => {
  it.each(['README.md', 'LICENSE'])('carry the root %s', (file) => {
    expect(read(`crates/admob-tauri/${file}`)).toBe(read(file));
  });

  it('use absolute links in the README (relative ones break on the registries)', () => {
    const relative = [...read('README.md').matchAll(/\]\((?!https?:|#)([^)]+)\)/g)].map((match) => match[1]);
    expect(relative).toEqual([]);
  });
});
