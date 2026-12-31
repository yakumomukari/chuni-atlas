import {parseCustomization} from './customization-data.mjs?v=5';
import {readPlaylogs,clearFromPlaylogs} from './playlog-data.mjs';

export const STORAGE_KEY = 'chuni-atlas.scores.v1';

const CLEAR_TYPES = ['failed','clear','hard','brave','absolute','absolutep','catastrophy'];

function clearStatus(value) {
  if (value === true || value === 1) return 'clear';
  if (value === false || value === 0) return 'failed';
  const name = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return CLEAR_TYPES.includes(name) ? name : undefined;
}

function strongerClear(first, second) {
  return CLEAR_TYPES.indexOf(first) >= CLEAR_TYPES.indexOf(second) ? first : second;
}

export function mergeScores(previous, incoming) {
  const map = new Map(previous.map(s => [keyFor(s), {...s}]));
  for (const s of incoming) {
    const key = keyFor(s), old = map.get(key);
    const clear = strongerClear(old?.clear, s.clear);
    map.set(key, old ? {...(s.score>old.score?s:old), score: Math.max(old.score, s.score),
      aj: old.aj || s.aj, ...(old.ajc || s.ajc ? {ajc:true} : {}),
      ...(clear ? {clear} : {}), fc_including_aj: old.fc_including_aj || s.fc_including_aj || old.aj || s.aj,
      play_count: Math.max(old.play_count || 0, s.play_count || 0),play_count_known:old.play_count_known!==false||s.play_count_known!==false} : {...s});
  }
  return [...map.values()].sort((a,b) => a.music_id-b.music_id || a.difficulty_index-b.difficulty_index);
}

function flag(value, label) {
  if (value === undefined || value === null) return false;
  if (value === true || value === 1) return true;
  if (value === false || value === 0) return false;
  throw Error(`${label} 必须是布尔值或 0/1`);
}

