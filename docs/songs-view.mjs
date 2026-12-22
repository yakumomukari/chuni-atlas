import {normalizeSearch,matchLibrarySearch,buildLibrarySearch} from './library-search.mjs?v=2';
import {showJacket} from './jacket-assets.mjs';
import {rankFor} from './best-card.mjs?v=fc-badge';

const el=(tag,cls,value)=>{
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(value!==undefined)node.textContent=value;
 return node;
};
const ordered=(a,b)=>a.difficultyIndex-b.difficultyIndex||Number(a.songId)-Number(b.songId);
const unique=values=>[...new Set(values)];
const signatures=c=>[c.title,c.artist].map(normalizeSearch).join('\u0000');
const coverName=c=>String(c.jacket??'').split('/').at(-1);
const isWE=c=>c.difficulty==='WORLDS_END'||c.difficultyIndex===5;
const difficulty=c=>isWE(c)?"WORLD’S END":c.difficulty;
const level=c=>isWE(c)?(c.stars?'☆'+c.stars:c.level||'—'):Number.isFinite(c.constant)?c.constant.toFixed(1):c.level||'—';

export function groupSongs(charts){
 const byID=new Map(), canonical=new Map();
 for(const c of charts){
  const key=String(c.songId);
  if(!byID.has(key))byID.set(key,[]);
  byID.get(key).push(c);
 }
 for(const group of byID.values()){
  const regular=group.filter(c=>!isWE(c)), c=regular[0];
  if(!c?.title||!c?.artist)continue;
  const sig=signatures(c);
  if(!canonical.has(sig))canonical.set(sig,[]);
  canonical.get(sig).push({group,c});
 }
 for(const [id,group] of byID){
  if(!group.every(isWE))continue;
  const c=group[0];
  if(!c?.title||!c?.artist)continue;
  const candidates=canonical.get(signatures(c))??[];
  const exact=candidates.filter(x=>coverName(c)&&group.every(y=>coverName(x.c)===coverName(y)&&signatures(y)===signatures(c)));
  // Official ID 8292 is the separate WE entry for SEGA's ジングルベル.
  const known=id==='8292'&&candidates.find(x=>String(x.c.songId)==='159');
  const target=exact.length===1?exact[0]:known;
  if(target){target.group.push(...group);byID.delete(id);}
 }
 return [...byID].map(([id,group])=>{
  const sorted=[...group].sort(ordered), representative=sorted[0];
  return {id,champion:representative,charts:sorted};
 });
}

const indexSongAliases=data=>new Map(Object.entries(data??{}).map(([id,row])=>[id,
 (Array.isArray(row?.aliases)?row.aliases:[]).filter(x=>typeof x==='string').map(normalizeSearch).filter(Boolean)]));
export function songMatch(song,index,aliases,query){
 const terms=aliases instanceof Map?aliases:indexSongAliases(aliases);
 if(!query)return {highlight:new Set()};
 const matches=song.charts.filter(chart=>matchLibrarySearch(index.get(chart),query));
 if(!matches.length)return null;
 const hasSongHit=matches.some(chart=>{
  const fields=index.get(chart)?.fields??[];
  const songAliases=terms.get(String(chart.songId))??[];
  return fields.some(value=>value.includes(query))||
   songAliases.some(value=>value.includes(query));
 });
 return {highlight:new Set(hasSongHit?[]:matches)};
}

function jacket(chart,cls){
 const node=el('span',cls+' b50-cover',chart.title?.slice(0,1)||'♪');
 if(chart.jacket){
  const image=el('img');image.alt='';image.decoding='async';image.loading='lazy';
  node.replaceChildren(image);
  showJacket(image,chart,undefined,()=>node.replaceChildren('♪'));
 }
 return node;
}
function labelFor(chart,highlight){
 const tag=el('span','song-level',level(chart));
 tag.dataset.diff=chart.difficultyIndex;
 if(highlight){tag.dataset.match='true';tag.setAttribute('aria-label',difficulty(chart)+' '+level(chart)+' · 匹配别名');}
 else tag.setAttribute('aria-label',difficulty(chart)+' '+level(chart));
 tag.title=difficulty(chart)+(isWE(chart)&&chart.we?' '+chart.we:'');
 return tag;
}
function selectField(id,label,options){
 const wrap=el('label','song-select');
 const select=el('select');select.id=id;
 wrap.append(el('span','',label),select);
 for(const [value,caption] of options)select.add(new Option(caption,value));
 return {wrap,select};
}
const folds=(label,content)=>{
 const details=el('details','atlas-fold song-fold');
 details.append(el('summary','',label),content);
 return details;
};
const compareText=(a,b)=>String(a??'').localeCompare(String(b??''),'ja',{numeric:true});
const numericID=(a,b)=>Number(a.id)-Number(b.id)||compareText(a.id,b.id);

