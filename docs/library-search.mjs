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

// A small, deliberately limited set of Japanese/Traditional forms used in titles.
const hanVariants={
 黒:"黑",書:"书",桜:"樱",戦:"战",慄:"栗",終:"终",聲:"声",駆:"驱",楽:"乐",樂:"乐",辭:"辞",巻:"卷",絵:"绘",剣:"剑",
 龍:"龙",竜:"龙",夢:"梦",愛:"爱",戀:"恋",風:"风",雲:"云",脳:"脑",機:"机",響:"响",闘:"斗",弾:"弹",氷:"冰",鉄:"铁",
 圖:"图",聖:"圣",誕:"诞",譜:"谱",録:"录",実:"实",広:"广",覚:"觉",來:"来",淵:"渊",墜:"坠",鳴:"鸣",滅:"灭",無:"无",
 帰:"归",歸:"归",旧:"旧",郷:"乡",聴:"听",獣:"兽",竪:"竖",伝:"传",傳:"传",図:"图",転:"转",轉:"转",気:"气",發:"发",
 発:"发",間:"间",残:"残",殘:"残",國:"国",爛:"烂",華:"华",獄:"狱",繼:"继",語:"语",簡:"简",塗:"涂"
};
const simplifyHan=value=>value.replace(/\p{Script=Han}/gu,ch=>hanVariants[ch]??ch);
function derivedTitleTerms(title){
 const han=title.match(/\p{Script=Han}/gu)??[];
 const terms=[simplifyHan(title)];
 if(han.length>=2){const joined=han.join('');terms.push(joined,simplifyHan(joined));}
 // Allow runs of Latin title tokens to be typed without decorative punctuation.
 const latin=title.replace(/[\p{P}\p{S}]/gu,'');
 if(/^[a-z\d]+$/u.test(latin)&&/[a-z]{3,}/u.test(latin))terms.push(latin);
 return terms.filter(value=>value&&value!==title);
}
export function buildLibrarySearch(charts,data={}){
  const index=new Map(), generated=new Map();
  for(const chart of charts){
    const row=data?.[String(chart.songId)];
    const aliases=uniqueAliases([...strings(row?.aliases),...strings(row?.charts?.[chart.difficulty])]);
    const title=normalizeSearch(chart.title);
    if(!generated.has(title))generated.set(title,derivedTitleTerms(title));
    const fields=[title,normalizeSearch(chart.artist),normalizeSearch(chart.songId),...generated.get(title),...strings(row?.searchTerms).map(normalizeSearch)];
    index.set(chart,{fields:[...new Set(fields)],aliases});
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
    const response=await request(new URL('./data/aliases.json?v=2',import.meta.url),{signal:globalThis.AbortSignal?.timeout?.(5000)});
    if(!response.ok)return {};
    const value=await response.json();
    return value && typeof value==='object' && !Array.isArray(value) ? value : {};
  }catch{return {};}
}
