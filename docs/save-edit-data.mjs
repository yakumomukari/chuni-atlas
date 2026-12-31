// The editor never serializes the score document. It locates the registered numeric
// fields in the original JSON and patches only those token spans.
export const EQUIP_FIELDS=Object.freeze([
 {key:'voiceId',label:'系统语音',category:'systemVoice',kinds:[9],allowEmpty:false},
 {key:'trophyId',label:'主称号',category:'trophy',kinds:[3],allowEmpty:false},
 {key:'trophyIdSub1',label:'副称号 1',category:'trophy',kinds:[3,4],allowEmpty:true},
 {key:'trophyIdSub2',label:'副称号 2',category:'trophy',kinds:[3,5],allowEmpty:true},
 {key:'nameplateId',label:'名牌',category:'namePlate',kinds:[1],allowEmpty:false},
 {key:'frameId',label:'头像框',category:'frame',kinds:[2],allowEmpty:false},
 {key:'mapIconId',label:'地图图标',category:'mapIcon',kinds:[8],allowEmpty:false},
 {key:'stageId',label:'舞台背景',category:'stage',kinds:[13],allowEmpty:false},
 ...['Wear','Head','Face','Skin','Item','Front','Back'].map((key,i)=>({key:'avatar'+key,label:['衣服','头饰','脸饰','皮肤','手持物','前景','背饰'][i],category:'avatar',kinds:[11],avatarSlot:i+1,allowEmpty:false}))
].map(Object.freeze));
const isRecord=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const int=x=>typeof x==='number'&&Number.isSafeInteger(x);
const ws=(s,i)=>{while(/[\t\n\r ]/.test(s[i]??'')&&i<s.length)i++;return i;};
function stringEnd(s,i){
 if(s[i]!=='"')throw Error('不是 JSON 字符串');
 for(let j=i+1;j<s.length;j++){
  if(s[j]==='\\'){j++;continue;}
  if(s[j]==='"')return j+1;
 }
 throw Error('JSON 字符串未结束');
}
function valueEnd(s,i){
 if(s[i]==='"')return stringEnd(s,i);
 if(s[i]==='{'||s[i]==='['){
  const stack=[s[i]==='{'?'}':']'];
  for(let j=i+1;j<s.length;j++){
   const ch=s[j];if(ch==='"'){j=stringEnd(s,j)-1;continue;}
   if(ch==='{'||ch==='[')stack.push(ch==='{'?'}':']');
   else if(ch===stack.at(-1)){stack.pop();if(!stack.length)return j+1;}
  }
  throw Error('JSON 对象未结束');
 }
 let j=i;while(j<s.length&&!/[\t\n\r ,}\]]/.test(s[j]))j++;
 return j;
}
function members(s,start){
 let i=ws(s,start);if(s[i]!=='{')throw Error('存档结构不正确');
 const result=new Map();i=ws(s,i+1);
 while(s[i]!=='}'){
  const end=stringEnd(s,i),key=JSON.parse(s.slice(i,end));
  i=ws(s,end);if(s[i]!==':')throw Error('JSON 对象无效');
  const a=ws(s,i+1),b=valueEnd(s,a);
  if(result.has(key))throw Error('存档含重复字段，无法安全修改');
  result.set(key,{start:a,end:b});
  i=ws(s,b);if(s[i]==='}')break;
  if(s[i]!==',')throw Error('JSON 对象无效');
  i=ws(s,i+1);
 }
 return result;
}
export function openSave(raw){
 if(typeof raw!=='string')throw Error('请选择完整 MuNET JSON 文件');
 const bom=raw.charCodeAt(0)===0xfeff?1:0;
 let doc;
 try{doc=JSON.parse(raw.slice(bom));}catch{throw Error('文件不是有效的 JSON');}
 if(!isRecord(doc)||!isRecord(doc.userData)||!Array.isArray(doc.userItemList)||!Array.isArray(doc.userMusicDetailList))throw Error('需要 MuNET 完整原始存档（不是 Atlas 成绩备份）');
 const root=members(raw,bom),userData=root.get('userData');
 if(!userData)throw Error('未找到 userData');
 const userFields=members(raw,userData.start);
 const fields={};
 for(const f of EQUIP_FIELDS){
  const span=userFields.get(f.key),value=doc.userData[f.key];
  const editable=!!span&&int(value)&&(value>=0||(f.allowEmpty&&value===-1))&&/^-?\d+$/.test(raw.slice(span.start,span.end));
  if(span&&!editable)throw Error('装备字段 '+f.key+' 格式不受支持，已停止修改');
  const ids=new Set(doc.userItemList.filter(r=>isRecord(r)&&f.kinds.includes(r.itemKind)&&r.isValid===true&&int(r.stock)&&r.stock>0&&int(r.itemId)&&r.itemId>=0&&(!f.avatarSlot||(Math.floor(r.itemId/100000)%10===f.avatarSlot&&Math.floor(r.itemId/1000000)!==9))).map(r=>r.itemId));
  if(f.allowEmpty)ids.add(-1);
  fields[f.key]={...f,editable,original:editable?value:null,span:editable?span:null,ids};
 }
 if(!Object.values(fields).some(f=>f.editable))throw Error('存档缺少可修改的装扮装备字段');
 return {raw,fields};
}
export function draftValues(save){return Object.fromEntries(Object.values(save.fields).filter(f=>f.editable).map(f=>[f.key,f.original]));}
export function listEquipChoices(save,key,catalog,q='',page=1,limit=72){
 const field=save?.fields?.[key];if(!field?.editable)return {rows:[],count:0,page:1,pages:1};
 const known=new Map([...(catalog?.items??[]),...(catalog?.special??[])].filter(x=>int(x.id)).map(x=>[x.id,x]));
 const norm=x=>String(x??'').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
 const term=norm(q);
 const rows=[...field.ids].map(id=>{
  if(id===-1)return {id,name:'不装备',category:'空槽'};
  const match=known.get(id);return match?match:{id,name:'未收录 #'+id,category:'未收录',unmatched:true};
 }).filter(row=>!term||[row.id,row.name,row.nameZh,row.cv,row.category].some(x=>norm(x).includes(term))).sort((a,b)=>a.id-b.id);
 const pages=Math.max(1,Math.ceil(rows.length/limit)),p=Math.max(1,Math.min(pages,page));
 return {rows:rows.slice((p-1)*limit,p*limit),count:rows.length,page:p,pages};
}
export function patchSave(save,draft){
 if(!isRecord(draft))throw Error('修改数据无效');
 const changes=[];
 for(const [key,value] of Object.entries(draft)){
  const field=Object.hasOwn(save.fields,key)?save.fields[key]:null;
  if(!field?.editable||!int(value))throw Error('不允许修改字段 '+key);
  if(value===field.original)continue;
  if(!field.ids.has(value))throw Error(field.label+' 未持有该编号，不能装备');
  changes.push({key,before:field.original,after:value,...field.span});
 }
 let text=save.raw;
 // Patch back-to-front so all offsets stay relative to the input file.
 for(const {start,end,after} of changes.sort((a,b)=>b.start-a.start)){
  text=text.slice(0,start)+String(after)+text.slice(end);
 }
 return {text,changes:changes.map(({key,before,after})=>({key,before,after}))};
}