export function mountSongs(root,{
 charts,aliases={},searchIndex=buildLibrarySearch(charts,aliases),getScore,getData,openChart,dialog,versions=[],renderHistory
}){
 const groups=groupSongs(charts);
 let songTerms=indexSongAliases(aliases);
 const params=new URLSearchParams(location.search);
 const options=el('div','songs-options'), filters=el('div','songs-filters filters');
 const searchWrap=el('label','search song-search'),search=el('input');
 search.type='search';search.id='song-search';search.placeholder='搜索曲名、别名、作曲者或歌曲 ID';
 search.setAttribute('aria-label',search.placeholder);search.value=params.get('q')??'';
 searchWrap.append(search);
 const vs=unique(groups.map(x=>x.champion.version).filter(Boolean)).sort((a,b)=>versions.indexOf(b)-versions.indexOf(a)||compareText(a,b));
 const gs=unique(groups.map(x=>x.champion.genre).filter(Boolean)).sort(compareText);
 const version=selectField('song-version','初出版本',[['','全部版本'],...vs.map(x=>[x,x])]);
 const genre=selectField('song-genre','曲目分类',[['','全部分类'],...gs.map(x=>[x,x])]);
 const sort=selectField('song-sort','排序',[['id','歌曲 ID ↑'],['id-desc','歌曲 ID ↓'],['title','曲名 A–Z'],['version','初出版本 ↓']]);
 for(const [name,control,fallback] of [['version',version,''],['genre',genre,''],['sort',sort,'id']]){
  const val=params.get(name);control.select.value=[...control.select.options].some(x=>x.value===val)?val:fallback;
 }
 options.append(version.wrap,genre.wrap,sort.wrap);filters.append(searchWrap,options);
 const count=el('p','songs-count');count.setAttribute('role','status');
 const results=el('div','songs-results');
 const next=el('button','detail-text-button songs-next','显示更多');next.type='button';
 root.replaceChildren(filters,count,results,next);
 let limit=48;
 const syncURL=()=>{
  const p=new URLSearchParams();
  for(const [key,value] of [['q',search.value],['version',version.select.value],['genre',genre.select.value],['sort',sort.select.value==='id'?'':sort.select.value]])if(value)p.set(key,value);
  history.replaceState(null,'',location.pathname+(p.size?'?'+p:'')+location.hash);
 };
 function render(){
  const q=normalizeSearch(search.value), v=version.select.value,g=genre.select.value;
  const found=[];
  for(const song of groups){
   const c=song.champion;
   if((v&&v!==c.version)||(g&&g!==c.genre))continue;
   const match=songMatch(song,searchIndex,songTerms,q);
   if(match)found.push({song,...match});
  }
  const by=sort.select.value;
  found.sort(({song:a},{song:b})=>by==='title'?compareText(a.champion.title,b.champion.title)||numericID(a,b):by==='version'?versions.indexOf(b.champion.version)-versions.indexOf(a.champion.version)||numericID(b,a):by==='id-desc'?numericID(b,a):numericID(a,b));
  count.textContent=found.length.toLocaleString()+' 首歌曲';
  results.replaceChildren();
  if(!found.length)results.append(el('p','empty','无匹配歌曲'));
  for(const {song,highlight} of found.slice(0,limit)){
   const c=song.champion, card=el('button','song-card'), info=el('span','song-card-info'), tags=el('span','song-levels');
   card.type='button';card.dataset.songId=song.id;
   for(const chart of song.charts)tags.append(labelFor(chart,highlight.has(chart)));
   info.append(el('strong','song-title',c.title));
   if(c.artist)info.append(el('span','song-artist',c.artist));
   info.append(tags);
   card.append(jacket(c,'song-cover'),info);
   card.onclick=()=>openSong(song);
   results.append(card);
  }
  next.hidden=found.length<=limit;
  syncURL();
 }
 const change=()=>{limit=48;render();};
 search.addEventListener('input',change);
 for(const {select} of [version,genre,sort])select.addEventListener('change',change);
 next.onclick=()=>{limit+=48;render();};
 const content=dialog.querySelector('#detail-content');
 let currentSong=null;
 function refreshOpenSong(){
  const body=content.querySelector('.song-detail');
  if(dialog.open&&currentSong&&body)openSong(currentSong,{scrollTop:content.scrollTop,expanded:[...body.querySelectorAll('details')].map(x=>x.open)});
 }
 function openSong(song,{scrollTop=0,focusChart=null,expanded=[]}={}){
  currentSong=song;
  const c=song.champion, head=el('div','song-detail-head'), heading=el('div','song-detail-heading');
  const title=el('h2','',c.title);title.id='atlas-detail-title';
  heading.append(title);
  if(c.artist)heading.append(el('p','song-artist',c.artist));
  const meta=[['歌曲 ID',song.id],['曲目分类',c.genre],['初出版本',c.version]];
  const dl=el('dl','song-meta');
  for(const [key,value] of meta)if(value)dl.append(el('dt','',key),el('dd','',value));
  head.append(jacket(c,'song-detail-cover'),heading);
  const body=el('div','song-detail'), rows=el('div','song-difficulties');
  const hasData=Boolean(getData()?.scores?.length);
  function drill(chart){
   const saved=content.scrollTop, opened=[...body.querySelectorAll('details')].map(x=>x.open);
   openChart(chart,{onBack:()=>openSong(song,{scrollTop:saved,focusChart:chart,expanded:opened})});
  }
  let focusRow;
  for(const chart of song.charts){
   const row=el('button','song-difficulty-row'), name=el('span','song-difficulty-name',difficulty(chart));
   row.type='button';row.dataset.diff=chart.difficultyIndex;
   if(isWE(chart)&&chart.we)name.append(el('small','',chart.we));
   row.append(name,labelFor(chart,false));
   if(hasData){
    const best=getScore(chart), right=el('span','song-score');
    if(best){
     right.append(el('strong','',best.score.toLocaleString('en-US')));
     const rank=rankFor(best.score);
     if(rank){const badge=el('span','atlas-badge',rank);badge.dataset.achievement=rank;right.append(badge);}
     const mark=best.ajc?'AJC':best.aj?'AJ':best.fc_including_aj?'FC':'';
     if(mark){const badge=el('span','atlas-badge',mark);badge.dataset.achievement=mark==='AJC'?'AJ':mark;right.append(badge);}
    }else right.append(el('span','song-artist','—'));
    row.append(right);
   }
   row.onclick=()=>drill(chart);
   if(focusChart===chart)focusRow=row;
   rows.append(row);
  }
  const hist=el('div','song-fold-content'), historyFold=folds('我的游玩记录',hist);
  function drawHistory(){
   hist.replaceChildren();
   if(!renderHistory?.(hist,song.charts,{onChart:drill})&&!hist.childNodes.length)hist.append(el('p','song-artist','暂无这首歌曲的游玩记录'));
  }
  historyFold.addEventListener('toggle',()=>{if(historyFold.open)drawHistory();});
  const aliasContent=el('dl','song-meta song-fold-content'), aliasFold=folds('歌曲别名',aliasContent);
  const ids=unique(song.charts.map(chart=>String(chart.songId)));
  const songAliases=unique(ids.flatMap(id=>Array.isArray(aliases?.[id]?.aliases)?aliases[id].aliases:[]));
  if(songAliases.length)aliasContent.append(el('dt','','歌曲级'),el('dd','',songAliases.join('、')));
  for(const chart of song.charts){
   const own=aliases?.[String(chart.songId)]?.charts?.[chart.difficulty];
   if(Array.isArray(own)&&own.length)aliasContent.append(el('dt','',difficulty(chart)+(isWE(chart)&&chart.we?' '+chart.we:'')),el('dd','',unique(own).join('、')));
  }
  if(!aliasContent.childNodes.length)aliasContent.append(el('dd','song-artist','暂无别名'));
  body.append(head,dl,rows,historyFold,aliasFold);
  historyFold.open=Boolean(expanded[0]);aliasFold.open=Boolean(expanded[1]);
  content.replaceChildren(body);
  if(!dialog.open)dialog.showModal();
  content.scrollTop=scrollTop;
  focusRow?.focus({preventScroll:true});
 }
 render();
 return {
  updateAliases(nextAliases,nextIndex){aliases=nextAliases??{};songTerms=indexSongAliases(aliases);searchIndex=nextIndex??buildLibrarySearch(charts,aliases);if(normalizeSearch(search.value))render();refreshOpenSong();},
  refreshScores:refreshOpenSong,
 };
}