const SOURCE_NAMES={'munet':'MU NET / Rin','rin':'Rin 游玩记录','diving-fish':'水鱼','lxns':'落雪','standard':'本站备份','mixed':'混合来源'};
export function sourceName(source){return SOURCE_NAMES[source]||'JSON';}
function keyFor(s){return s.unmatched?`pending:${s.import_source}:${s.music_id}:${s.difficulty_index}:${s.title||''}`:`${s.music_id}:${s.difficulty_index}`;}
function integer(value){return typeof value==='string'&&/^\d+$/.test(value)?Number(value):value;}
function combo(value,index){
 if(value===undefined||value===null||value==='')return {fc:false,aj:false};
 if(typeof value!=='string')throw Error(`第 ${index+1} 条 FC 状态无效。`);
 const flag=value.toLowerCase();
 if(!['fullcombo','alljustice','alljusticecritical','fc','aj','ajc'].includes(flag))throw Error(`第 ${index+1} 条不是支持的中二 FC 状态。`);
 return {fc:true,aj:['alljustice','alljusticecritical','aj','ajc'].includes(flag),ajc:flag==='alljusticecritical'||flag==='ajc'};
}
function readPlayerProfile(root, container) {
 const userData=container==='munet'||container==='rin' ? root.userData : undefined;
 const level=integer(userData?.level??root.player_profile?.level);
 const rawRating=integer(userData?.playerRating);
 const rating=Number.isSafeInteger(rawRating)?rawRating/100:root.player_profile?.rating;
 const title=[userData?.trophyName,root.player_profile?.title].find(value=>
  typeof value==='string'&&value.trim()&&!/^\d+$/.test(value.trim()));
 const profile={};
 if(Number.isSafeInteger(level)&&level>0)profile.level=level;
 if(Number.isFinite(rating)&&rating>=0)profile.rating=rating;
 if(title)profile.title=title.trim().slice(0,100);
 return profile;
}
export function parseScores(data,{charts=[]}={}) {
 if(!data||typeof data!=='object')throw Error('文件内容不是成绩 JSON。');
 if(data.success===false||data.status==='error')throw Error('这是接口错误响应，不含可导入成绩。');
 const root=!Array.isArray(data)&&data.data&&typeof data.data==='object'&&!Array.isArray(data.data)?data.data:data;
 let rows,container='',coverage='unspecified';
 if(Array.isArray(root.userMusicDetailList)&&(root.userMusicDetailList.length||!Array.isArray(root.userPlaylogList))){rows=root.userMusicDetailList;container='munet';coverage='full';}
 else if(Array.isArray(root.userPlaylogList)){rows=root.userPlaylogList;container='rin';coverage='partial';}
 else if(Array.isArray(root.records?.best)){rows=root.records.best;container='diving-fish';coverage=root.filters?'partial':'full';}
 else if(root.records&&(Array.isArray(root.records.b30)||Array.isArray(root.records.n20))){rows=[...(root.records.b30||[]),...(root.records.n20||[])];container='diving-fish';coverage='partial';}
 else if(Array.isArray(root.bests)||Array.isArray(root.new_bests)||Array.isArray(root.selections)){rows=[...(root.bests||[]),...(root.selections||[]),...(root.new_bests||[])];container='lxns';coverage='partial';}
 else if(Array.isArray(root.scores)){rows=root.scores;}
 else if(Array.isArray(root.best)){rows=root.best;container='diving-fish';}
 else if(Array.isArray(data.data)){rows=data.data;}
 else if(Array.isArray(root)){rows=root;}
 if(!Array.isArray(rows))throw Error('请选择 MU NET、Rin、水鱼、落雪的成绩 JSON 或本站备份。');
 if(!rows.length)throw Error('文件中没有成绩，当前数据不会被修改。');
 if(rows.length>50000)throw Error('成绩条目过多，无法导入。');
 const chartMap=new Map(charts.map(c=>[`${Number(c.songId)}:${c.difficultyIndex}`,c]));
 const sources=new Set();
 const playlogs=Array.isArray(root.userPlaylogList)?readPlaylogs(root.userPlaylogList):readPlaylogs(root.playlogs,true);
 const playsByChart=new Map();
 for(const play of playlogs){
  const key=keyFor(play);
  if(!playsByChart.has(key))playsByChart.set(key,[]);
  playsByChart.get(key).push(play);
 }
 const scores=rows.map((r,index)=>{
  if(!r||typeof r!=='object')throw Error(`第 ${index+1} 条不是有效成绩。`);
  if('achievements' in r||r.type==='dx'||r.type==='sd')throw Error('检测到舞萌成绩，请选择中二节奏数据。');
  const normalized='difficulty_index' in r&&'music_id' in r;
  const aqua=container==='munet'||container==='rin';
  const source=aqua?container:normalized?(SOURCE_NAMES[r.import_source]?r.import_source:'standard'):container||('mid' in r||'fc' in r?'diving-fish':'lxns');
  sources.add(source);
  const music_id=integer(aqua?r.musicId:normalized?r.music_id:r.mid??r.music_id??r.song_id??r.id);
  const difficulty_index=integer(aqua?r.level:normalized?r.difficulty_index:r.level_index);
  const score=integer(container==='rin'?r.score:aqua?r.scoreMax:r.score),play_count=integer((aqua?r.playCount:r.play_count)??0);
  if(!Number.isSafeInteger(music_id)||music_id<0||!Number.isInteger(difficulty_index)||difficulty_index<0||difficulty_index>5||!Number.isInteger(score)||score<0||score>1010000||!Number.isSafeInteger(play_count)||play_count<0){
   if(music_id===undefined&&r.cid!==undefined)throw Error(`第 ${index+1} 条仅有谱面 cid，缺少歌曲 ID，不能安全匹配。`);
   throw Error(`第 ${index+1} 条的歌曲 ID、难度、分数或游玩次数无效。当前数据不会被修改。`);
  }
  let aj,fc,ajc;
  const explicitClear=clearStatus(r.clear??(aqua?r.isClear:undefined));
  const clear=explicitClear??(container==='munet'?clearFromPlaylogs({
   score,play_count,play_count_known:r.playCount!==undefined,
  },playsByChart.get(`${music_id}:${difficulty_index}`)):undefined);
  if(aqua){aj=flag(r.isAllJustice,`第 ${index+1} 条 AJ`);ajc=flag(r.isAllJusticeCritical,`第 ${index+1} 条 AJC`);fc=flag(r.isFullCombo,`第 ${index+1} 条 FC`);}
  else if(normalized){aj=flag(r.aj,`第 ${index+1} 条 AJ`);ajc=flag(r.ajc,`第 ${index+1} 条 AJC`);fc=flag(r.fc_including_aj,`第 ${index+1} 条 FC`);}
  else {const result=combo(r.full_combo??r.fc,index);aj=result.aj;fc=result.fc;ajc=result.ajc;}
  const title=typeof (r.song_name??r.title)==='string'?(r.song_name??r.title).slice(0,300):undefined;
  const chart=chartMap.get(`${music_id}:${difficulty_index}`);
  const normalize=t=>t.normalize('NFKC').replace(/\s/g,'').toLowerCase();
  const mismatch=!normalized&&!aqua&&title&&chart&&normalize(title)!==normalize(chart.title);
  const unmatched=Boolean(normalized&&r.unmatched===true||mismatch);
  return {music_id,difficulty_index,score,aj:aj||Boolean(ajc),fc_including_aj:fc||aj||Boolean(ajc),play_count,
   ...(ajc?{ajc:true}:{}),...(clear?{clear}:{}),
   play_count_known:container==='rin'?false:normalized?r.play_count_known!==false&&(r.play_count!==undefined):aqua?r.playCount!==undefined:r.play_count!==undefined,
   import_source:source,...(title?{title}:{}),...(unmatched?{unmatched:true}:{})};
 });
 const topSource=container||(!Array.isArray(root)&&SOURCE_NAMES[root.import_source]?root.import_source:sources.size===1?[...sources][0]:'mixed');
 const player=[root.player,root.userData?.userName,root.nickname,root.player?.name,root.username,data.player?.name].find(v=>typeof v==='string'&&v.trim());
 const profile=readPlayerProfile(root,container);
 const customization=parseCustomization(root);
 return {format:'chuni-atlas-scores',formatVersion:1,player:player?player.slice(0,80):'本地玩家',player_known:root.player_known===false?false:!!player,
  ...(Object.keys(profile).length?{player_profile:profile}:{}),
  ...(customization?{player_customization:customization}:{}),
  snapshot:typeof root.snapshot==='string'?root.snapshot.slice(0,80):null,
  import_source:topSource,coverage:coverage==='partial'?'partial':['partial','full'].includes(root.coverage)?root.coverage:coverage,
  scores:mergeScores([],scores),...(playlogs.length?{playlogs}:{})};
}

export function changesBetween(previous, next) {
  const old = new Map(previous.map(s=>[keyFor(s),s]));
  const counts = {added:0,improved:0,newFC:0,newAJ:0,removed:0};
  for (const s of next) {
    const p=old.get(keyFor(s));
    if (!p) counts.added++;
    if (p && s.score>p.score) counts.improved++;
    if (s.fc_including_aj && !p?.fc_including_aj) counts.newFC++;
    if (s.aj && !p?.aj) counts.newAJ++;
  }
  const keys = new Set(next.map(s=>keyFor(s)));
  counts.removed=previous.filter(s=>!keys.has(keyFor(s))).length;
  return counts;
}
