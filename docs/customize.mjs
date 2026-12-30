import {STORAGE_KEY} from './score-data.mjs?v=customize-1';
import {parseCustomization,collectionState,filterCollection,COLLECTION_VERSIONS} from './customization-data.mjs';
import {accountDisplayName,storedAccountUser} from './account-profile.mjs';
const $=id=>document.getElementById(id);
const el=(tag,cls,txt)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(txt!=null)node.textContent=txt;return node;};
let dataset,catalog,model,activePlayer;
const dialog=$('detail');
const statusNames={owned:'已解锁',locked:'未解锁',unknown:'未导入持有记录',unmapped:'编号待核实'};
function getLocal(){
 try{
  const raw=localStorage.getItem(STORAGE_KEY);
  const data=raw?JSON.parse(raw):null;
  return {data,inventory:parseCustomization(data)?.categories?.systemVoice};
 }catch{return {data:null,inventory:undefined};}
}
function updateAccount(){
 const user=storedAccountUser(),name=accountDisplayName(user);
 const link=document.querySelector('.atlas-nav-login');if(!link)return;
 link.querySelector('span').textContent=user?(name||'账号'):'登录';
 link.setAttribute('aria-label',user?(name?'账号：'+name:'账号'):'登录');
}
function refresh(){
 if(!catalog)return;
 const {data,inventory}=getLocal();activePlayer=data;
 model=collectionState(catalog,inventory);
 $('collection-player').textContent=data?.player||'系统语音';
 $('collection-import').textContent=data?'重新导入':'导入玩家数据';
 $('collection-count').textContent=model.complete?`${model.count} / ${model.total}`:`${model.total} 张已编号语音`;
 $('collection-progress').hidden=!model.complete;
 $('voice-progress').value=model.percent;
 $('collection-percent').textContent=model.percent.toFixed(1)+'%';
 const notes=[];
 if(!model.complete)notes.push(data?'旧版或非完整 MuNET 数据缺少持有清单，请重新导入完整 JSON':'导入完整 MuNET JSON 后查看收集状态');
 if(catalog.pending?.length)notes.push(`${catalog.pending.length} 项日版新语音编号待核实，暂不计入进度`);
 if(model.unknown.length)notes.push(`${new Set(model.unknown.map(r=>r.itemId)).size} 个未知语音 ID 已保留`);
 if(model.equipped!==null&&!catalog.items.some(i=>i.id===model.equipped)){
  const special=catalog.special.find(i=>i.id===model.equipped);
  notes.push(special?'当前装备：'+special.nameZh:'当前装备：未知 ID '+model.equipped);
 }
 $('collection-note').textContent=notes.join(' · ');
 $('voice-status').disabled=!model.complete;
 $('voice-sort').querySelector('[value="status"]').disabled=!model.complete;
 if(!model.complete){$('voice-status').value='';if($('voice-sort').value==='status')$('voice-sort').value='id';}
 const note=$('voice-data-body');note.replaceChildren();
 note.append(el('p','', '编号来自 AquaDX 公开静态道具表；获取条件与声优参考日版攻略 Wiki；角色图为官方立绘或落雪公开角色图标。原版获取方式不代表 MuNET 的实时解锁状态。'));
 if(model.unknown.length)note.append(el('p','', '未匹配编号：'+[...new Set(model.unknown.map(i=>i.itemId))].join('、')));
 if(model.special.length)note.append(el('p','', '特殊编号（不计入进度）：'+[...new Set(model.special.map(i=>i.itemId))].join('、')));
 const links=[['日版语音 Wiki','https://wikiwiki.jp/chunithmwiki/システムボイス'],['AquaDX 道具表','https://aquadx.net/d/chu3/00/all-items.json'],['SEGA 角色资料','https://chunithm.sega.jp/character/'],['落雪资源文档','https://maimai.lxns.net/docs/api/chunithm']];
 for(const [label,url] of links){const a=el('a','',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';note.append(a);}
 updateAccount();render();
}
function portrait(item,detail=false){
 const box=el('div','voice-portrait');
 const urls=[detail?item.illustration:item.characterImage,detail?item.characterImage:item.illustration].filter(Boolean);
 const empty=el('span','voice-missing','暂无头像');empty.hidden=!!urls.length;box.append(empty);
 if(urls.length){
  const img=el('img');img.alt=item.name;img.decoding='async';img.loading=detail?'eager':'lazy';img.referrerPolicy='no-referrer';
  let index=0;img.addEventListener('error',()=>{index++;if(index<urls.length)img.src=urls[index];else{img.remove();empty.hidden=false;}});
  img.src=urls[0];box.append(img);
 }
 return box;
}
// Generic collection controls and inventory rules; category supplies the card renderer.
function voiceCard(item){
 const state=model.status(item),equipped=model.equippedItem(item);
 const card=el('button','voice-card');card.type='button';card.dataset.status=state;
 if(equipped)card.classList.add('equipped');
 const picture=portrait(item);
 if(state==='locked'&&!equipped){card.classList.add('locked');const chain=el('img','voice-chain');chain.src='data/voice-lock.svg';chain.alt='';chain.setAttribute('aria-hidden','true');picture.append(chain);}
 if(equipped)picture.append(el('span','voice-equipped','使用中'));
 else if(state==='unmapped')picture.append(el('span','voice-pending','ID 待核实'));
 const info=el('div','voice-info');info.append(el('strong','voice-name',item.nameZh||item.name),el('span','voice-cv',item.cv?'CV '+item.cv:'CV 待核实'),el('span','voice-id',item.id===null?'—':'#'+item.id));
 card.setAttribute('aria-label',item.name+' · '+statusNames[state]+(equipped?' · 使用中':''));
 card.append(picture,info);card.onclick=()=>showDetails(item);return card;
}
function showDetails(item){
 const root=$('detail-content');root.replaceChildren();
 const wrap=el('div','voice-detail-layout');const picture=portrait(item,true);picture.classList.add('voice-detail-art');
 const content=el('div','voice-detail-text');const h=el('h2','',item.nameZh||item.name);h.id='atlas-detail-title';content.append(h);
 if(item.nameZh&&item.nameZh!==item.name)content.append(el('p','voice-detail-jp',item.name));
 const rows=[['CV',item.cv],['所属系列',item.category],['首次实装',item.version],['语音 ID',item.id===null?'待核实':String(item.id)],['原版获取方式',item.unlockMethod+(item.exchangeAvailable?'；日版可在道具交换所兑换':'')],['解锁状态',statusNames[model.status(item)]],['当前装备',model.equipped!==null?(model.equippedItem(item)?'使用中':'未装备'):'未知']];
 const dl=el('dl','voice-detail-kv');for(const [k,v] of rows){dl.append(el('dt','',k),el('dd','',v??'待核实'));}content.append(dl);
 const source=el('a','voice-source','资料来源');source.href=item.source[0];source.target='_blank';source.rel='noopener noreferrer';content.append(source);
 wrap.append(picture,content);root.append(wrap);dialog.showModal();document.body.classList.add('collection-modal-open');
}
function filterValues(){return {q:$('voice-search').value,status:$('voice-status').value,category:$('voice-category').value,version:$('voice-version').value,sort:$('voice-sort').value};}
function render(){
 if(!model)return;const rows=filterCollection(catalog,model,filterValues());
 const grid=$('voice-grid');grid.replaceChildren(...rows.map(voiceCard));
 if(!rows.length)grid.append(el('p','voice-empty','没有匹配的系统语音'));
 $('voice-results').textContent=`${rows.length} 项 · ${catalog.items.length} 已编号`;
}
function options(id,values){const select=$(id);for(const v of values.filter(Boolean)){const o=el('option','',v);o.value=v;select.append(o);}}
$('close-dialog').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>document.body.classList.remove('collection-modal-open'));
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
$('voice-search').addEventListener('input',render);
for(const id of ['voice-status','voice-category','voice-version','voice-sort'])$(id).addEventListener('change',render);
$('voice-reset').onclick=()=>{for(const id of ['voice-search','voice-status','voice-category','voice-version'])$(id).value='';$('voice-sort').value='id';render();};
window.addEventListener('storage',e=>{if(e.key===STORAGE_KEY||e.key===null){if(dialog.open)dialog.close();refresh();}});
window.addEventListener('pageshow',()=>{if(dialog.open)dialog.close();refresh();});
fetch('data/system-voices.json?v=1').then(r=>{if(!r.ok)throw Error('catalog');return r.json();}).then(data=>{
 dataset=data;catalog=data.categories.systemVoice;
 const all=[...catalog.items,...catalog.pending];
 options('voice-category',[...new Set(all.map(i=>i.category))]);
 options('voice-version',COLLECTION_VERSIONS.filter(v=>all.some(i=>i.version===v)));
 refresh();
}).catch(()=>{$('collection-note').textContent='系统语音数据载入失败，请刷新重试';$('voice-results').textContent='载入失败';});
