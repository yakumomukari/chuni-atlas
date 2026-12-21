// Normalize once per field at load time, and once per query when rendering.
export const normalizeSearch = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/\s+/gu, '');

const strings = values => Array.isArray(values) ? values.filter(v => typeof v === 'string' && normalizeSearch(v)) : [];
function uniqueAliases(values){
  const terms=new Map();
  for(const label of values){
    const key=normalizeSearch(label);
    if(!terms.has(key))terms.set(key,label.trim());
  }
  return Array.from(terms,([key,label])=>({key,label}));
}

export function buildLibrarySearch(charts,data={}){
  const index=new Map();
  for(const chart of charts){
    const row=data?.[String(chart.songId)];
    const aliases=uniqueAliases([...strings(row?.aliases),...strings(row?.charts?.[chart.difficulty])]);
    index.set(chart,{fields:[chart.title,chart.artist,chart.songId].map(normalizeSearch),aliases});
  }
  return index;
}

export function matchLibrarySearch(entry,query){
  if(!query || entry?.fields.some(field=>field.includes(query)))return {alias:''};
  const alias=entry?.aliases.find(item=>item.key===query)??entry?.aliases.find(item=>item.key.includes(query));
  return alias ? {alias:alias.label} : null;
}

export async function loadAliases(request=globalThis.fetch){
  try{
    const response=await request(new URL('./data/aliases.json?v=1',import.meta.url),{signal:globalThis.AbortSignal?.timeout?.(5000)});
    if(!response.ok)return {};
    const value=await response.json();
    return value && typeof value==='object' && !Array.isArray(value) ? value : {};
  }catch{return {};}
}
