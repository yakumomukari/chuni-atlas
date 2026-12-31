// Only collection fields, never raw user identifiers or unrelated inventory.
const nonNegativeInt=value=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:null;
// A registry of independent collections. Additional slots are kept separately;
// kinds 4/5 are supplementary title inventory, not a second/third copy of a title.
export const CUSTOMIZATION_KINDS={
 systemVoice:{itemKind:9,equipKey:'voiceId'},
 trophy:{itemKind:3,itemKinds:[3,4,5],equipKey:'trophyId',subEquipKeys:['trophyIdSub1','trophyIdSub2']},
 namePlate:{itemKind:1,equipKey:'nameplateId'},
 frame:{itemKind:2,equipKey:'frameId'},
 mapIcon:{itemKind:8,equipKey:'mapIconId'},
 stage:{itemKind:13,equipKey:'stageId'},
 avatar:{itemKind:11,equipKey:'avatarWear',subEquipKeys:['avatarHead','avatarFace','avatarSkin','avatarItem','avatarFront','avatarBack']}
};
const kindsFor=config=>config.itemKinds??[config.itemKind];
const slotValues=(data,config)=>config.subEquipKeys?.map(k=>Object.hasOwn(data??{},k)?nonNegativeInt(data[k]):undefined);
function readCategory(records,equippedId,config,complete,subEquippedIds,slotProvided) {
 const kinds=kindsFor(config);
 const clean=(Array.isArray(records)?records:[]).filter(r=>r&&kinds.includes(r.itemKind)&&nonNegativeInt(r.itemId)!==null)
  .map(r=>({itemKind:r.itemKind,itemId:r.itemId,isValid:r.isValid===true,stock:nonNegativeInt(r.stock)}));
 // Preserve unknown IDs and invalid entries, do not count them as owned.
 return {complete:complete===true, equippedId:nonNegativeInt(equippedId),records:clean,...(config.subEquipKeys?{subEquippedIds:config.subEquipKeys.map((_,i)=>nonNegativeInt(subEquippedIds?.[i])),subSlotsProvided:config.subEquipKeys.map((_,i)=>slotProvided?.[i]??(complete||subEquippedIds?.[i]!==undefined))}:{})};
}
export function parseCustomization(root) {
 if(!root||typeof root!=='object')return undefined;
 const src=root.player_customization;
 const categories={};
 for(const [key,config] of Object.entries(CUSTOMIZATION_KINDS)){
  const {equipKey}=config;
  const saved=src?.schemaVersion===1?src.categories?.[key]:null;
  if(Array.isArray(root.userItemList)||nonNegativeInt(root.userData?.[equipKey])!==null||config.subEquipKeys?.some(k=>Object.hasOwn(root.userData??{},k))){
   categories[key]=readCategory(root.userItemList,root.userData?.[equipKey],config,Array.isArray(root.userItemList),slotValues(root.userData,config));
  }else if(saved&&typeof saved==='object'){
   categories[key]=readCategory(saved.records,saved.equippedId,config,saved.complete===true&&Array.isArray(saved.records),saved.subEquippedIds,saved.subSlotsProvided);
  }
 }
 return Object.keys(categories).length?{schemaVersion:1,categories}:undefined;
}
// Existing active player/import model, not a second store. Different named imports never leak the prior player's collection.
export function mergeCustomization(previous,incoming,samePlayer){
 if(!samePlayer)return incoming;
 if(!previous)return incoming;
 if(!incoming)return previous;
 return {schemaVersion:1,categories:{...previous.categories,...Object.fromEntries(Object.entries(incoming.categories).map(([k,v])=>{
   const old=previous.categories[k];
   return [k,!v.complete&&old?.complete?{...old,equippedId:v.equippedId??old.equippedId,...(v.subEquippedIds?{subEquippedIds:v.subEquippedIds.map((id,i)=>v.subSlotsProvided?.[i]?id:old.subEquippedIds?.[i]??null)}: {})}:v];
 }))}};
}
export function collectionState(catalog,inventory){
 const owned=new Set((inventory?.records??[]).filter(r=>r.isValid===true&&r.stock>0).map(r=>r.itemId));
 const known=new Set(catalog.items.map(r=>r.id)),special=new Set((catalog.special??[]).map(r=>r.id));
 const equipped=inventory?.equippedId??null;
 const slots=[equipped,...(inventory?.subEquippedIds??[])];
 const complete=inventory?.complete===true;
 const eligible=catalog.items.filter(item=>item.collectible!==false&&item.collectible!==null);
 const count=eligible.filter(item=>owned.has(item.id)).length;
 const unknownEquipped=slots.filter(id=>id!==null&&!known.has(id)&&!special.has(id));
 const unknown=(inventory?.records??[]).filter(r=>!known.has(r.itemId)&&!special.has(r.itemId));
 return {complete,count,total:eligible.length,percent:eligible.length?count/eligible.length*100:0,equipped,slots,unknown,unknownEquipped,
  special:(inventory?.records??[]).filter(r=>special.has(r.itemId)),
  status(item){return item.id===null?'unmapped':owned.has(item.id)?'owned':item.collectible===false?'reference':item.collectible===null?'unverified':complete?'locked':'unknown';},
  equippedItem(item){return item.id!==null&&slots.includes(item.id);},
  equippedSlots(item){return slots.flatMap((id,i)=>id!==null&&id===item.id?[i]:[]);}};
}
export const COLLECTION_VERSIONS=['AMAZON','AMAZON PLUS','CRYSTAL','CRYSTAL PLUS','PARADISE','PARADISE LOST','NEW','NEW PLUS','SUN','SUN PLUS','LUMINOUS','LUMINOUS PLUS','VERSE','X-VERSE','X-VERSE-X','Mate','Mate PLUS'];
const normalize=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
export function filterCollection(catalog,model,{q='',status='',category='',version='',sort='id'}={}){
 const query=normalize(q);
 const rows=[...catalog.items,...(catalog.pending??[])].filter(i=>{
  const st=model.status(i);
  return (!query||[i.name,i.nameZh,i.cv,i.id,i.unlockMethod,i.category].some(v=>normalize(v).includes(query)))&&
  (!status||(status==='equipped'?model.equippedItem(i):st===status))&&(!category||i.category===category)&&(!version||i.version===version);
 });
 const id=i=>i.id??Number.MAX_SAFE_INTEGER;
 const versionIndex=i=>{const n=COLLECTION_VERSIONS.indexOf(i.version);return n===-1?999:n;};
 const statusIndex=i=>model.equippedItem(i)?0:({owned:1,locked:2,unmapped:3,unknown:4,reference:5,unverified:6}[model.status(i)]??5);
 return rows.sort((a,b)=>(sort==='version'?versionIndex(a)-versionIndex(b):sort==='status'?statusIndex(a)-statusIndex(b):sort==='rarity'?(a.style??999)-(b.style??999):sort==='image'?Number(!!b.image)-Number(!!a.image):0)||id(a)-id(b));
}

