const imageProviders = ['new.chunithm-net.com','chunithm.sega.jp'];
function officialUrl(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' && imageProviders.includes(u.hostname)) return u.href;
  } catch {}
  return null;
}

export function jacketSources(chart, {canvas=false}={}) {
  const id=String(chart?.songId??'');
  if (!/^\d+$/.test(id)) return [];
  const official=officialUrl(chart.jacket);
  const mirrors=['https://assets2.lxns.net/chunithm/jacket/','https://chunithm.beerpsi.cc/assets/jackets/'].map(base=>base+id+'.png');
  const local=chart.version==='Mate PLUS'
    ? new URL('./jackets/'+id+'.webp',import.meta.url).href
    : null;
  // The official CDN permits <img> display but may not permit canvas pixels.
  return [local,...mirrors,canvas?null:official].filter(Boolean);
}

export function showJacket(image,chart,onLoaded,onMissing) {
  const candidates=jacketSources(chart);
  image.referrerPolicy='no-referrer';
  image.onload=()=>{image.onload=image.onerror=null;onLoaded?.();};
  function next() {
    if (candidates.length) image.src=candidates.shift();
    else { image.onload=image.onerror=null; onMissing?.(); }
  }
  image.onerror=next;
  next();
}
