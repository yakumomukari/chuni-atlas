import {mountBoard} from './b50-board.mjs?v=3';
import {loadCatalog} from './catalog-cache.mjs';
import {showJacket} from './jacket-assets.mjs';
import {mergePlaylogs} from './playlog-data.mjs';
import {renderPlayHistory} from './play-history.mjs?v=assets-2';
import {parseScoreFile} from './csv-import.mjs?v=play-history';
import {summarizeProgress} from './progress.mjs';
import {buildBestLists,VERSIONS,makePushProjection} from './best-lists.mjs?v=detail-1';
import {downloadBestImage,downloadLibraryImage} from './best-image.mjs?v=assets-2';
import {presentBestCard,presentChartCard,rankFor} from './best-card.mjs?v=fc-badge';
import {DEFAULT_AVATAR,readAvatar,resizeAvatar,saveAvatar} from './export-avatar.mjs?v=assets-2';
import {recordRating,sortByRecord} from './library-sort.mjs?v=half-up-1';
import {calculateRating,judgmentTolerance} from './rating.mjs?v=detail-1';
import {STORAGE_KEY,parseScores,mergeScores,changesBetween,sourceName} from './score-data.mjs?v=play-history';
'use strict';
const $ = id => document.getElementById(id);
const DIFFICULTIES = [['','全部'],['BASIC','BASIC'],['ADVANCED','ADVANCED'],['EXPERT','EXPERT'],['MASTER','MASTER'],['ULTIMA','ULTIMA'],['WORLDS_END',"WORLD’S END"]];
const params = new URLSearchParams(location.search);
let state = {difficulty:params.get('difficulty')??'MASTER',level:params.get('level')??'14+',constant:params.get('constant')??'',version:params.get('version')??'',q:params.get('q')??'',sort:'level-desc',achievement:params.get('achievement')??'',page:1};
let all = [], filtered = [], view='grid', scoreMap=new Map();
let currentData=null, initialData=null, pendingImport=null;
const PAGE_SIZE = 50;
const page=document.body.dataset.page||'library';
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function numericLevel(level){return level?Number(level.replace('+','.5')):-1;}
function point(c){return c.constant??numericLevel(c.level);}
function updateURL(){const p=new URLSearchParams();for(const k of ['difficulty','level','constant','version','q','achievement'])if(state[k]||k==='difficulty'||k==='level')p.set(k,state[k]);history.replaceState(null,'',location.pathname+(p.size?'?'+p:''));}
function initFilters(){
  DIFFICULTIES.forEach(([value,label])=>{const b=el('button','',label);b.type='button';b.dataset.value=value;b.onclick=()=>{state.difficulty=value;state.page=1;render();};$('difficulty').append(b);});
  ['','12','12+','13','13+','14','14+','15','15+','16'].forEach(value=>{const b=el('button','',value||'全部');b.dataset.value=value;b.onclick=()=>{state.level=value;state.constant='';state.page=1;render();};$('level-pills').append(b);});
  [...new Set(all.map(c=>c.level).filter(Boolean))].sort((a,b)=>numericLevel(a)-numericLevel(b)).forEach(value=>{$('level').add(new Option(value,value));});
  const chronology=VERSIONS;const versions=[...new Set(all.map(c=>c.version).filter(Boolean))].sort((a,b)=>chronology.indexOf(b)-chronology.indexOf(a));versions.forEach(value=>$('version').add(new Option(value,value)));
  if(!DIFFICULTIES.some(([v])=>v===state.difficulty))state.difficulty='';
  if(![...$('level').options].some(o=>o.value===state.level))state.level='';
  if(!versions.includes(state.version))state.version='';
  $('search').value=state.q;
  $('search').oninput=()=>{state.q=$('search').value;state.page=1;render();};
  $('version').onchange=()=>{state.version=$('version').value;state.page=1;render();};
  $('level').onchange=()=>{state.level=$('level').value;state.constant='';state.page=1;render();};
  [...new Set(all.map(c=>c.constant).filter(v=>v!==null&&v!==undefined))].sort((a,b)=>a-b).forEach(v=>$('constant-filter').add(new Option(v.toFixed(1),v.toFixed(1))));
  if(![...$('constant-filter').options].some(o=>o.value===state.constant))state.constant='';
  if(state.constant)state.level='';
  $('constant-filter').onchange=()=>{state.constant=$('constant-filter').value;if(state.constant)state.level='';state.page=1;render();};
  $('achievement').value=state.achievement;
  $('achievement').onchange=()=>{state.achievement=$('achievement').value;state.page=1;render();};
  $('sort').onchange=()=>{state.sort=$('sort').value;state.page=1;render();};
  $('reset').onclick=()=>{state={difficulty:'',level:'',constant:'',version:'',q:'',sort:'level-desc',achievement:'',page:1};$('search').value='';$('sort').value=state.sort;$('achievement').value='';render();};
  for(const v of ['grid','list'])$(v+'-view').onclick=()=>{view=v;$('results').classList.toggle('list',v==='list');for(const other of ['grid','list']){$(other+'-view').classList.toggle('selected',other===v);$(other+'-view').setAttribute('aria-pressed',String(other===v));}render();};
}
function render(){
  if(page==='rating'){renderBestLists();return;}
  if(page==='history'){renderPlayHistory(currentData.playlogs??[],all,details);return;}
  const q=state.q.trim().toLocaleLowerCase();
  const scope=all.filter(c=>(!state.difficulty||c.difficulty===state.difficulty)&&(!state.level||c.level===state.level)&&(!state.constant||(state.constant==='unknown'?c.constant===null:c.constant!==null&&Math.round(c.constant*10)===Math.round(Number(state.constant)*10)))&&(!state.version||c.version===state.version)&&(!q||[c.title,c.artist,c.songId].some(v=>String(v??'').toLocaleLowerCase().includes(q))));
  renderCompletion(scope);
  filtered=scope.filter(matchesAchievement);
  if (/^(score|rating)-/.test(state.sort)) {
    filtered = sortByRecord(filtered,getScore,state.sort);
  } else {
    filtered.sort((a,b)=>state.sort==='title'?a.title.localeCompare(b.title):state.sort==='id'?Number(a.songId)-Number(b.songId)||a.difficultyIndex-b.difficultyIndex:state.sort==='level-asc'?point(a)-point(b)||Number(a.songId)-Number(b.songId):point(b)-point(a)||Number(a.songId)-Number(b.songId));
  }
  const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));state.page=Math.min(state.page,pages);
  $('count').textContent=filtered.length.toLocaleString();
  $('version').value=state.version;$('level').value=state.level;$('constant-filter').value=state.constant;
  for(const id of ['difficulty','level-pills'])for(const b of $(id).children){const active=b.dataset.value===state[id==='difficulty'?'difficulty':'level'];b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));}
  const start=(state.page-1)*PAGE_SIZE,end=Math.min(start+PAGE_SIZE,filtered.length);$('range').textContent=filtered.length?`${start+1}—${end} / ${filtered.length}`:'0 / 0';
  $('results').replaceChildren();
  if(!filtered.length)$('results').append(el('div','empty','无匹配谱面'));
  const pageCharts=filtered.slice(start,end);
  for(const chart of pageCharts) {
    $('results').append(chartCard(chart,presentLibraryCard(chart)));
  }
  const pageNumber=state.page;
  bindImageDownload('library',pageCharts.length>0,`曲库-第${pageNumber}页.png`,()=>{
    const entries=pageCharts.map(chart=>({chart,card:presentLibraryCard(chart)}));
    return downloadLibraryImage(entries,imagePlayer(),pageNumber);
  });
  $('pagination').replaceChildren();
  if(pages>1){
    function button(label,page,disabled=false,current=false){const b=el('button',current?'current':'',String(label));b.disabled=disabled;if(current)b.setAttribute('aria-current','page');b.onclick=()=>{state.page=page;render();document.querySelector('.catalog').scrollIntoView({block:'start'});};return b;}
    $('pagination').append(button('←',state.page-1,state.page===1));
    const pageNumbers=[...new Set([1,state.page-1,state.page,state.page+1,pages])].filter(n=>n>=1&&n<=pages).sort((a,b)=>a-b);let prev=0;
    for(const n of pageNumbers){if(n-prev>1)$('pagination').append(el('span','','…'));$('pagination').append(button(n,n,false,n===state.page));prev=n;}
    $('pagination').append(button('→',state.page+1,state.page===pages));
  }
  updateURL();
}
const PUSH_TARGETS=[['S',975000],['S+',990000],['SS',1000000],['SS+',1005000],['SSS',1007500],['SSS+',1009000],['理论',1010000]];
const scoreText=n=>n.toLocaleString('en-US');
const ratingText=n=>n==null?'—':n.toFixed(2);
function detailButton(label,cls){const b=el('button',cls,label);b.type='button';return b;}
function detailInput(id,label,step,max,value){
 const n=el('input','detail-input');n.id=id;n.type='number';n.inputMode=step===1?'numeric':'decimal';
 n.min=step===1?'0':'0.1';n.max=String(max);n.step=String(step);n.value=value??'';n.setAttribute('aria-label',label);return n;
}
function detailMetric(label,cls){
 const node=el('div','detail-metric'+(cls?' '+cls:'')),value=el('output','detail-number','—');
 node.append(el('small','',label),value);return {node,value};
}
function setDelta(node,value){
 const cents=value==null?null:Math.round(value*100);
 node.dataset.delta=cents>0?'gain':cents<0?'loss':'flat';
 node.textContent=cents==null?'—':(cents>0?'+':'')+(cents/100).toFixed(2);
}
function details(c){
 const dialog=$('detail'),root=$('detail-content'),original=all.find(x=>x.difficultyIndex===c.difficultyIndex&&Number(x.songId)===Number(c.songId))??c;
 const version=$('new-version').value;
 const mate=version==='Mate'&&Object.hasOwn(original,'mateConstant');
 const official=(mate?original.mateConstant:original.constant)??null;
 const isWE=original.difficultyIndex===5;
 const record=getScore(original),scores=currentData.scores;
 const projection=scores.length&&!isWE?makePushProjection(all,scores,version,original):null;
 const cover=el('div','atlas-detail-cover b50-cover',String(original.title).slice(0,1));
 const image=el('img');image.alt='';image.decoding='async';image.hidden=true;cover.append(image);
 showJacket(image,original,()=>{image.hidden=false;},()=>{image.hidden=true;});
 const head=el('section','atlas-detail-head b50-card');head.dataset.diff=String(original.difficultyIndex);
 const heading=el('div','atlas-detail-heading');
 const title=el('h2','',original.title);title.id='atlas-detail-title';
 const kind=el('div','atlas-detail-chart');
 const diff=el('strong','b50-diff',isWE?'WORLD’S END':original.difficulty);
 const level=(mate?original.mateLevel??original.level:original.level)||(isWE?[original.we,original.stars?'☆'+original.stars:null].filter(Boolean).join(' '):'—');
 kind.append(diff,el('span','','Lv. '+level),el('strong','atlas-detail-constant',isWE?'':official==null?'定数未确认':official.toFixed(1)));
 heading.append(title,el('p','atlas-detail-artist',original.artist||'曲师未收录'),kind,
   el('p','atlas-detail-meta',[original.version,original.genre].filter(Boolean).join(' · ')));
 head.append(cover,heading);

 const personal=el('section','atlas-detail-pb');
 personal.append(el('h3','','个人最佳成绩'));
 if(record){
  const line=el('div','atlas-pb-line'),left=el('div','atlas-pb-score'),right=el('div','atlas-pb-rating');
  const rank=rankFor(record.score),badge=el('span','atlas-badge',rank);badge.dataset.achievement=rank;
  left.append(el('strong','detail-number',scoreText(record.score)),badge);
  right.append(el('small','','单曲 Rating'),el('strong','detail-number',official==null||isWE?'—':ratingText(calculateRating(official,record.score))));
  line.append(left,right);personal.append(line);
  const flags=el('div','atlas-pb-flags');
  for(const [label,achieved] of [['FC',record.fc_including_aj||record.aj],['AJ',record.aj]]){
   const b=el('span','atlas-badge',label);if(achieved)b.dataset.achievement=label;else b.dataset.inactive='true';
   b.setAttribute('aria-label',label+(achieved?' 已达成':' 未达成'));flags.append(b);
  }
  if(record.play_count_known!==false&&Number.isInteger(record.play_count))flags.append(el('small','',`游玩 ${record.play_count} 次`));
  personal.append(flags);
 }else{
  const empty=el('div','atlas-detail-empty');empty.append(el('span','',scores.length?'暂无这张谱面的成绩':'尚未导入成绩'));
  if(!scores.length){const imp=detailButton('导入成绩','detail-text-button');imp.onclick=()=>{dialog.close();$('choose-file').click();};empty.append(imp);}
  personal.append(empty);
 }

 const info=el('section','atlas-detail-info');info.append(el('h3','','谱面详细信息'));
 const rows=el('dl','atlas-detail-kv');
 let provenance=original.constantSource||'未收录';
 if(isWE)provenance='不适用';
 else if(mate)provenance=official==null?'Mate 快照 · 未确认':'Mate 版本快照';
 else if(provenance.startsWith('Mate snapshot'))provenance='沿用 Mate 快照 · 尚未独立复核';
 else if(official==null)provenance='未确认';
 const total=Number(original.notes?.total);
 const countNotes=Number.isSafeInteger(total)&&total>0;
 const breakdown=[['tap','TAP'],['hold','HOLD'],['slide','SLIDE'],['air','AIR'],['flick','FLICK']]
   .flatMap(([key,label])=>/^\d+$/.test(original.notes?.[key]??'')?[`${label} ${original.notes[key]}`]:[]).join(' · ');
 for(const [key,value] of [['谱师',original.designer||'未收录'],['总物量',countNotes?scoreText(total):'未收录'],
  ['定数来源',provenance],['收录状态',original.playable===false?'已退出 · 保留记录':'可游玩'],['曲目 ID',String(original.songId)],['物量构成',breakdown]]){
  if(value)rows.append(el('dt','',key),el('dd','',value));
 }
 info.append(rows);

 const controls=el('div','atlas-detail-tools'),sim=el('section','atlas-detail-sim');
 const bar=el('div','atlas-detail-sectionbar');bar.append(el('h3','','推分模拟器'));
 const defaultScore=PUSH_TARGETS.find(([,s])=>s>(record?.score??0))?.[1]??1010000;
 const reset=detailButton('重置','detail-text-button');
 reset.setAttribute('aria-label',record?'重置到个人最佳成绩及官方定数':'重置到默认目标及官方定数');bar.append(reset);sim.append(bar);
 const quick=el('div','detail-presets'),targets=[];
 for(const [label,value] of PUSH_TARGETS){
  const b=detailButton(label,'detail-preset');b.onclick=()=>{score.value=value;update();};quick.append(b);targets.push([b,value]);
 }
 const form=el('div','detail-sim-inputs');const score=detailInput('detail-target','目标分数',1,1010000,defaultScore);
 const scoreLabel=el('label','detail-score-label','目标分数');scoreLabel.htmlFor=score.id;scoreLabel.append(score);form.append(scoreLabel);
 const constant=detailInput('detail-constant','手动定数',0.1,20,official);
 const constToggle=detailButton('','detail-text-button detail-constant-toggle');constToggle.setAttribute('aria-controls',constant.id);constToggle.setAttribute('aria-expanded','false');
 const constantWrap=el('div','detail-constant-wrap');constant.hidden=true;if(!isWE){constantWrap.append(constToggle,constant);form.append(constantWrap);}
 constToggle.onclick=()=>{constant.hidden=!constant.hidden;constToggle.setAttribute('aria-expanded',String(!constant.hidden));if(!constant.hidden)constant.focus();};
 sim.append(quick,form);
 const current=detailMetric('当前 Rating'),target=detailMetric('目标 Rating','detail-target-rating'),diffMetric=detailMetric('单曲变化');
 const summary=el('div','detail-rating-metrics');summary.setAttribute('aria-live','polite');summary.append(current.node,target.node,diffMetric.node);sim.append(summary);
 const result=el('div','detail-projection');result.setAttribute('aria-live','polite');sim.append(result);
 const simNote=el('p','detail-inline-note');simNote.setAttribute('role','status');sim.append(simNote);
 controls.append(sim);

 let renderTolerance=()=>{};
 if(countNotes){
  const tolerance=el('details','atlas-detail-tolerance'),summary=el('summary','','容错计算器');
  const mini=el('small','',`${scoreText(total)} 物量`);summary.append(mini);tolerance.append(summary);
  const body=el('div','detail-tolerance-body');
  body.append(el('p','detail-inline-note','各项单独计算，其余均为 JUSTICE CRITICAL'));
  const grid=el('div','detail-tolerance-grid'),counts=[],caps=[],remaining=[];
  for(const [i,label] of ['JUST（小 J）','ATTACK','MISS'].entries()){
   const col=el('div','detail-judgment');col.append(el('strong','',label));
   const max=el('span','detail-number','—');caps.push(max);col.append(max);
   const input=detailInput('detail-judge-'+i,label+' 数量',1,total,'0');
   counts.push(input);input.oninput=()=>renderTolerance(readTarget());col.append(input);
   const left=el('small','','');remaining.push(left);col.append(left);grid.append(col);
  }
  body.append(grid);
  const estimate=el('div','detail-tolerance-est');estimate.setAttribute('aria-live','polite');body.append(estimate);
  tolerance.append(body);controls.append(tolerance);
  renderTolerance=value=>{
   for(const cap of caps)cap.textContent='—';
   for(const left of remaining)left.textContent='';
   if(value==null){estimate.textContent='请输入有效目标分数';return;}
   const solo=judgmentTolerance(total,value);
   solo.max.forEach((n,i)=>caps[i].textContent='最多 '+scoreText(n));
   try{
    if(counts.some(n=>n.validity.badInput))throw Error();
    const r=judgmentTolerance(total,value,counts.map(n=>Number(n.value)));
    estimate.textContent=`预计 ${scoreText(r.score)} · ${r.margin<0?'差 '+scoreText(-r.margin)+' 分':'余 '+scoreText(r.margin)+' 分'}`;
    estimate.dataset.delta=r.margin<0?'loss':r.margin>0?'gain':'flat';
    r.remaining.forEach((n,i)=>remaining[i].textContent='还可 +'+scoreText(n));
   }catch{estimate.textContent='判定须为非负整数，合计不能超过总物量';estimate.dataset.delta='loss';}
  };
 }
 function readTarget(){const n=Number(score.value);return score.value!==''&&Number.isInteger(n)&&n>=0&&n<=1010000?n:null;}
 function update(){
  const value=readTarget();
  targets.forEach(([b,s])=>b.setAttribute('aria-pressed',String(s===value)));
  const manual=constant.value!==''?Number(constant.value):null;
  const exact=manual!=null&&Number.isFinite(manual)&&manual>0&&manual<=20&&Math.abs(manual*10-Math.round(manual*10))<1e-8;
  constToggle.textContent='定数 '+(exact?manual.toFixed(1):'未确认')+(manual!==official&&exact?'（手动）':'')+' ▾';
  current.value.textContent=ratingText(!isWE&&record&&official!=null?calculateRating(official,record.score):null);
  const calc=!isWE&&exact&&value!=null?calculateRating(manual,value):null;
  target.value.textContent=ratingText(calc);
  setDelta(diffMetric.value,calc!=null&&record&&official!=null?calc-calculateRating(official,record.score):null);
  summary.hidden=isWE;
  result.replaceChildren();
  const notes=[];
  if(value==null)notes.push('分数须为 0–1,010,000 的整数');
  if(isWE)notes.push('WORLD’S END 不计 Rating');
  else if(!exact)notes.push(manual==null?'定数未确认，可手动输入试算':'定数须为 0.1–20.0，最多一位小数');
  if(projection&&value!=null){
   if(projection.reason)notes.push(projection.reason);
   else{
    const p=projection.project(value),status=el('div','detail-pool-status');
    status.append(el('strong','',`${projection.pool} · 第 ${p.rank} 名`),el('span','',projection.version));
    result.append(status);
    if(p.rank>p.limit)result.append(el('p','detail-inline-note',p.minScore==null?'此定数下理论值也无法入榜':`入榜需 ${scoreText(p.minScore)}（还差 ${scoreText(p.minScore-value)} 分）`));
    const deltas=el('div','detail-pool-deltas');
    for(const [label,delta] of [[projection.pool+' 均值',p.poolDelta],['总 Rating',p.totalDelta]]){
     const m=detailMetric(label);setDelta(m.value,delta);deltas.append(m.node);
    }
    result.append(deltas);
    if(p.PBProtected)notes.push('目标低于个人最佳，榜单保留原成绩');
    if(exact&&manual!==official)notes.push('榜单仍按所选版本曲库定数计算');
    if(currentData.coverage==='partial')notes.push('仅按已导入成绩估算');
   }
  }
  simNote.textContent=notes.join(' · ');
  renderTolerance(value);
 }
 reset.onclick=()=>{score.value=record?.score??defaultScore;constant.value=official??'';constant.hidden=true;constToggle.setAttribute('aria-expanded','false');update();};
 score.oninput=update;constant.oninput=update;update();
 root.replaceChildren(head,personal,controls,info);
 if(!dialog.open)dialog.showModal();
 root.scrollTop=0;
}
$('close-dialog').onclick=()=>$('detail').close();$('detail').onclick=e=>{if(e.target===$('detail')){const r=$('detail').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('detail').close();}};
document.addEventListener('keydown',e=>{if(page==='library'&&e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&!$('detail').open){e.preventDefault();$('search').focus();}});
function getScore(c){return scoreMap.get(`${Number(c.songId)}:${c.difficultyIndex}`);}
function matchesAchievement(c){const s=getScore(c);switch(state.achievement){case 'played':return !!s;case 'unplayed':return !s;case 's':return !!s&&s.score>=975000;case 'sss':return !!s&&s.score>=1007500;case 'fc':return !!s&&s.fc_including_aj;case 'aj':return !!s&&s.aj;default:return true;}}
function loadScores(data){currentData=data;$('player-name').textContent=data.player?`${data.player} 的成绩`:'我的成绩';$('backup-scores').disabled=!data.scores.length;$('restore-default').disabled=!data.scores.length;$('data-date').textContent=(data.updatedAt?`本地更新 · ${new Date(data.updatedAt).toLocaleString('zh-CN')}`:(data.snapshot?`${data.snapshot} 快照`:'未导入'))+(data.coverage==='partial'?' · 部分成绩':'');scoreMap=new Map(data.scores.filter(s=>!s.unmatched).map(s=>[`${s.music_id}:${s.difficulty_index}`,s]));const keys=new Set(all.map(c=>`${Number(c.songId)}:${c.difficultyIndex}`));const missing=data.scores.filter(s=>s.unmatched||!keys.has(`${s.music_id}:${s.difficulty_index}`));const stats=[['已玩谱面',data.scores.length],['S 及以上',data.scores.filter(s=>s.score>=975000).length],['SSS 及以上',data.scores.filter(s=>s.score>=1007500).length],['FC · 含 AJ',data.scores.filter(s=>s.fc_including_aj).length],['AJ',data.scores.filter(s=>s.aj).length]];$('player-stats').replaceChildren();for(const [label,count]of stats){const item=el('div');item.append(el('strong','',String(count)),el('span','',label));$('player-stats').append(item);}$('unmatched-title').textContent=`待匹配成绩 · ${missing.length} 张`;$('unmatched').hidden=!missing.length;const table=el('table');const head=el('tr');for(const t of ['歌曲 ID','曲名','难度','最高分','评级','FC / AJ'])head.append(el('th','',t));const thead=el('thead');thead.append(head);const tbody=el('tbody');for(const s of missing){const tr=el('tr');for(const t of [s.music_id,s.title||'—',DIFFICULTIES.find(([v])=>v===['BASIC','ADVANCED','EXPERT','MASTER','ULTIMA','WORLDS_END'][s.difficulty_index])?.[1]??s.difficulty_index,s.score.toLocaleString('en-US'),rankFor(s.score),s.aj?'FC / AJ':s.fc_including_aj?'FC':'—'])tr.append(el('td','',String(t)));tbody.append(tr);}table.append(thead,tbody);$('unmatched-list').replaceChildren(table);}
loadCatalog().then(({catalog,offline})=>{all=catalog.charts;document.querySelector('.catalog-meta').textContent='日版 '+(catalog.release??'')+' · '+catalog.snapshot+(offline?' · 离线缓存':'');initialData={format:'chuni-atlas-scores',formatVersion:1,player:'',snapshot:null,scores:[]};let active=initialData;try{const stored=localStorage.getItem(STORAGE_KEY);if(stored){const raw=JSON.parse(stored);active={...parseScores(raw),updatedAt:typeof raw.updatedAt==='string'&&!Number.isNaN(Date.parse(raw.updatedAt))?raw.updatedAt:null};$('update-status').textContent='';}}catch{$('update-status').textContent='本地成绩无法读取，可重新导入成绩。曲库仍可正常浏览。';}loadScores(active);initFilters();initImport();initExportAvatar();initPages();render();}).catch(()=>{if(page==='history')$('history-empty').textContent='曲库暂时加载失败，请刷新页面重试。';$('player-stats').textContent='曲库载入失败';$('results').replaceChildren(el('div','empty','曲库暂时加载失败，请刷新页面重试。'));});

