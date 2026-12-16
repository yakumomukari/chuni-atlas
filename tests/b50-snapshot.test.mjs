import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildBestLists} from '../docs/best-lists.mjs';
import {serializeB50,deserializeB50} from '../docs/b50-snapshot.mjs';
const charts=Array.from({length:90},(_,i)=>({songId:String(i),difficultyIndex:3,title:'Track '+i,constant:14.9,version:i<45?'Mate':'Mate PLUS'}));
const scores=charts.map((c,i)=>({music_id:+c.songId,difficulty_index:3,score:1009000-i,aj:true,private:'never send'}));
test('reserves start after fixed cutoffs and do not affect the B50',()=>{
 const r=buildBestLists(charts,scores,'Mate PLUS');
 assert.equal(r.b30Reserve.length,15);assert.equal(r.n20Reserve.length,15);
 assert.equal(r.b30Reserve[0].chart.songId,'30');assert.equal(r.n20Reserve[0].chart.songId,'65');
 assert.equal(r.rating,17.05);
});
test('snapshot round-trips displayed rating, contains only ranked data and defaults to anonymous',()=>{
 const r=buildBestLists(charts,scores,'Mate PLUS'),p=serializeB50(r,'Mate PLUS','');
 assert.deepEqual(Object.keys(p),['v','version','alias','b','n']);
 assert.deepEqual(Object.keys(p.b[0]),['id','d','t','v','c','s','fc','aj','ajc']);
 assert.equal(p.b.length,30);assert.equal(p.n.length,20);
 const received=deserializeB50(JSON.parse(JSON.stringify(p)));
 assert.equal(received.player,'匿名玩家');assert.equal(received.result.rating,r.rating);
 assert.equal(received.result.b30Average,r.b30Average);assert.equal(received.result.n20Average,r.n20Average);
 assert.equal(received.result.b30[0].record.aj,true);
 p.n[0].s=1010001;assert.throws(()=>deserializeB50(p));
});
