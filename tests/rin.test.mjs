import assert from 'node:assert/strict';
import {parseScores,sourceName} from '../docs/score-data.mjs';
const data={userData:{userName:'测试玩家'},userMusicDetailList:[],userPlaylogList:[
 {musicId:3,level:3,score:1009000,isAllJustice:false,isFullCombo:false},
 {musicId:3,level:3,score:1008000,isAllJustice:true,isFullCombo:true},
 {musicId:3,level:2,score:1000000,isAllJustice:false,isFullCombo:true}]};
const result=parseScores(data);
assert.equal(result.import_source,'rin');assert.equal(result.coverage,'partial');assert.equal(result.scores.length,2);
const mas=result.scores.find(s=>s.difficulty_index===3);
assert.equal(mas.score,1009000);assert.equal(mas.aj,true);assert.equal(mas.fc_including_aj,true);assert.equal(mas.play_count_known,false);
const best=parseScores({...data,userMusicDetailList:[{musicId:3,level:3,scoreMax:1009999,isAllJustice:true,isFullCombo:true,playCount:10}]});
assert.equal(best.coverage,'full');assert.equal(best.scores.length,1);assert.equal(best.scores[0].score,1009999);
assert.ok(sourceName(best.import_source).includes('Rin'));
assert.equal(parseScores({scores:result.scores,coverage:result.coverage}).coverage,'partial');
assert.throws(()=>parseScores({userPlaylogList:[{musicId:3,level:3,score:2000000}]}),/无效/);
console.log('Rin logs: max scores, independent flags, separate difficulties, partial scope and detail priority passed.');

const fullExport = parseScores({
 userMusicDetailList:[
  {musicId:3,level:3,scoreMax:980000,playCount:1},
  {musicId:4,level:3,scoreMax:990000,playCount:1},
  {musicId:5,level:3,scoreMax:970000,playCount:3},
 ],
 userPlaylogList:[
  {musicId:3,level:3,score:980000,isClear:false,playerRating:1610,userPlayDate:'2026-11-24T00:05:00+09:00'},
  {musicId:4,level:3,score:990000,isClear:true,playerRating:1611,userPlayDate:'2026-11-24T00:10:00+09:00'},
  {musicId:5,level:3,score:970000,isClear:false,userPlayDate:'2026-11-24T00:15:00+09:00'},
 ],
});
assert.deepEqual(fullExport.scores.map(s=>s.clear),['failed','clear',undefined]);
assert.equal(fullExport.playlogs.length,3);
assert.equal(fullExport.playlogs[0].played_at,'2026-11-24T00:05:00+09:00');
assert.equal(fullExport.playlogs[0].rating,16.1);
assert.deepEqual(parseScores(JSON.parse(JSON.stringify(fullExport))).playlogs,fullExport.playlogs);
const {mergePlaylogs}=await import('../docs/playlog-data.mjs');
assert.equal(mergePlaylogs(fullExport.playlogs,fullExport.playlogs).length,3);