// Compact public title snapshot. Conditions are constrained to category rules
// documented by the wiki. Per-ID overrides are authoritative and may supplement it.
export function expandTrophyCatalog(data){
 const wiki='https://wikiwiki.jp/chunithmwiki/楽曲プレイ称号一覧';
 const summary='https://wikiwiki.jp/chunithmwiki/称号一覧上部';
 const items=data.rows.map(([id,name,style])=>{
  const [category,appearance]=data.styles[style]??['样式待核实','unknown'];
  let unlockMethod=null,source=[data.source];
  const diff={4:'EXPERT',6:'MASTER',8:'ULTIMA'}[style];
  if(diff){unlockMethod='「'+name+'」'+diff+' 达成 ALL JUSTICE';source.push(wiki);}
  else if(style===13||style===14){unlockMethod='对应原创角色 RANK '+(style===13?150:200);source.push(summary);}
  else if(style===21||style===22){unlockMethod='对应 KING of Performai CHUNITHM 部门'+(style===21?'进入全国决赛':'夺冠');source.push(summary);}
  else if(style===0&&id===0){unlockMethod='初始称号';}
  // Versions and individual requirements are deliberately not guessed.
  return {id,name,style,category,appearance,unlockMethod,source,...(data.overrides?.[id]??{})};
 });
 return {items,pending:[],special:data.special??[],snapshot:data.snapshot,sourceVersion:data.sourceVersion};
}
export function unmatchedCollectionRows(model,label){
 const ids=new Set(model.unknown.map(x=>x.itemId));
 const specials=new Set(model.special.map(x=>x.itemId));
 for(const id of model.slots??[])if(id!==null&&!specials.has(id)&&model.unknownEquipped?.includes(id))ids.add(id);
 return [...ids].sort((a,b)=>a-b).map(id=>({id,name:'未收录'+label+' #'+id,category:'未收录',appearance:'unknown',unmatched:true,source:[]}));
}

export const unmatchedTrophyRows=model=>unmatchedCollectionRows(model,'称号');

export function expandNameplateCatalog(data){
 const items=data.rows.map(([id,name])=>{const override=data.overrides?.[id]??{};return {id,name,image:data.imageTemplate.replace('{id}',String(id)),...override,source:[data.source,data.imageSource,...(override.conditionSource?[override.conditionSource]:[])]};});
 return {items,pending:data.pending??[],special:data.special??[],snapshot:data.snapshot};
}

export function expandFrameCatalog(data){
 return {items:data.items.map(item=>({...item,source:[data.source,data.mappingSource]})),pending:data.pending??[],special:data.special??[],snapshot:data.snapshot};
}

export function expandMapIconCatalog(data){
 return {items:data.items.map(item=>({...item,image:data.imageTemplate.replace('{id}',String(item.id))})),pending:data.pending??[],special:data.special??[],snapshot:data.snapshot};
}

export function expandStageCatalog(data){
 return {items:data.items,pending:data.pending??[],special:data.special??[],snapshot:data.snapshot};
}

export const AVATAR_SLOTS=Object.freeze(['衣服','头饰','脸饰','皮肤','手持物','前景','背饰']);
export const avatarSlotForId=id=>Number.isSafeInteger(id)&&id>=0?Math.floor(id/100000)%10:0;
export function expandAvatarCatalog(data){
 return {items:data.items.map(item=>({...item,category:AVATAR_SLOTS[item.slot-1]??'未分类'})),pending:(data.pending??[]).map(item=>({...item,category:AVATAR_SLOTS[item.slot-1]??'未分类'})),special:data.special??[],snapshot:data.snapshot};
}
export function avatarUnknownRows(model){
 return unmatchedCollectionRows(model,'企鹅装扮').map(x=>({...x,slot:avatarSlotForId(x.id),category:AVATAR_SLOTS[avatarSlotForId(x.id)-1]??'未分类'}));
}
