import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { DEFAULT_AVATAR } from '../docs/export-avatar.mjs';

test('default export avatar follows the app module directory', async () => {
  assert.equal(DEFAULT_AVATAR, new URL('../docs/uni-avatar.webp', import.meta.url).href);
  const data = await readFile(new URL(DEFAULT_AVATAR));
  assert.equal(data.toString('ascii', 8, 12), 'WEBP');
});

test('each avatar preview resolves under a GitHub Pages project path', async () => {
  for (const entry of ['index.html', 'rating.html', 'history.html']) {
    const html = await readFile(new URL('../docs/' + entry, import.meta.url), 'utf8');
    const [, src] = html.match(/<img id="export-avatar-preview" src="([^"]+)"/) ?? [];
    assert.ok(src, entry);
    const url = new URL(src, 'https://example.github.io/chuni-atlas/' + entry);
    assert.equal(url.pathname, '/chuni-atlas/uni-avatar.webp', entry);
  }
});
