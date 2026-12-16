import {calculateRating,roundRatingCents} from './rating.mjs';
import {VERSIONS} from './best-lists.mjs';

const modes=['BASIC','ADVANCED','EXPERT','MASTER','ULTIMA'];
const clipped=(s,n)=>typeof s==='string'?s.trim().slice(0,n):'';
const bool=x=>x===true;

export function serializeB50(result,version,alias){
 const row=({chart,score,record={}})=>({
  id:Number(chart.songId),d:chart.difficultyIndex,t:clipped(chart.title,180),v:chart.version,
  c:Math.round(chart.constant*10),s:score,fc:bool(record.fc_including_aj),aj:bool(record.aj),ajc:bool(record.ajc),
 });
 return {v:1,version,alias:clipped(alias,40),b:result.b30.map(row),n:result.n20.map(row)};
}

export function deserializeB50(p){
 if(p?.v!==1||!VERSIONS.includes(p.version)||!Array.isArray(p.b)||!Array.isArray(p.n)||p.b.length>30||p.n.length>20||!p.b.length&&!p.n.length)throw Error('无效的 B50 快照');
 const seen=new Set(), vi=VERSIONS.indexOf(p.version);
 const parse=(rows,fresh)=>rows.map(x=>{
  const key=x?.id+':'+x?.d, i=VERSIONS.indexOf(x?.v);
  if(seen.has(key)||!Number.isSafeInteger(x?.id)||x.id<0||!Number.isInteger(x.d)||!modes[x.d]||
   !clipped(x.t,180)||i<0||(fresh?i!==vi:i>=vi)||!Number.isInteger(x.c)||
   !Number.isInteger(x.s))throw Error('无效的快照谱面');
  seen.add(key);
  const constant=x.c/10,rating=calculateRating(constant,x.s);
  return {chart:{songId:x.id,difficultyIndex:x.d,difficulty:modes[x.d],title:clipped(x.t,180),version:x.v,constant,snapshotJacket:true},
   score:x.s,rating,record:{fc_including_aj:bool(x.fc),aj:bool(x.aj),ajc:bool(x.ajc)}};
 });
 const b30=parse(p.b,false),n20=parse(p.n,true);
 const cents=list=>list.reduce((acc,x)=>acc+Math.round(x.rating*100),0),b=cents(b30),n=cents(n20);
 return {player:clipped(p.alias,40)||'匿名玩家',version:p.version,result:{b30,n20,
  rating:roundRatingCents(b+n,50)/100,b30Average:roundRatingCents(b,30)/100,n20Average:roundRatingCents(n,20)/100}};
}
