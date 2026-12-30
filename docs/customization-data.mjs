// Only collection fields, never raw user identifiers or unrelated inventory.
const nonNegativeInt=value=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:null;
export const CUSTOMIZATION_KINDS={systemVoice:{itemKind:9,equipKey:'voiceId'}};
function readCategory(records,equippedId,itemKind,complete) {
 const clean=(Array.isArray(records)?records:[]).filter(r=>r&&r.itemKind===itemKind&&nonNegativeInt(r.itemId)!==null)
  .map(r=>({itemKind,itemId:r.itemId,isValid:r.isValid===true,stock:nonNegativeInt(r.stock)}));
 // Preserve unknown IDs and invalid entries, do not count them as owned.
 return {complete:complete===true, equippedId:nonNegativeInt(equippedId),records:clean};
}
export function parseCustomization(root) {
 if(!root||typeof root!=='object')return undefined;
 const src=root.player_customization;
 const categories={};
 for(const [key,{itemKind,equipKey}] of Object.entries(CUSTOMIZATION_KINDS)){
  const saved=src?.schemaVersion===1?src.categories?.[key]:null;
  if(Array.isArray(root.userItemList)||nonNegativeInt(root.userData?.[equipKey])!==null){
   categories[key]=readCategory(root.userItemList,root.userData?.[equipKey],itemKind,Array.isArray(root.userItemList));
  }else if(saved&&typeof saved==='object'){
   categories[key]=readCategory(saved.records,saved.equippedId,itemKind,saved.complete===true&&Array.isArray(saved.records));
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
   return [k,!v.complete&&old?.complete?{...old,equippedId:v.equippedId??old.equippedId}:v];
 }))}};
}
export function collectionState(catalog,inventory){
 const owned=new Set((inventory?.records??[]).filter(r=>r.isValid===true&&r.stock>0).map(r=>r.itemId));
 const known=new Set(catalog.items.map(r=>r.id)),special=new Set((catalog.special??[]).map(r=>r.id));
 const equipped=inventory?.equippedId??null;
 const complete=inventory?.complete===true;
 const count=[...known].filter(id=>owned.has(id)).length;
 const unknown=(inventory?.records??[]).filter(r=>!known.has(r.itemId)&&!special.has(r.itemId));
 return {complete,count,total:known.size,percent:known.size?count/known.size*100:0,equipped,unknown,
  special:(inventory?.records??[]).filter(r=>special.has(r.itemId)),
  status(item){return item.id===null?'unmapped':owned.has(item.id)?'owned':complete?'locked':'unknown';},
  equippedItem(item){return item.id!==null&&item.id===equipped;}};
}
export const COLLECTION_VERSIONS=['AMAZON','AMAZON PLUS','CRYSTAL','CRYSTAL PLUS','PARADISE','PARADISE LOST','NEW','NEW PLUS','SUN','SUN PLUS','LUMINOUS','LUMINOUS PLUS','VERSE','X-VERSE','X-VERSE-X','Mate','Mate PLUS'];
const normalize=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
export function filterCollection(catalog,model,{q='',status='',category='',version='',sort='id'}={}){
 const query=normalize(q);
 const rows=[...catalog.items,...(catalog.pending??[])].filter(i=>{
  const st=model.status(i);
  return (!query||[i.name,i.nameZh,i.cv,i.id].some(v=>normalize(v).includes(query)))&&
  (!status||st===status)&&(!category||i.category===category)&&(!version||i.version===version);
 });
 const id=i=>i.id??Number.MAX_SAFE_INTEGER;
 const versionIndex=i=>{const n=COLLECTION_VERSIONS.indexOf(i.version);return n===-1?999:n;};
 const statusIndex=i=>model.equippedItem(i)?0:({owned:1,locked:2,unmapped:3,unknown:4}[model.status(i)]??5);
 return rows.sort((a,b)=>(sort==='version'?versionIndex(a)-versionIndex(b):sort==='status'?statusIndex(a)-statusIndex(b):0)||id(a)-id(b));
}