function importPlan(){
 if(!pendingImport)return null;
 const replace=$('import-mode').value==='replace';
 const incoming=pendingImport.data;
 const keepPlayer=!replace&&incoming.player_known===false&&currentData.scores.length;
 const samePlayer=!replace&&(keepPlayer||incoming.player===currentData.player);
 const playlogs=replace?incoming.playlogs:mergePlaylogs(samePlayer?currentData.playlogs:[],incoming.playlogs);
 return {...incoming,
  ...(playlogs?.length?{playlogs}:{}),
  ...(keepPlayer?{player:currentData.player,player_known:currentData.player_known}:{}),
  ...(samePlayer&&currentData.player_profile?{player_profile:{...currentData.player_profile,...incoming.player_profile}}:{}),
  coverage:!replace&&currentData.coverage==='full'?'full':incoming.coverage,
  scores:replace?incoming.scores:mergeScores(currentData.scores,incoming.scores)};
}
function previewImport(){const plan=importPlan();if(!plan)return;const stats=changesBetween(currentData.scores,plan.scores),root=$('import-preview');root.replaceChildren();const cards=el('div','preview-stats');for(const [label,count]of [['导入后谱面',plan.scores.length],['新增谱面',stats.added],['分数提升',stats.improved],['新增 FC',stats.newFC],['新增 AJ',stats.newAJ],['移除谱面',stats.removed]]){const item=el('div');item.append(el('strong','',String(count)),el('span','',label));cards.append(item);}root.append(cards);if(pendingImport.data.coverage==='partial')root.append(el('p','import-warning','文件仅含部分成绩，完成进度和 B30/N20 可能不完整。'));if(['diving-fish','lxns'].includes(pendingImport.data.import_source))root.append(el('p','local-note','导入后使用本站日版曲库的定数与版本。'));if(pendingImport.data.playlogs?.length)root.append(el('p','local-note',`导入后共保留 ${plan.playlogs.length} 条逐局记录。`));const isReplace=$('import-mode').value==='replace';root.append(el('p','local-note',isReplace?'替换模式：完全采用文件中的成绩，旧记录可能被移除或降低。':'合并模式：最高分取较高值，FC/AJ 分别保留；游玩次数取较大值，重复导入不会累加。'));if(currentData.scores.length&&pendingImport.data.player_known!==false&&pendingImport.data.player!==currentData.player)root.append(el('p','import-warning',`文件玩家：${pendingImport.data.player}；当前玩家：${currentData.player}。请核对这是你的数据；不同玩家请使用替换。`));}
async function inspectFile(file){if(!file)return;if($('import-dialog').open)return;$('update-status').textContent='正在校验成绩文件…';try{if(file.size>25*1024*1024)throw Error('文件超过 25 MB，请选择导出的 JSON 或 CSV。');const parsed=await parseScoreFile(file,{charts:all});pendingImport={data:parsed,name:file.name};$('import-mode').value='merge';$('import-file-label').textContent=`${file.name} · ${sourceName(parsed.import_source)}${parsed.import_format==='csv'?' CSV':''} · ${parsed.scores.length} 张谱面 · ${parsed.player}`;$('import-error').textContent='';previewImport();$('import-dialog').showModal();$('update-status').textContent='';}catch(error){$('update-status').textContent=error instanceof SyntaxError?'文件无法解析，请选择成绩导出的原始 JSON 或 CSV。当前成绩未修改。':error.message;}}
function initImport(){
 $('choose-file').onclick=()=>$('score-file').click();$('score-file').onchange=e=>{const file=e.target.files[0];e.target.value='';inspectFile(file);};
 const zone=$('import-zone');zone.ondragover=e=>{e.preventDefault();zone.classList.add('dragging');};zone.ondragleave=()=>zone.classList.remove('dragging');zone.ondrop=e=>{e.preventDefault();zone.classList.remove('dragging');if(e.dataTransfer.files.length!==1){$('update-status').textContent='请每次导入一个 JSON 文件。';return;}inspectFile(e.dataTransfer.files[0]);};
 document.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('Files'))e.preventDefault();});document.addEventListener('drop',e=>{if([...e.dataTransfer.types].includes('Files'))e.preventDefault();});
 $('import-mode').onchange=previewImport;$('cancel-import').onclick=()=>$('import-dialog').close();$('import-dialog').addEventListener('close',()=>{if(pendingImport){pendingImport=null;$('update-status').textContent='';}});
 $('apply-import').onclick=()=>{const data=importPlan();if(!data)return;const stats=changesBetween(currentData.scores,data.scores);data.updatedAt=new Date().toISOString();try{localStorage.setItem(STORAGE_KEY,JSON.stringify(data));}catch{$('import-error').textContent='浏览器未能保存成绩，可能禁止本地存储或空间不足。当前成绩未修改。';return;}loadScores(data);state.page=1;render();pendingImport=null;$('import-dialog').close();setTimeout(()=>{$('update-status').textContent=`更新成功：新增 ${stats.added} 张谱面，${stats.improved} 张分数提升，新增 ${stats.newFC} 个 FC、${stats.newAJ} 个 AJ。已保存在此浏览器。`;},0);};
 $('backup-scores').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(currentData,null,2)],{type:'application/json'}));const a=el('a');a.href=url;a.download='chuni-atlas-scores-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);$('update-status').textContent='备份已导出。';};
 $('restore-default').onclick=()=>{if(!confirm('清除此浏览器保存的全部成绩？清除后将显示空成绩，建议先点击“备份”。'))return;try{localStorage.removeItem(STORAGE_KEY);}catch{$('update-status').textContent='无法清除本地存储，当前成绩未修改。';return;}loadScores(initialData);state.page=1;render();$('update-status').textContent='本地成绩已清除。';};
}

