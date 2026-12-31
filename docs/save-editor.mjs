import {openSave,draftValues,listEquipChoices,patchSave} from './save-edit-data.mjs?v=6';
import {expandTrophyCatalog,expandNameplateCatalog,expandFrameCatalog,expandMapIconCatalog,expandStageCatalog,expandAvatarCatalog} from './customization-data.mjs?v=7';
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const dialog=$('save-editor'),cache=new Map();
let save=null,values={},fileName='',active='',page=1,loadId=0;
const status=(message='',error=false)=>{$('save-editor-status').textContent=message;$('save-editor-status').classList.toggle('save-error',error);};
async function loadCatalog(category){
 if(cache.has(category))return cache.get(category);
 const path={systemVoice:'data/system-voices.json?v=1',trophy:'data/trophies.json?v=1',namePlate:'data/nameplates.json?v=1',frame:'data/frames.json?v=1',mapIcon:'data/map-icons.json?v=1',stage:'data/stages.json?v=2',avatar:'data/avatar-accessories.json?v=1'}[category];
 const r=await fetch(path);if(!r.ok)throw Error('装扮数据暂时无法载入');
 const data=await r.json(),catalog=category==='systemVoice'?data.categories.systemVoice:category==='namePlate'?expandNameplateCatalog(data):category==='frame'?expandFrameCatalog(data):category==='mapIcon'?expandMapIconCatalog(data):category==='stage'?expandStageCatalog(data):category==='avatar'?expandAvatarCatalog(data):expandTrophyCatalog(data);
 cache.set(category,catalog);return catalog;
}
function itemName(category,id){
 if(id===null)return '字段缺失';
 if(id===-1)return '不装备';
 const catalog=cache.get(category);
 const item=(catalog?.items??[]).find(i=>i.id===id)??(catalog?.special??[]).find(i=>i.id===id);
 return item?(item.nameZh||item.name)+' · #'+id:'#'+id;
}
function renderSlots(){
 const root=$('save-slots');root.replaceChildren();
 if(!save)return;
 const avatarGroup=save.fields[active]?.category==='avatar';
 for(const b of document.querySelectorAll('[data-save-group]'))b.setAttribute('aria-pressed',String((b.dataset.saveGroup==='avatar')===avatarGroup));
 for(const f of Object.values(save.fields).filter(f=>(f.category==='avatar')===avatarGroup)){
  const b=el('button','save-slot');b.type='button';b.disabled=!f.editable;b.setAttribute('aria-pressed',String(f.key===active));b.append(el('span','save-slot-label',f.label),el('strong','save-slot-name',itemName(f.category,values[f.key]??null)));
  if(f.editable&&values[f.key]!==f.original)b.append(el('span','save-slot-before','原：'+itemName(f.category,f.original)));
  b.onclick=()=>{active=f.key;page=1;$('save-query').value='';renderSlots();renderChoices();};root.append(b);
 }
 const count=Object.keys(values).filter(k=>values[k]!==save.fields[k].original).length;
 $('save-change-count').textContent=count?'已修改 '+count+' 个装备槽':'没有修改';
 $('save-download').disabled=count===0;
 $('save-reset').disabled=count===0;
}
async function renderChoices(){
 if(!save||!active)return;const current=save,slot=active;
 const field=current.fields[slot],grid=$('save-choices');grid.replaceChildren();
 grid.append(el('p','voice-empty','读取装扮列表…'));
 let catalog;
 try{catalog=await loadCatalog(field.category);}catch(e){
  // Offline fallback retains every owned ID, never fabricates a name.
  catalog={items:[],special:[]};
 }
 if(save!==current||active!==slot)return;
 renderSlots();
 const result=listEquipChoices(save,slot,catalog,$('save-query').value,page,['mapIcon','namePlate','stage','avatar'].includes(field.category)?24:72);
 page=result.page;
 grid.replaceChildren();
 for(const item of result.rows){
  const b=el('button','save-choice');b.type='button';const selected=values[slot]===item.id;b.setAttribute('aria-pressed',String(selected));
  const name=el('strong','',item.nameZh||item.name);const meta=el('span','',item.id===-1?'清空副称号':(item.cv?'CV '+item.cv+' · ':item.category?item.category+' · ':'')+'#'+item.id);
  if(item.image){const image=el('img',['mapIcon','avatar'].includes(field.category)?'save-icon-preview':'save-plate-preview');image.src=item.image;image.alt=item.name;image.loading='lazy';image.referrerPolicy='no-referrer';image.onerror=()=>image.remove();b.append(image);}b.append(name,meta);if(selected)b.append(el('span','save-selected','已选择'));
  if(item.appearance&&item.appearance!=='unknown')name.classList.add('save-title-preview','trophy-'+item.appearance);
  b.onclick=()=>{if(save!==current||active!==slot)return;values[slot]=item.id;status('');renderSlots();renderChoices();};
  grid.append(b);
 }
 if(!result.rows.length)grid.append(el('p','voice-empty','没有符合条件的已持有装扮'));
 $('save-result-count').textContent=result.count.toLocaleString('zh-CN')+' 项';
 $('save-pagination').hidden=result.pages<=1;$('save-page').textContent=result.page+' / '+result.pages;
 $('save-prev').disabled=result.page<=1;$('save-next').disabled=result.page>=result.pages;
}
function clear(){
 loadId++;save=null;values={};fileName='';active='';page=1;
 $('save-input').value='';$('save-file-name').textContent='未选择文件';$('save-clear').hidden=true;$('save-editor-controls').hidden=true;status('');
 $('save-slots').replaceChildren();$('save-choices').replaceChildren();$('save-query').value='';
}
$('open-save-editor').onclick=()=>{dialog.showModal();document.body.classList.add('collection-modal-open');};
$('close-save-editor').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>document.body.classList.remove('collection-modal-open'));
$('save-clear').onclick=clear;
for(const b of document.querySelectorAll('[data-save-group]'))b.onclick=()=>{if(!save)return;const group=b.dataset.saveGroup==='avatar';const f=Object.values(save.fields).find(x=>x.editable&&(x.category==='avatar')===group);if(!f)return;active=f.key;page=1;$('save-query').value='';renderSlots();renderChoices();};
$('save-input').addEventListener('change',async()=>{
 const f=$('save-input').files[0];if(!f)return;
 const id=++loadId;
 save=null;values={};active='';$('save-editor-controls').hidden=true;$('save-clear').hidden=false;$('save-file-name').textContent=f.name;status('读取存档…');
 try{
  // Preserve BOM, whitespace, large identifiers and all unrelated numeric lexemes.
  const raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await f.arrayBuffer());
  const opened=openSave(raw);
  if(id!==loadId)return;
  fileName=f.name;save=opened;values=draftValues(save);active=(new URL(location.href).searchParams.get('tab')==='avatar'?Object.keys(values).find(k=>save.fields[k].category==='avatar'):null)??Object.keys(values)[0];page=1;$('save-query').value='';
  $('save-editor-controls').hidden=false;status('');renderSlots();await renderChoices();
 }catch(e){if(id===loadId)status(e?.message||'存档读取失败',true);}
});
$('save-query').addEventListener('input',()=>{page=1;renderChoices();});
$('save-prev').onclick=()=>{page--;renderChoices();};$('save-next').onclick=()=>{page++;renderChoices();};
$('save-reset').onclick=()=>{if(save){values=draftValues(save);status('已恢复原文件的装备');renderSlots();renderChoices();}};
$('save-download').onclick=()=>{
 if(!save)return;
 try{
  const result=patchSave(save,values);if(!result.changes.length)return;
  const url=URL.createObjectURL(new Blob([result.text],{type:'application/json;charset=utf-8'}));
  const a=el('a');a.href=url;a.download=fileName.replace(/\.json$/i,'')+'-装扮修改.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  status('已生成新文件，原文件未修改。请在 MuNET 中手动导入。');
 }catch(e){status(e?.message||'导出失败',true);}
};
