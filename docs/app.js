import {mergePlaylogs} from './playlog-data.mjs';
import {renderPlayHistory} from './play-history.mjs';
import {parseScoreFile} from './csv-import.mjs?v=play-history';
import {summarizeProgress} from './progress.mjs';
import {buildBestLists,VERSIONS} from './best-lists.mjs?v=mate-plus-1';
import {downloadBestImage,downloadLibraryImage} from './best-image.mjs?v=fc-badge';
import {presentBestCard,presentChartCard,rankFor} from './best-card.mjs?v=fc-badge';
import {DEFAULT_AVATAR,readAvatar,resizeAvatar,saveAvatar} from './export-avatar.mjs';
import {recordRating,sortByRecord} from './library-sort.mjs';
import {calculateRating} from './rating.mjs';
import {STORAGE_KEY,parseScores,mergeScores,changesBetween,sourceName} from './score-data.mjs?v=play-history';
'use strict';
const $ = id => document.getElementById(id);
const DIFFICULTIES = [['','全部'],['BASIC','BASIC'],['ADVANCED','ADVANCED'],['EXPERT','EXPERT'],['MASTER','MASTER'],['ULTIMA','ULTIMA'],['WORLDS_END',"WORLD’S END"]];
const COLORS = ['#547d61','#b28b43','#aa594c','#825090','#454e55','#64689b'];
const TILES = ['#758068','#706c88','#a16f5b','#5f7d81','#90835e','#777b8d','#8a6f7e','#5f786d'];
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
    $('results').append(view==='list'?listCard(chart):chartCard(chart,presentLibraryCard(chart)));
  }
  const pageNumber=state.page;
  bindImageDownload('library',pageCharts.length>0,`曲库-第${pageNumber}页.png`,()=>{
    const entries=pageCharts.map(chart=>({jacket:chart.jacket,card:presentLibraryCard(chart)}));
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
function listCard(c){
  const node=el('button','card');node.type='button';node.setAttribute('aria-label',`${c.title} · ${c.difficulty} · ${c.level||'WE'}，查看详情`);
  const color=COLORS[c.difficultyIndex]||COLORS[5];node.style.setProperty('--difficulty',color);node.style.setProperty('--tile',TILES[(Number(c.songId)*7+c.difficultyIndex)%TILES.length]);
  const jacket=el('div','jacket');jacket.setAttribute('aria-label','曲绘占位');jacket.append(el('span','chart-badge',c.level||(c.we+' ☆'+c.stars)));
  if(c.jacket){const image=el('img','jacket-image');image.alt=c.title+' 曲绘';image.loading='lazy';image.decoding='async';image.referrerPolicy='no-referrer';image.onload=()=>{jacket.classList.add('has-artwork');jacket.setAttribute('aria-label',c.title+' 曲绘');};image.onerror=()=>{image.remove();jacket.classList.remove('has-artwork');jacket.setAttribute('aria-label','曲绘暂缺，显示占位图');};image.src=c.jacket;jacket.prepend(image);}
  const info=el('div','card-info'), labels=el('div','card-label');labels.append(el('span','difficulty-label',c.difficulty.replace('WORLDS_END',"WORLD’S END")),el('span','constant',c.constant===null?'定数 —':c.constant.toFixed(1)));const foot=el('div','card-version');foot.append(el('span','',c.version||'版本未知'));info.append(labels,el('h3','card-title',c.title),scoreBlock(c,'------'),foot);node.append(jacket,info);node.onclick=()=>details(c);return node;
}
function details(c){
  const root=$('detail-content');root.replaceChildren(el('div','detail-kicker',`ID ${c.songId} · ${c.difficulty}`),el('h2','detail-title',c.title),el('p','detail-artist',c.artist||'作曲者未收录'));
  const g=el('div','detail-grid');for(const [key,value] of [['等级',c.level||(c.we+' ☆'+c.stars)],['定数',c.constant===null?'未确认':c.constant.toFixed(1)+(c.constantSource?.startsWith('Mate snapshot')?' · 沿用 Mate':'')],['初出版本',c.version||'未知'],['当前收录',c.playable===false?'已退出 · 保留记录':'可游玩'],['分类',c.genre||'未知'],['谱师',c.designer||'未收录'],['总物量',c.notes?.total||'未收录']]){const item=el('div');item.append(el('small','',key),el('strong','',String(value)));g.append(item);}const personal=el('section','detail-score');personal.append(el('small','','个人最佳成绩'),scoreBlock(c));const record=getScore(c);if(record)personal.append(el('p','detail-score-note',`${record.play_count_known===false?'':`游玩 ${record.play_count} 次 · `}FC：${record.fc_including_aj?'已达成':'未达成'} · AJ：${record.aj?'已达成':'未达成'}`));root.append(personal,ratingCalculator(c),g);$('detail').showModal();
}
$('close-dialog').onclick=()=>$('detail').close();$('detail').onclick=e=>{if(e.target===$('detail')){const r=$('detail').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('detail').close();}};
document.addEventListener('keydown',e=>{if(page==='library'&&e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&!$('detail').open){e.preventDefault();$('search').focus();}});
function getScore(c){return scoreMap.get(`${Number(c.songId)}:${c.difficultyIndex}`);}
function matchesAchievement(c){const s=getScore(c);switch(state.achievement){case 'played':return !!s;case 'unplayed':return !s;case 's':return !!s&&s.score>=975000;case 'sss':return !!s&&s.score>=1007500;case 'fc':return !!s&&s.fc_including_aj;case 'aj':return !!s&&s.aj;default:return true;}}
function scoreBlock(c,emptyScore='—'){const s=getScore(c),block=el('div','score-block');if(!s){block.append(el('span','no-score',emptyScore));return block;}const top=el('div','score-top');top.append(el('strong','score-value',s.score.toLocaleString('en-US')),el('span','rank-badge'+(s.score>=1007500?' rank-gold':''),rankFor(s.score)));const badges=el('div','score-flags');if(s.fc_including_aj)badges.append(el('span','fc-badge','FC'));if(s.aj)badges.append(el('span','aj-badge','AJ'));block.append(top,badges);const rating=recordRating(c,s);if(rating!==null)block.append(el('span','preview-rating','Rating '+rating.toFixed(2)));return block;}
function loadScores(data){currentData=data;$('player-name').textContent=data.player?`${data.player} 的成绩`:'我的成绩';$('backup-scores').disabled=!data.scores.length;$('restore-default').disabled=!data.scores.length;$('data-date').textContent=(data.updatedAt?`本地更新 · ${new Date(data.updatedAt).toLocaleString('zh-CN')}`:(data.snapshot?`${data.snapshot} 快照`:'未导入'))+(data.coverage==='partial'?' · 部分成绩':'');scoreMap=new Map(data.scores.filter(s=>!s.unmatched).map(s=>[`${s.music_id}:${s.difficulty_index}`,s]));const keys=new Set(all.map(c=>`${Number(c.songId)}:${c.difficultyIndex}`));const missing=data.scores.filter(s=>s.unmatched||!keys.has(`${s.music_id}:${s.difficulty_index}`));const stats=[['已玩谱面',data.scores.length],['S 及以上',data.scores.filter(s=>s.score>=975000).length],['SSS 及以上',data.scores.filter(s=>s.score>=1007500).length],['FC · 含 AJ',data.scores.filter(s=>s.fc_including_aj).length],['AJ',data.scores.filter(s=>s.aj).length]];$('player-stats').replaceChildren();for(const [label,count]of stats){const item=el('div');item.append(el('strong','',String(count)),el('span','',label));$('player-stats').append(item);}$('unmatched-title').textContent=`待匹配成绩 · ${missing.length} 张`;$('unmatched').hidden=!missing.length;const table=el('table');const head=el('tr');for(const t of ['歌曲 ID','曲名','难度','最高分','评级','FC / AJ'])head.append(el('th','',t));const thead=el('thead');thead.append(head);const tbody=el('tbody');for(const s of missing){const tr=el('tr');for(const t of [s.music_id,s.title||'—',DIFFICULTIES.find(([v])=>v===['BASIC','ADVANCED','EXPERT','MASTER','ULTIMA','WORLDS_END'][s.difficulty_index])?.[1]??s.difficulty_index,s.score.toLocaleString('en-US'),rankFor(s.score),s.aj?'FC / AJ':s.fc_including_aj?'FC':'—'])tr.append(el('td','',String(t)));tbody.append(tr);}table.append(thead,tbody);$('unmatched-list').replaceChildren(table);}
fetch('catalog.json').then(async response=>{if(!response.ok)throw Error('曲库加载失败');return response.json();}).then(catalog=>{all=catalog.charts;document.querySelector('.catalog-meta').textContent='日版 '+(catalog.release??'')+' · '+catalog.snapshot;initialData={format:'chuni-atlas-scores',formatVersion:1,player:'',snapshot:null,scores:[]};let active=initialData;try{const stored=localStorage.getItem(STORAGE_KEY);if(stored){const raw=JSON.parse(stored);active={...parseScores(raw),updatedAt:typeof raw.updatedAt==='string'&&!Number.isNaN(Date.parse(raw.updatedAt))?raw.updatedAt:null};$('update-status').textContent='';}}catch{$('update-status').textContent='本地成绩无法读取，可重新导入成绩。曲库仍可正常浏览。';}loadScores(active);initFilters();initImport();initExportAvatar();initPages();render();}).catch(()=>{if(page==='history')$('history-empty').textContent='曲库暂时加载失败，请刷新页面重试。';$('player-stats').textContent='曲库载入失败';$('results').replaceChildren(el('div','empty','曲库暂时加载失败，请刷新页面重试。'));});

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

function ratingCalculator(c){
 const section=el('section','rating-calculator');section.append(el('h3','','单曲 Rating'));
 if(c.difficultyIndex===5){section.append(el('p','rating-error','WORLD’S END 不计 Rating'));return section;}
 const form=el('div','rating-inputs');const constantLabel=el('label','','定数'),constantInput=el('input');constantInput.id='rating-constant';constantInput.type='number';constantInput.min='0.1';constantInput.max='20';constantInput.step='0.1';constantInput.inputMode='decimal';constantInput.placeholder='输入定数';constantInput.value=c.constant===null?'':String(c.constant);constantLabel.append(constantInput);
 const scoreLabel=el('label','','分数'),scoreInput=el('input');scoreInput.id='rating-score';scoreInput.type='number';scoreInput.min='0';scoreInput.max='1010000';scoreInput.step='1';scoreInput.inputMode='numeric';scoreInput.value=String(getScore(c)?.score??1007500);scoreLabel.append(scoreInput);form.append(constantLabel,scoreLabel);section.append(form);
 const presets=el('div','rating-presets');for(const [label,score]of [['S',975000],['SS',1000000],['SS+',1005000],['SSS',1007500],['SSS+',1009000]]){const b=el('button','',label);b.type='button';b.onclick=()=>{scoreInput.value=String(score);update();};presets.append(b);}const best=getScore(c);if(best){const b=el('button','','个人最高');b.type='button';b.onclick=()=>{scoreInput.value=String(best.score);update();};presets.append(b);}section.append(presets);
 const result=el('div','rating-result'),value=el('output','rating-value','—'),rank=el('span','rank-badge');value.id='rating-output';value.setAttribute('aria-label','单曲 Rating');value.setAttribute('aria-live','polite');result.append(value,rank);section.append(result);const error=el('p','rating-error');error.id='rating-error';error.setAttribute('role','status');section.append(error);
 function update(){value.textContent='—';rank.textContent='';rank.hidden=true;error.textContent='';if(constantInput.value===''){if(c.constant===null)error.textContent='定数未收录，请手动输入。';return;}if(scoreInput.value==='')return;try{const score=Number(scoreInput.value);value.textContent=calculateRating(Number(constantInput.value),score).toFixed(2);rank.textContent=rankFor(score);rank.hidden=false;rank.className='rank-badge'+(score>=1007500?' rank-gold':'');}catch(e){error.textContent=e.message;}}
 constantInput.oninput=update;scoreInput.oninput=update;update();return section;
}

function initPages(){
 $('library-view').hidden=page!=='library';$('rating-view').hidden=page!=='rating';
 for(const link of document.querySelectorAll('[data-page-link]')){if(link.dataset.pageLink===page)link.setAttribute('aria-current','page');}
 const available=[...new Set(all.map(c=>c.version).filter(Boolean))].sort((a,b)=>VERSIONS.indexOf(b)-VERSIONS.indexOf(a));
 for(const version of available)$('new-version').add(new Option(version,version));
 const requested=params.get('newVersion');$('new-version').value=available.includes(requested)?requested:available[0];
 $('new-version').onchange=()=>render();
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
 const button=el('button','best-card');
 button.type='button';
 button.style.setProperty('--best-tone',card.tone);
 button.style.setProperty('--best-shade',card.shade);
 button.setAttribute('aria-label',[
  card.position,card.title,card.score,card.difficulty,card.rating,card.status?.label,card.grade?.label,
 ].filter(Boolean).join(' · '));
 button.onclick=()=>details(chart);
 const cover=el('div','best-jacket');
 const missing=el('span','','曲绘不可用');
 if(chart.jacket){
  const image=el('img');
  image.alt='';
  image.loading='lazy';
  image.decoding='async';
  image.onerror=()=>cover.replaceChildren(missing);
  image.src='/jackets/'+chart.jacket.split('/').at(-1);
  cover.append(image);
 }else cover.append(missing);
 const info=el('div','best-card-info');
 const meta=el('div','best-card-meta');
 meta.append(el('span','',card.difficulty),el('span','',card.rating));
 const title=el('strong','best-card-title',card.title);
 title.title=card.title;
 info.append(title,el('strong',card.grade?'best-card-score':'best-card-score best-card-unplayed',card.score),meta);
 const badges=el('div','best-card-badges');
 for(const badge of [card.status,card.grade].filter(Boolean)){
  const node=el('span','best-card-badge',badge.label);
  node.style.setProperty('--badge-start',badge.start);
  node.style.setProperty('--badge-end',badge.end);
  node.style.setProperty('--badge-border',badge.border);
  node.style.color=badge.ink;
  badges.append(node);
 }
 button.append(cover,el('span','best-card-position',card.position),info,badges);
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
 const summary=el('div','best-profile');
 summary.append(el('strong','best-player',currentData.player?.trim()||'本地玩家'),el('span','',`总 Rating ${result.rating.toFixed(2)}`));
 $('best-summary').replaceChildren(summary);
 const warnings=[];if(currentData.coverage==='partial')warnings.push('仅有部分成绩');if(result.unmatched)warnings.push(`${result.unmatched} 张未匹配`);if(result.missingConstant)warnings.push(`${result.missingConstant} 张缺定数`);if(result.retired)warnings.push(result.retired+' 张已退出当前曲库');if(result.laterVersion)warnings.push(`${result.laterVersion} 张晚于所选版本`);$('best-warning').textContent=warnings.join(' · ');
 for(const [prefix,list,limit,average]of [['b30',result.b30,30,result.b30Average],['n20',result.n20,20,result.n20Average]]){
  $(prefix+'-count').textContent=`${list.length} / ${limit}`;$(prefix+'-average').textContent=average.toFixed(2);const root=$(prefix+'-results');root.replaceChildren();
  if(!list.length)root.append(el('div','empty',currentData.scores.length?'暂无符合条件的成绩':'请先导入成绩'));
  for(const [i,entry]of list.entries())root.append(chartCard(entry.chart,presentBestCard(entry,i+1)));
 }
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
