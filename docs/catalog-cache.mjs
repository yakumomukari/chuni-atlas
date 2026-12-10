// Only cache the public catalog; scores and history never pass through this module.
const MAX_AGE = 10 * 60 * 1000;
const STAMP = 'X-Atlas-Cached-At';
const CACHE = 'chuni-atlas-public-catalog-v1';

async function parseCatalog(response) {
  if (!response.ok) throw new Error('曲库加载失败');
  const data = await response.json();
  if (!Array.isArray(data?.charts) || !data.charts.length) throw new Error('曲库格式异常');
  return data;
}

export async function loadCatalog({
  url = new URL('./catalog.json', import.meta.url).href,
  cacheStorage = globalThis.caches,
  request = globalThis.fetch,
  now = Date.now
} = {}) {
  let cache, saved;
  try {
    cache = await cacheStorage?.open(CACHE);
    saved = await cache?.match(url);
  } catch {
    // Private browsing and storage limits must not prevent normal loading.
  }
  const stamp = Number(saved?.headers.get(STAMP));
  const age = now() - stamp;
  if (saved && stamp > 0 && age >= 0 && age < MAX_AGE) {
    try { return {catalog: await parseCatalog(saved.clone()), offline: false}; }
    catch { saved = undefined; }
  }

  try {
    const response = await request(url, {cache: cache ? 'no-cache' : 'default', signal: globalThis.AbortSignal?.timeout?.(12000)});
    const copy = cache && response.ok ? response.clone() : null;
    const catalog = await parseCatalog(response);
    if (copy) {
      void cache.put(url, new Response(copy.body, {
        headers: {'Content-Type': 'application/json', [STAMP]: String(now())},
      })).catch(() => {});
    }
    return {catalog, offline: false};
  } catch (error) {
    if (saved) {
      try { return {catalog: await parseCatalog(saved), offline: true}; }
      catch { /* keep the original loading error */ }
    }
    throw error;
  }
}
