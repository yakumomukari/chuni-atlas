import {STORAGE_KEY} from './score-data.mjs?v=customize-7';
import {parseCustomization,collectionState,filterCollection,COLLECTION_VERSIONS,expandTrophyCatalog,expandNameplateCatalog,expandFrameCatalog,expandMapIconCatalog,expandStageCatalog,expandAvatarCatalog,avatarUnknownRows,AVATAR_SLOTS,unmatchedCollectionRows} from './customization-data.mjs?v=7';
import {accountDisplayName,storedAccountUser} from './account-profile.mjs';
const $=id=>document.getElementById(id);
const el=(tag,cls,txt)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(txt!=null)node.textContent=txt;return node;};
let catalog,model,activePlayer,category='systemVoice',page=1;
const titleSlots=['主称号','副称号 1','副称号 2'];
const caches=new Map();
const configs={
 systemVoice:{label:'系统语音',unit:'项',data:'data/system-voices.json?v=1',extract:data=>data.categories.systemVoice,card:voiceCard,detail:voiceDetails,pageSize:Infinity,search:'搜索角色、声优或语音 ID',categoryLabel:'系列',hasVersion:true},
 trophy:{label:'称号',unit:'枚',data:'data/trophies.json?v=1',extract:expandTrophyCatalog,card:trophyCard,detail:trophyDetails,pageSize:96,search:'搜索称号、ID、获取条件',categoryLabel:'样式',hasVersion:false},
 namePlate:{label:'名牌',unit:'张',data:'data/nameplates.json?v=1',extract:expandNameplateCatalog,card:plateCard,detail:plateDetails,pageSize:24,search:'搜索名牌或 ID',categoryLabel:'类型',hasVersion:false,hasCategory:false},
 frame:{label:'头像框',unit:'个',data:'data/frames.json?v=1',extract:expandFrameCatalog,card:frameCard,detail:frameDetails,pageSize:24,search:'搜索头像框或 ID',categoryLabel:'类型',hasVersion:false,hasCategory:false},
 mapIcon:{label:'地图图标',unit:'个',data:'data/map-icons.json?v=1',extract:expandMapIconCatalog,card:plateCard,detail:plateDetails,pageSize:24,search:'搜索地图图标或 ID',categoryLabel:'类型',hasVersion:false,hasCategory:true},
 stage:{label:'舞台背景',unit:'个',data:'data/stages.json?v=2',extract:expandStageCatalog,card:stageCard,detail:stageDetails,pageSize:12,search:'搜索舞台背景或 ID',categoryLabel:'获取类型',hasVersion:false,hasCategory:true},
 avatar:{label:'企鹅装扮',unit:'件',data:'data/avatar-accessories.json?v=1',extract:expandAvatarCatalog,card:avatarCard,detail:avatarDetails,pageSize:36,search:'搜索企鹅装扮或 ID',categoryLabel:'部件',hasVersion:false,hasCategory:false}
};
const conf=()=>configs[category];
const dialog=$('detail');
const statusNames={owned:'已解锁',locked:'未解锁',unknown:'未导入持有记录',unmapped:'编号待核实',reference:'固定背景',unverified:'获取待核实'};
function getLocal(){
 try{
  const raw=localStorage.getItem(STORAGE_KEY);
  const data=raw?JSON.parse(raw):null;
  return {data,inventory:parseCustomization(data)?.categories?.[category]};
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
 const isTitle=category==='trophy',isPlate=category==='namePlate',isFrame=category==='frame',isMap=category==='mapIcon',isStage=category==='stage',isAvatar=category==='avatar', cfg=conf();
 $('collection-player').textContent=data?.player||cfg.label;
 $('collection-import').textContent=data?'重新导入':'导入玩家数据';
 $('collection-count').textContent=model.complete?`${model.count} / ${model.total}`:`${model.total.toLocaleString('zh-CN')} ${cfg.unit}${isStage?'已核实可收藏':'已编号'+cfg.label}`;
 $('collection-progress').hidden=!model.complete;
 $('voice-progress').value=model.percent;
 $('collection-percent').textContent=model.percent.toFixed(1)+'%';
 const notes=[];
 if(!model.complete)notes.push(data?'旧版或非完整 MuNET 数据缺少持有清单，请重新导入完整 JSON':'导入完整 MuNET JSON 后查看收集状态');
 if(catalog.pending?.length)notes.push(`${catalog.pending.length} 项日版新${cfg.label}编号待核实，暂不计入进度`);
 if(isAvatar)notes.push('收集率按目录中的玩家部件计算（含初始装备）');
 else if(isStage)notes.push('收集率仅统计已核实的可收藏背景');
 else if(isTitle||isPlate||isFrame||isMap)notes.push('收集率按公开目录已收录编号计算');
 const unmatched=isAvatar?avatarUnknownRows(model):isTitle||isPlate||isFrame||isMap||isStage?unmatchedCollectionRows(model,cfg.label):[];
 const missing=isTitle||isPlate||isFrame||isMap||isStage||isAvatar?unmatched.length:new Set(model.unknown.map(r=>r.itemId)).size;
 if(missing)notes.push(`${missing} 个未收录${cfg.label} ID 已保留`);
 if(isTitle&&model.slots.some(id=>id!==null)){
  notes.push(model.slots.map((id,i)=>id===null?null:titleSlots[i]+'：'+(catalog.items.find(x=>x.id===id)?.name??catalog.special.find(x=>x.id===id)?.nameZh??'#'+id)).filter(Boolean).join(' / '));
 }else if(!isTitle&&!isAvatar&&model.equipped!==null&&!catalog.items.some(i=>i.id===model.equipped)){
  const special=catalog.special.find(i=>i.id===model.equipped);
  notes.push(special?'当前装备：'+special.nameZh:'当前装备：未知 ID '+model.equipped);
 }
 $('collection-note').textContent=notes.join(' · ');
 $('voice-status').disabled=!model.complete&&model.slots.every(id=>id===null);
 for(const option of $('voice-status').options)if(['owned','locked'].includes(option.value))option.disabled=!model.complete;
 $('voice-sort').querySelector('[value="status"]').disabled=!model.complete;
 if(!model.complete){if(['owned','locked'].includes($('voice-status').value))$('voice-status').value='';if($('voice-sort').value==='status')$('voice-sort').value='id';}
 const note=$('voice-data-body');note.replaceChildren();
 const links=isAvatar?[['AquaDX 道具表','https://aquadx.net/d/chu3/00/all-items.json'],['日版企鹅装扮 Wiki','https://wikiwiki.jp/chunithmwiki/アバター・チャット'],['装备槽映射','https://github.com/MewoLab/AquaDX/blob/7fcf0aaa123a075e0d50252dea9d1e99b434e70a/AquaNet/src/components/settings/ChuniSettings.svelte']]:isStage?[['AquaDX 道具表','https://aquadx.net/d/chu3/00/all-items.json'],['日版背景 Wiki','https://wikiwiki.jp/chunithmwiki/ステージ背景'],['联动背景 Wiki','https://wikiwiki.jp/chunithmwiki/コラボステージ背景一覧']]:isMap?[['AquaDX 道具表','https://aquadx.net/d/chu3/00/all-items.json'],['日版地图图标 Wiki','https://wikiwiki.jp/chunithmwiki/マップアイコン'],['落雪资源文档','https://maimai.lxns.net/docs/api/chunithm']]:isFrame?[['AquaDX 道具表','https://aquadx.net/d/chu3/00/all-items.json'],['装扮编号及存档字段','https://github.com/MewoLab/AquaDX/blob/7fcf0aaa123a075e0d50252dea9d1e99b434e70a/AquaNet/src/components/settings/ChuniSettings.svelte']]:isPlate?[['AquaDX 道具表','https://aquadx.net/d/chu3/00/all-items.json'],['日版名牌 Wiki','https://wikiwiki.jp/chunithmwiki/ネームプレート'],['落雪资源文档','https://maimai.lxns.net/docs/api/chunithm']]:isTitle?[['AquaDX 道具表','https://aquadx.net/d/chu3/00/all-items.json'],['日版称号 Wiki','https://wikiwiki.jp/chunithmwiki/称号一覧上部'],['乐曲称号','https://wikiwiki.jp/chunithmwiki/楽曲プレイ称号一覧'],['进度称号','https://wikiwiki.jp/chunithmwiki/進行度・他ゲーム連動称号一覧']]:[['日版语音 Wiki','https://wikiwiki.jp/chunithmwiki/システムボイス'],['AquaDX 道具表','https://aquadx.net/d/chu3/00/all-items.json'],['SEGA 角色资料','https://chunithm.sega.jp/character/'],['落雪资源文档','https://maimai.lxns.net/docs/api/chunithm']];
 note.append(el('p','',isAvatar?'装扮编号和部件来自 AquaDX。已匹配官方公告中的相应装扮图片，缺少真实素材的部件保留文字；CPU 专用编号不计入收集。':isStage?'编号来自 AquaDX 背景表。Wiki 实机截图用于预览；固定场景与未证实可取得的背景不计入收集率。日版条件不代表 MuNET 实际解锁状态。':isMap?'地图图标编号来自 AquaDX，原版获取方式参考日版 Wiki，图片来自落雪游戏资源。待核实编号不纳入收集率。':isFrame?'已收录公开 Frame 编号与名称；尚未找到可确认的原版框图及获取条件，因此先显示文字目录。未收录编号可通过完整存档保留。':isPlate?'名牌原名和编号来自 AquaDX 公开快照，素材为落雪公开实际名牌图片。资料不完整时保留编号与原名，未核实的获取方式不猜测。':isTitle?'编号、原名和样式来自 AquaDX 公开道具表（非完整 Mate PLUS）。普通、铜、银、金、铂、虹与特殊称号按公开规则制作 CSS 近似样式，并非原版像素素材。未核实获取条件显示待核实；原版获取方式与 MuNET 持有状态分开。':'编号来自 AquaDX 公开静态道具表；获取条件与声优参考日版攻略 Wiki；角色图为官方立绘或落雪公开角色图标。原版获取方式不代表 MuNET 的实时解锁状态。'));
 if(!isTitle&&!isPlate&&!isFrame&&!isMap&&!isStage&&!isAvatar&&model.unknown.length)note.append(el('p','', '未匹配编号：'+[...new Set(model.unknown.map(i=>i.itemId))].join('、')));
 if(model.special.length)note.append(el('p','', '特殊编号（不计入进度）：'+[...new Set(model.special.map(i=>i.itemId))].join('、')));
 for(const [label,url] of links){const a=el('a','',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';note.append(a);}
 const option=$('voice-category').querySelector('[value="未收录"]');
 if(unmatched.length&&!option&&!isAvatar)options('voice-category',['未收录']);
 if(!unmatched.length&&option){option.remove();if($('voice-category').value==='未收录')$('voice-category').value='';}
 if(isAvatar)renderAvatarSubtabs();updateAccount();render();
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
function voiceDetails(item){
 const root=$('detail-content');root.replaceChildren();
 const wrap=el('div','voice-detail-layout');const picture=portrait(item,true);picture.classList.add('voice-detail-art');
 const content=el('div','voice-detail-text');const h=el('h2','',item.nameZh||item.name);h.id='atlas-detail-title';content.append(h);
 if(item.nameZh&&item.nameZh!==item.name)content.append(el('p','voice-detail-jp',item.name));
 const rows=[['CV',item.cv],['所属系列',item.category],['首次实装',item.version],['语音 ID',item.id===null?'待核实':String(item.id)],['原版获取方式',item.unlockMethod+(item.exchangeAvailable?'；日版可在道具交换所兑换':'')],['解锁状态',statusNames[model.status(item)]],['当前装备',model.equipped!==null?(model.equippedItem(item)?'使用中':'未装备'):'未知']];
 const dl=el('dl','voice-detail-kv');for(const [k,v] of rows){dl.append(el('dt','',k),el('dd','',v??'待核实'));}content.append(dl);
 const source=el('a','voice-source','资料来源');source.href=item.source[0];source.target='_blank';source.rel='noopener noreferrer';content.append(source);
 wrap.append(picture,content);root.append(wrap);
}
function titleBadge(item){
 const badge=el('div','trophy-badge trophy-'+(item.appearance??'unknown'));
 badge.append(el('span','trophy-name',item.nameZh||item.name));return badge;
}
function trophyCard(item){
 const state=model.status(item),slots=model.equippedSlots(item);
 const card=el('button','trophy-card');card.type='button';card.dataset.status=state;card.classList.toggle('equipped',!!slots.length);card.classList.toggle('locked',state==='locked'&&!slots.length);
 const meta=el('div','trophy-meta');meta.append(el('span','',item.category),el('span','',slots.length?slots.map(i=>titleSlots[i]).join(' / '):state==='locked'?'未解锁':item.unmatched?'未收录':'#'+item.id));
 card.append(titleBadge(item),meta);card.setAttribute('aria-label',item.name+' · '+statusNames[state]+(slots.length?' · '+slots.map(i=>titleSlots[i]).join('、'):''));card.onclick=()=>showDetails(item);return card;
}
function trophyDetails(item){
 const root=$('detail-content');root.replaceChildren();
 const wrap=el('div','trophy-detail');const h=el('h2','',item.nameZh||item.name);h.id='atlas-detail-title';wrap.append(h,titleBadge(item));
 const dl=el('dl','voice-detail-kv');const slots=model.equippedSlots(item);
 const rows=[['称号 ID',String(item.id)],['样式',item.category],['获取方式',item.unlockMethod??'待核实'],['解锁状态',statusNames[model.status(item)]],['装备',slots.length?slots.map(i=>titleSlots[i]).join(' / '):model.slots.some(id=>id!==null)?'未装备':'未知']];
 for(const [k,v] of rows)dl.append(el('dt','',k),el('dd','',v));
 wrap.append(dl);
 for(const [i,url] of (item.source??[]).entries()){const a=el('a','voice-source',i?'获取条件参考':'编号来源');a.href=url;a.target='_blank';a.rel='noopener noreferrer';wrap.append(a);}
 if(item.unmatched)wrap.append(el('p','collection-note','玩家原始编号已保留，公开道具表暂未提供对应名称。'));
 root.append(wrap);
}
function plateImage(item,detail=false){
 const picture=el('div','plate-art');
 const missing=el('span','plate-missing',item.unmatched?'素材未收录':'素材暂缺');missing.hidden=!!item.image;picture.append(missing);
 if(item.image){
  const img=el('img');img.alt=item.name;img.loading=detail?'eager':'lazy';img.decoding='async';img.referrerPolicy='no-referrer';
  img.onerror=()=>{img.remove();missing.hidden=false;};img.src=item.image;picture.append(img);
 }
 return picture;
}
function plateCard(item){
 const state=model.status(item),equipped=model.equippedItem(item);
 const card=el('button','plate-card');card.type='button';card.dataset.status=state;card.classList.toggle('locked',state==='locked'&&!equipped);card.classList.toggle('equipped',equipped);
 const picture=plateImage(item);
 if(equipped)picture.append(el('span','voice-equipped','使用中'));
 else if(state==='locked')picture.append(el('span','plate-lock','未解锁'));else if(state==='unmapped')picture.append(el('span','voice-pending','ID 待核实'));
 const info=el('div','plate-info');info.append(el('strong','',item.nameZh||item.name),el('span','',item.id===null?'—':'#'+item.id));card.append(picture,info);
 card.setAttribute('aria-label',item.name+' · '+statusNames[state]+(equipped?' · 使用中':''));card.onclick=()=>showDetails(item);return card;
}
function plateDetails(item){
 const root=$('detail-content');root.replaceChildren();
 const wrap=el('div','plate-detail');if(category==='mapIcon')wrap.classList.add('map-icon-detail');const h=el('h2','',item.nameZh||item.name);h.id='atlas-detail-title';wrap.append(h,plateImage(item,true));
 const dl=el('dl','voice-detail-kv');
 for(const [k,v] of [['原名',item.name],...(item.category?[['类型',item.category]]:[]),[conf().label+' ID',item.id===null?'待核实':String(item.id)],['获取方式',item.unlockMethod??'待核实'],['解锁状态',statusNames[model.status(item)]],['装备状态',model.equipped!==null?(model.equippedItem(item)?'使用中':'未装备'):'未知']])dl.append(el('dt','',k),el('dd','',v));
 wrap.append(dl);
 for(const [i,url] of (item.source??[]).entries()){const a=el('a','voice-source',i===0?'资料来源':category==='mapIcon'?(i===1?'获取条件参考':'素材来源'):i===1?'素材来源':'获取条件参考');a.href=url;a.target='_blank';a.rel='noopener noreferrer';wrap.append(a);}
 if(item.unmatched)wrap.append(el('p','collection-note','未收录编号已保留，不使用其他素材代替。'));
 root.append(wrap);
}
function frameCard(item){
 const state=model.status(item),equipped=model.equippedItem(item);
 const card=el('button','frame-card');card.type='button';card.dataset.status=state;
 card.classList.toggle('equipped',equipped);card.classList.toggle('locked',state==='locked'&&!equipped);
 if(item.image)card.append(plateImage(item));
 const info=el('div','frame-info');info.append(el('strong','',item.nameZh||item.name),el('span','',item.id===null?'—':'#'+item.id));
 const meta=el('div','frame-meta');meta.append(el('span','',item.image?'':item.unmatched?'未收录':'素材待补'),el('span','',equipped?'使用中':state==='owned'?'已解锁':state==='locked'?'未解锁':''));
 card.append(info,meta);card.onclick=()=>showDetails(item);card.setAttribute('aria-label',item.name+' · '+statusNames[state]+(equipped?' · 使用中':''));return card;
}
function frameDetails(item){
 const root=$('detail-content');root.replaceChildren();
 const wrap=el('div','plate-detail');const h=el('h2','',item.nameZh||item.name);h.id='atlas-detail-title';wrap.append(h);
 if(item.image)wrap.append(plateImage(item,true));
 const dl=el('dl','voice-detail-kv');
 for(const [k,v] of [['头像框 ID',String(item.id)],['原名',item.name],['素材',item.image?'原版图片':'待补充'],['获取方式',item.unlockMethod??'待核实'],['解锁状态',statusNames[model.status(item)]],['装备状态',model.equipped!==null?(model.equippedItem(item)?'使用中':'未装备'):'未知']])dl.append(el('dt','',k),el('dd','',v));
 wrap.append(dl);
 for(const [i,url] of (item.source??[]).entries()){const a=el('a','voice-source',i?'存档字段参考':'编号来源');a.href=url;a.target='_blank';a.rel='noopener noreferrer';wrap.append(a);}
 if(item.unmatched)wrap.append(el('p','collection-note','原始持有编号已保留；公开目录暂未确认其名称。'));
 root.append(wrap);
}
function stageCard(item){
 const state=model.status(item),equipped=model.equippedItem(item);
 const card=el('button','plate-card');card.type='button';card.dataset.status=state;
 card.classList.toggle('locked',state==='locked'&&!equipped);card.classList.toggle('equipped',equipped);
 const picture=plateImage(item);
 if(equipped)picture.append(el('span','voice-equipped','使用中'));
 else if(state==='locked')picture.append(el('span','plate-lock','未解锁'));
 else if(state==='unmapped')picture.append(el('span','voice-pending','ID 待核实'));
 const info=el('div','plate-info');info.append(el('strong','',item.name),el('span','',item.id===null?'—':'#'+item.id));card.append(picture,info);
 card.setAttribute('aria-label',item.name+' · '+statusNames[state]+(equipped?' · 使用中':''));
 card.onclick=()=>showDetails(item);return card;
}
function stageDetails(item){
 const root=$('detail-content');root.replaceChildren();
 const wrap=el('div','plate-detail stage-detail');const h=el('h2','',item.name);h.id='atlas-detail-title';wrap.append(h,plateImage(item,true));
 const dl=el('dl','voice-detail-kv');for(const [k,v] of [['背景 ID',item.id===null?'待核实':String(item.id)],['类型',item.category??'未收录'],['获取方式',item.unlockMethod??'待核实'],['持有状态',statusNames[model.status(item)]],['装备状态',model.equipped!==null?(model.equippedItem(item)?'使用中':'未装备'):'未知']])dl.append(el('dt','',k),el('dd','',v));
 wrap.append(dl);
 for(const [i,url] of (item.source??[]).entries()){const a=el('a','voice-source',i?'条件及实际画面':'资料来源');a.href=url;a.target='_blank';a.rel='noopener noreferrer';wrap.append(a);}
 root.append(wrap);
}
function renderAvatarSubtabs(){
 const root=$('avatar-subtabs');root.replaceChildren();const inv=getLocal().inventory;
 const order=['','头饰','衣服','脸饰','手持物','背饰','前景','皮肤'];
 const unknown=avatarUnknownRows(model);if(unknown.some(x=>x.category==='未分类'))order.push('未分类');
 const label=key=>key||'全部';
 for(const key of order){
  const rows=key?catalog.items.filter(x=>x.category===key):catalog.items;
  const own=rows.filter(x=>model.status(x)==='owned').length;
  const b=el('button','avatar-tab');b.type='button';b.dataset.slot=key;b.setAttribute('aria-pressed',String($('voice-category').value===key));
  b.append(el('strong','',label(key)),el('span','',model.complete?own+'/'+rows.length:String(rows.length)));
  b.onclick=()=>{if(key==='未分类'&& !$('voice-category').querySelector('[value="未分类"]'))options('voice-category',['未分类']);$('voice-category').value=key;renderAvatarSubtabs();render(true);};root.append(b);
 }
 const eq=$('avatar-equipped');eq.replaceChildren();eq.hidden=!model.slots.some(x=>x!==null);
 if(!eq.hidden){eq.append(el('strong','avatar-equipped-label','当前装扮'));
  for(const [i,id] of model.slots.entries()){if(id===null)continue;const item=catalog.items.find(x=>x.id===id);
   const b=el('button','avatar-equipped-chip');b.type='button';b.append(el('span','',AVATAR_SLOTS[i]),el('strong','',item?.name??('#'+id)));
   b.onclick=()=>showDetails(item??{id,name:'未收录 #'+id,category:AVATAR_SLOTS[i],unmatched:true,source:[]});eq.append(b);}
 }
}
function avatarCard(item){
 const state=model.status(item),equipped=model.equippedItem(item);
 const card=el('button','avatar-part-card');card.type='button';card.dataset.status=state;card.classList.toggle('equipped',equipped);card.classList.toggle('locked',state==='locked'&&!equipped);
 if(item.image){const box=plateImage(item);box.classList.add('avatar-part-art');card.append(box);}
 const meta=el('div','avatar-part-text');meta.append(el('strong','',item.nameZh||item.name),el('span','',item.category+(item.id===null?' · ID 待核实':' · #'+item.id)));
 meta.append(el('span','avatar-part-status',equipped?'使用中':state==='owned'?'已解锁':state==='locked'?'未解锁':item.id===null?'编号待核实':item.image?'':'素材待补'));
 card.append(meta);card.setAttribute('aria-label',item.name+' · '+statusNames[state]+(equipped?' · 使用中':''));card.onclick=()=>showDetails(item);return card;
}
function avatarDetails(item){
 const root=$('detail-content');root.replaceChildren();
 const wrap=el('div','plate-detail avatar-detail');const h=el('h2','',item.name);h.id='atlas-detail-title';wrap.append(h);
 if(item.image){wrap.append(plateImage(item,true));}
 const dl=el('dl','voice-detail-kv');for(const [k,v] of [['装扮 ID',item.id===null?'待核实':String(item.id)],['部件',item.category],['获取方式',item.unlockMethod??'待核实'],['素材',item.image?'官方公告实图':'待补充'],['持有状态',statusNames[model.status(item)]],['装备状态',model.slots.some(id=>id!==null)?(model.equippedItem(item)?'使用中':'未装备'):'未知']])dl.append(el('dt','',k),el('dd','',v));
 wrap.append(dl);for(const [i,url] of (item.source??[]).entries()){const a=el('a','voice-source',i?'官方素材及资料':'编号来源');a.href=url;a.target='_blank';a.rel='noopener noreferrer';wrap.append(a);}root.append(wrap);
}
function showDetails(item){
 conf().detail(item);dialog.showModal();document.body.classList.add('collection-modal-open');
}
function filterValues(){return {q:$('voice-search').value,status:$('voice-status').value,category:$('voice-category').value,version:$('voice-version').value,sort:$('voice-sort').value};}
function render(reset=false){
 if(!model)return;if(reset)page=1;
 const displayed=category==='avatar'?{...catalog,pending:[...(catalog.pending??[]),...avatarUnknownRows(model)]}:category==='trophy'||category==='namePlate'||category==='frame'||category==='mapIcon'||category==='stage'?{...catalog,pending:[...(catalog.pending??[]),...unmatchedCollectionRows(model,conf().label)]}:catalog;
 const rows=filterCollection(displayed,model,filterValues()),size=conf().pageSize;
 const last=Number.isFinite(size)?Math.max(1,Math.ceil(rows.length/size)):1;
 page=Math.min(last,Math.max(1,page));
 const slice=Number.isFinite(size)?rows.slice((page-1)*size,page*size):rows;
 const grid=$('voice-grid');grid.replaceChildren(...slice.map(conf().card));
 if(!rows.length)grid.append(el('p','voice-empty','没有匹配的'+conf().label));
 $('voice-results').textContent=`${rows.length.toLocaleString('zh-CN')} 项 · ${catalog.items.length.toLocaleString('zh-CN')} 已编号`;
 $('collection-pagination').hidden=last<=1;
 $('collection-page').textContent=`${page} / ${last}`; $('collection-prev').disabled=page<=1; $('collection-next').disabled=page>=last;
}
function options(id,values){const select=$(id);for(const v of values.filter(Boolean)){const o=el('option','',v);o.value=v;select.append(o);}}
function resetFilters(){for(const id of ['voice-search','voice-status','voice-category','voice-version'])$(id).value='';if(category==='stage'&&$('voice-category').querySelector('[value="可收藏"]'))$('voice-category').value='可收藏';$('voice-sort').value='id';page=1;}
async function selectCategory(key){
 if(!configs[key])key='systemVoice';
 if(dialog.open)dialog.close();category=key;catalog=null;model=null;resetFilters();
 const cfg=conf(),isTitle=key==='trophy',isPlate=key==='namePlate',isFrame=key==='frame',isMap=key==='mapIcon',isStage=key==='stage',isAvatar=key==='avatar';
 for(const b of document.querySelectorAll('[data-collection]'))b.setAttribute('aria-pressed',String(b.dataset.collection===key));
 $('voice-grid').classList.toggle('trophy-grid',isTitle);$('voice-grid').classList.toggle('plate-grid',isPlate);$('voice-grid').classList.toggle('frame-grid',isFrame);$('voice-grid').classList.toggle('map-icon-grid',isMap);$('voice-grid').classList.toggle('stage-grid',isStage);$('voice-grid').classList.toggle('avatar-grid',isAvatar);$('avatar-subtabs').hidden=!isAvatar;$('avatar-equipped').hidden=true;document.querySelector('.collection-filter').classList.toggle('avatar-filters',isAvatar);document.querySelector('.collection-filter').classList.toggle('plate-filters',isPlate||isFrame);document.querySelector('.collection-filter').classList.toggle('map-icon-filters',isMap||isStage);
 $('voice-grid').setAttribute('aria-label',cfg.label+'图鉴');
 $('voice-grid').replaceChildren();$('collection-count').textContent='—';$('collection-player').textContent=cfg.label;$('collection-note').textContent='';$('collection-progress').hidden=true;$('collection-pagination').hidden=true;
 $('voice-results').textContent='载入中…';$('voice-search').placeholder=cfg.search;
 $('voice-search').setAttribute('aria-label','搜索'+cfg.label);
 $('collection-category-label').textContent=cfg.categoryLabel;
 $('collection-version-filter').hidden=!cfg.hasVersion;
 $('collection-category-filter').hidden=cfg.hasCategory===false;
 $('voice-sort').querySelector('[value="version"]').hidden=!cfg.hasVersion;$('voice-sort').querySelector('[value="version"]').disabled=!cfg.hasVersion;
 let imageOption=$('voice-sort').querySelector('[value="image"]');if(!imageOption){imageOption=new Option('有图优先','image');$('voice-sort').append(imageOption);}imageOption.hidden=!isAvatar;imageOption.disabled=!isAvatar;
 $('voice-sort').querySelector('[value="rarity"]').hidden=!isTitle;$('voice-sort').querySelector('[value="rarity"]').disabled=!isTitle;
 for(const id of ['voice-category','voice-version'])$(id).replaceChildren(new Option(id==='voice-category'?'全部'+cfg.categoryLabel:'全部版本',''));
 try{
  if(!caches.has(key)){const r=await fetch(cfg.data);if(!r.ok)throw Error('catalog');caches.set(key,cfg.extract(await r.json()));}
  if(category!==key)return;
  catalog=caches.get(key);
  const all=[...catalog.items,...(catalog.pending??[])];
  options('voice-category',isStage?['可收藏','固定背景','获取待核实']:[...new Set(all.map(i=>i.category))]);
  if(isStage)$('voice-category').value='可收藏';
  if(isAvatar)$('voice-sort').value='image';
  options('voice-version',COLLECTION_VERSIONS.filter(v=>all.some(i=>i.version===v)));
  refresh();
 }catch{if(category===key){$('collection-note').textContent=cfg.label+'数据载入失败，请刷新重试';$('voice-results').textContent='载入失败';}}
}
$('close-dialog').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>document.body.classList.remove('collection-modal-open'));
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
$('voice-search').addEventListener('input',()=>render(true));
for(const id of ['voice-status','voice-category','voice-version','voice-sort'])$(id).addEventListener('change',()=>render(true));
$('voice-reset').onclick=()=>{resetFilters();if(category==='avatar'){ $('voice-sort').value='image';renderAvatarSubtabs(); }render();};
for(const b of document.querySelectorAll('[data-collection]'))b.onclick=()=>{if(b.dataset.collection!==category){const u=new URL(location.href);if(b.dataset.collection!=='systemVoice')u.searchParams.set('tab',b.dataset.collection);else u.searchParams.delete('tab');history.replaceState(null,'',u);selectCategory(b.dataset.collection);}};
for(const [id,dir] of [['collection-prev',-1],['collection-next',1]])$(id).onclick=()=>{page+=dir;render();$('voice-grid').scrollIntoView({block:'start',behavior:'instant'});};
window.addEventListener('storage',e=>{if(e.key===STORAGE_KEY||e.key===null){if(dialog.open)dialog.close();refresh();}});
window.addEventListener('pageshow',()=>{if(dialog.open)dialog.close();refresh();});
selectCategory(new URL(location.href).searchParams.get('tab')??'systemVoice');