function initPages(){
 $('library-view').hidden=page!=='library';$('rating-view').hidden=page!=='rating';
 for(const link of document.querySelectorAll('[data-page-link]')){if(link.dataset.pageLink===page)link.setAttribute('aria-current','page');}
 const available=[...new Set(all.map(c=>c.version).filter(Boolean))].sort((a,b)=>VERSIONS.indexOf(b)-VERSIONS.indexOf(a));
 for(const version of available)$('new-version').add(new Option(version,version));
 const requested=params.get('newVersion');$('new-version').value=available.includes(requested)?requested:available[0];
 $('new-version').onchange=()=>render();
 if(page==='rating')document.querySelector('.b50-data-tools').append($('rating-player-tools'));
 window.addEventListener('storage',e=>{if(e.key!==STORAGE_KEY)return;try{loadScores(e.newValue?parseScores(JSON.parse(e.newValue)):initialData);render();}catch{}});
}
function presentLibraryCard(chart){
 const record=getScore(chart);
 const score=record?.score;
 const rating=recordRating(chart,record);
 const position=chart.version;
 return presentChartCard({chart,record,score,rating},position);
}

function chartCard(chart,card){
 const button=el('button','b50-card library-card');
 button.type='button';
 button.dataset.diff=chart.difficultyIndex;
 button.setAttribute('aria-label',[card.title,card.difficulty,card.score,card.rating,card.position,card.grade?.label,card.status?.label].filter(Boolean).join(' · '));
 button.onclick=()=>details(chart);
 const cover=el('span','b50-cover','♪');
 if(chart.jacket){
  const image=el('img'); image.alt='';image.loading='lazy';image.decoding='async';
  cover.replaceChildren(image);
  showJacket(image,chart,undefined,()=>cover.replaceChildren('♪'));
 }
 const info=el('span','b50-card-info'),tags=el('span','b50-tags');
 const title=el('strong','b50-name',card.title);title.title=card.title;
 tags.append(el('span','b50-diff',card.difficulty));
 for(const badge of [card.grade,card.status].filter(Boolean)){
  const label=({'ALL JUSTICE':'AJ','FULL COMBO':'FC'})[badge.label]??badge.label;
  const tag=el('span','atlas-badge',label);tag.dataset.achievement=label;tags.append(tag);
 }
 const score=el('span',card.grade?'b50-score':'b50-unplayed',card.grade?card.score:'未游玩');
 info.append(title,tags,score);
 const data=el('span','b50-value');
 if(card.rating)data.append(el('small','','Rating'),el('strong','',card.rating.replace('Rating ','')));
 if(card.position){const version=el('small','library-version',card.position);version.title=card.position;data.append(version);}
 button.append(cover,info,data);
 return button;
}
function initExportAvatar(){
 const preview=$('export-avatar-preview');
 const choose=$('choose-export-avatar');
 const reset=$('reset-export-avatar');
 const input=$('export-avatar-file');
 const status=$('export-avatar-status');
 const refresh=()=>{
  const avatar=readAvatar();
  preview.src=avatar||DEFAULT_AVATAR;
  reset.hidden=!avatar;
 };
 refresh();
 choose.onclick=()=>input.click();
 input.onchange=async()=>{
  const file=input.files[0];
  input.value='';
  if(!file)return;
  choose.disabled=true;
  reset.disabled=true;
  status.textContent='';
  try{
   saveAvatar(await resizeAvatar(file));
   refresh();
   status.textContent='导出头像已更新';
  }catch(error){status.textContent=error.message;}
  finally{choose.disabled=false;reset.disabled=false;}
 };
 reset.onclick=()=>{
  try{saveAvatar(null);refresh();status.textContent='已恢复默认头像';}
  catch(error){status.textContent=error.message;}
 };
}

