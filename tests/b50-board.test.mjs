import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildBestLists} from '../docs/best-lists.mjs';
const charts=Array.from({length:90},(_,i)=>({songId:String(i),difficultyIndex:3,title:'Track '+i,constant:14.9,version:i<45?'Mate':'Mate PLUS'}));
const scores=charts.map((c,i)=>({music_id:+c.songId,difficulty_index:3,score:1009000-i,aj:true,private:'never send'}));
test('reserves start after fixed cutoffs and do not affect the B50',()=>{
 const r=buildBestLists(charts,scores,'Mate PLUS');
 assert.equal(r.b30Reserve.length,15);assert.equal(r.n20Reserve.length,15);
 assert.equal(r.b30Reserve[0].chart.songId,'30');assert.equal(r.n20Reserve[0].chart.songId,'65');
 assert.equal(r.rating,17.05);
});
