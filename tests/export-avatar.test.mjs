import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { DEFAULT_AVATAR } from '../docs/export-avatar.mjs';

test('default export avatar follows the app module directory', async () => {
  assert.equal(DEFAULT_AVATAR, new URL('../docs/uni-avatar.webp', import.meta.url).href);
  const data = await readFile(new URL(DEFAULT_AVATAR));
  assert.equal(data.toString('ascii', 8, 12), 'WEBP');
});

test('the avatar editor is on the account page and assets follow the project path', async () => {
  const html = await readFile(new URL('../docs/sync.html', import.meta.url), 'utf8');
  const [, src] = html.match(/<img id="export-avatar-preview" src="([^"]+)"/) ?? [];
  assert.ok(src);
  assert.equal(new URL(src, 'https://example.github.io/chuni-atlas/sync.html').pathname, '/chuni-atlas/uni-avatar.webp');
  assert.ok(html.includes("img-src 'self' data: blob:"));
  for (const entry of ['index.html', 'rating.html', 'history.html']) {
    const page = await readFile(new URL('../docs/' + entry, import.meta.url), 'utf8');
    assert.doesNotMatch(page, /id="choose-export-avatar"/, entry);
    assert.match(page, /href="sync.html" class="atlas-nav-login"/, entry);
  }
});
