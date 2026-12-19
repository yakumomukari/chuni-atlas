import assert from 'node:assert/strict';
import { buildBestLists, makePushProjection } from '../docs/best-lists.mjs';

const chart=(id,extra={})=>({songId:String(id),difficultyIndex:3,version:'VERSE',constant:14,playable:true,...extra});
const score=(c,value)=>({music_id:Number(c.songId),difficulty_index:c.difficultyIndex,score:value});
const seed=Array.from({length:60},(_,i)=>chart(i+1));
const late=chart(99), early=chart(0), blocked=chart(100,{constant:12});
const newCards=Array.from({length:25},(_,i)=>chart(200+i,{version:'Mate PLUS',constant:14.5}));
const candidates=[...seed,late,early,blocked,...newCards];
const saved=[...seed.map(c=>score(c,1009000)),...newCards.map(c=>score(c,1008500))];
const before=JSON.stringify(saved);
let p=makePushProjection(candidates,saved,'Mate PLUS',late);
assert.equal(p.pool,'B30');
assert.deepEqual(p.project(1009000),{rank:61,limit:30,minScore:1009001,poolDelta:0,totalDelta:0,PBProtected:false});
assert.equal(p.project(1009001).rank,1);
assert.equal(makePushProjection(candidates,saved,'Mate PLUS',early).project(1008999).minScore,1009000);
assert.equal(makePushProjection(candidates,saved,'Mate PLUS',blocked).project(1010000).minScore,null);

const incumbent=seed[4];
p=makePushProjection(candidates,saved,'Mate PLUS',incumbent);
let result=p.project(900000);
assert.equal(result.rank,60);
assert.equal(result.PBProtected,true);
assert.equal(result.poolDelta,0);
assert.equal(result.totalDelta,0);
assert.equal(result.minScore,1009000);

const fresh=newCards.at(-1);
p=makePushProjection(candidates,saved,'Mate PLUS',fresh);
assert.equal(p.pool,'N20');
assert.equal(p.project(1008500).rank,25);
assert.equal(p.project(1008500).minScore,1008501);
result=p.project(1010000);
const orig=buildBestLists(candidates,saved,'Mate PLUS');
const next=buildBestLists(candidates,[...saved,score(fresh,1010000)],'Mate PLUS');
assert.equal(result.poolDelta,+(next.n20Average-orig.n20Average).toFixed(2));
assert.equal(result.totalDelta,+(next.rating-orig.rating).toFixed(2));
assert.equal(JSON.stringify(saved),before);

const mate=chart(300,{version:'Mate',constant:14.5,mateConstant:13.9});
assert.equal(makePushProjection([mate],[],'Mate',mate).constant,13.9);
assert.equal(makePushProjection([mate],[],'Mate',mate).pool,'N20');
assert.equal(makePushProjection([mate],[],'Mate PLUS',mate).pool,'B30');
assert.equal(makePushProjection([mate],[],'Mate PLUS',mate).project(1010000).poolDelta,.56);
assert.equal(makePushProjection([mate],[],'Mate PLUS',mate).project(1010000).totalDelta,.33);
for(const c of [
  chart(301,{version:'Mate PLUS'}),
  chart(302,{constant:14,mateConstant:null}),
  chart(303,{difficultyIndex:5}),
]){
  const invalid=makePushProjection([c],[],'Mate',c);
  assert.equal(invalid.project,null);
  assert.ok(invalid.reason);
}
const retired=chart(304,{version:'Mate',playable:false,mateConstant:13.5});
assert.equal(makePushProjection([retired],[],'Mate PLUS',retired).project,null);
assert.equal(makePushProjection([retired],[],'Mate',retired).project(0).rank,1);
assert.equal(makePushProjection([],[],'Mate',mate).project,null);
console.log('Full-pool ranks, exact tie thresholds, PB protection, true rounded gains and version exclusions passed.');