function imagePlayer(calculatedRating){
 const profile=currentData.player_profile??{};
 if(profile.rating==null&&calculatedRating==null&&currentData.scores.length){
  const best=buildBestLists(all,currentData.scores,$('new-version').value);
  if(best.b30.length||best.n20.length)calculatedRating=best.rating;
 }
 const rating=profile.rating??calculatedRating;
 return {
  ...profile,rating,
  ratingLabel:profile.rating==null?'B50 RATING':'RATING',
  name:currentData.player?.trim()||'本地玩家',
  avatar:readAvatar()||DEFAULT_AVATAR,
 };
}

function bindImageDownload(kind,available,filename,makeImage){
 const button=$(`download-${kind}-image`);
 const link=$(`save-${kind}-image`);
 const status=$(`${kind}-image-error`);
 const label=kind==='library'?'导出本页 PNG':'下载 PNG';
 button.dataset.available=String(available);
 button.disabled=!available||button.dataset.busy==='true';
 button.onclick=async()=>{
  button.dataset.busy='true';
  button.disabled=true;
  button.textContent='生成中…';
  status.textContent='';
  if(!link.hidden){
   URL.revokeObjectURL(link.href);
   link.removeAttribute('href');
   link.hidden=true;
  }
  try{
   const {url,missingJackets}=await makeImage();
   link.href=url;
   link.download=filename;
   link.hidden=false;
   link.click();
   if(missingJackets)status.textContent=`${missingJackets} 张谱面的曲绘不可用。`;
  }catch{
   status.textContent='图片生成失败，请重试。';
  }finally{
   delete button.dataset.busy;
   button.textContent=label;
   button.disabled=button.dataset.available!=='true';
  }
 };
}

