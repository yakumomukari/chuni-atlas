import assert from 'node:assert/strict';
import {loadCatalog} from '../docs/catalog-cache.mjs';

const url = 'https://example.test/chuni-atlas/catalog.json';
let saved, time = 1000000, hits = 0, failure = false, release = 'Mate PLUS';
const cacheStorage = {
  async open() {
    return {
      async match(key) { assert.equal(key, url); return saved?.clone(); },
      async put(key, value) { assert.equal(key, url); saved = value; }
    };
  }
};
const request = async (key, options) => {
  assert.equal(key, url);
  assert.equal(options.cache, 'no-cache');
  hits++;
  if (failure) throw new Error('offline');
  return Response.json({release, charts: [{constant: null}]});
};
const options = {url, cacheStorage, request, now: () => time};
assert.equal((await loadCatalog(options)).catalog.release, 'Mate PLUS');
assert.deepEqual(await loadCatalog(options), {catalog: {release, charts: [{constant: null}]}, offline: false});
assert.equal(hits, 1);
time += 600000;
failure = true;
assert.equal((await loadCatalog(options)).offline, true);
release = 'new';
failure = false;
assert.equal((await loadCatalog(options)).catalog.release, 'new');
assert.equal(hits, 3);
assert.equal((await loadCatalog(options)).catalog.release, 'new');
assert.equal(hits, 3);

assert.equal((await loadCatalog({
  ...options,
  cacheStorage: {async open() { throw new Error('denied'); }},
  request: async () => Response.json({charts: [{}]})
})).offline, false);
await assert.rejects(loadCatalog({
  ...options,
  cacheStorage: {async open() { return {async match() {}}; }},
  request: async () => new Response('error', {status: 503})
}), /曲库加载失败/);