function renderBestLists(){
 const version=$('new-version').value;
 const result=buildBestLists(all,currentData.scores,version);
 bindImageDownload('best',result.b30.length+result.n20.length>0,'B30-N20.png',
  ()=>downloadBestImage(result,imagePlayer(result.rating)));
 const url=new URL(location.href);url.search='';url.searchParams.set('newVersion',version);history.replaceState(null,'',url.pathname+url.search);
 mountBoard($('b50-board'),{result,version,player:currentData.player?.trim()||'本地玩家',onChart:details,
  onImport:currentData.scores.length?null:()=>$('choose-file').click()});
 const warnings=[];if(currentData.coverage==='partial')warnings.push('仅有部分成绩');if(result.unmatched)warnings.push(`${result.unmatched} 张未匹配`);if(result.missingConstant)warnings.push(`${result.missingConstant} 张缺定数`);if(result.retired)warnings.push(result.retired+' 张已退出当前曲库');if(result.laterVersion)warnings.push(`${result.laterVersion} 张晚于所选版本`);$('best-warning').textContent=warnings.join(' · ');

}

function renderCompletion(scope){
 const summary=summarizeProgress(scope,scoreMap),hasData=currentData.scores.length>0;
 const range=[state.difficulty.replace('WORLDS_END',"WORLD’S END"),state.constant?(state.constant==='unknown'?'定数未收录':'定数 '+Number(state.constant).toFixed(1)):state.level,state.version].filter(Boolean).join(' / ');
 $('completion-scope').textContent=(range?range+' · ':'')+`${summary.total} 张`+(currentData.coverage==='partial'?' · 部分成绩':'')+(hasData?` · 已记录 ${summary.recorded} 张`:' · 未导入成绩');
 const root=$('completion-bars');root.replaceChildren();
 for(const [label,key]of [['S','s'],['SSS','sss'],['AJ','aj']]){
  const done=summary[key],ratio=summary.total?done/summary.total:0;
  const box=el('div','completion-item '+key),heading=el('div','completion-label');
  heading.append(el('strong','',label),el('span','',`${hasData?done:'—'} / ${summary.total}`));
  const bar=el('progress');bar.max=summary.total||1;bar.value=done;bar.setAttribute('aria-label',`${label} 完成进度`);bar.setAttribute('aria-valuetext',hasData&&summary.total?`${done} / ${summary.total}`:'无可统计数据');
  const percentage=el('span','completion-percent',hasData&&summary.total?(ratio*100).toFixed(2)+'%':'—');box.append(heading,bar,percentage);root.append(box);
 }
}
