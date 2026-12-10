import assert from 'node:assert/strict';
import {parseScores,mergeScores,changesBetween} from '../docs/score-data.mjs';
const old={music_id:7,difficulty_index:3,score:1008000,aj:false,fc_including_aj:true,play_count:5};
const incoming=parseScores({userData:{userName:'mukari'},userMusicDetailList:[{musicId:7,level:3,scoreMax:999999,isAllJustice:true,isFullCombo:false,playCount:2},{musicId:7,level:2,scoreMax:1000000,isAllJustice:false,isFullCombo:false,playCount:1}]});
const merged=mergeScores([old],incoming.scores);
assert.equal(merged.length,2);
const best=merged.find(s=>s.difficulty_index===3);
assert.equal(best.score,1008000);assert.equal(best.aj,true);assert.equal(best.fc_including_aj,true);assert.equal(best.play_count,5);
assert.deepEqual(mergeScores(merged,incoming.scores),merged);
assert.deepEqual(changesBetween([old],merged),{added:1,improved:0,newFC:0,newAJ:1,removed:0});
assert.equal(parseScores({scores:merged}).scores.length,2);
assert.throws(()=>parseScores({userMusicDetailList:[]}),/没有成绩/);
assert.throws(()=>parseScores({scores:[{...old,score:1010001}]}),/无效/);
assert.throws(()=>parseScores({scores:[{...old,aj:'false'}]}),/布尔值/);
assert.throws(()=>parseScores({scores:[old,{...old,difficulty_index:8}]}),/无效/);
assert.equal(parseScores({scores:[old,{...old,score:1009000}]}).scores[0].score,1009000);
assert.equal(changesBetween(merged,[old]).removed,1);
console.log('Score import validation, independent flag merging, repeat import and replacement checks passed.');

const muNetProfile=parseScores({
 userData:{userName:'Test',level:41,playerRating:1667,trophyId:10321},
 userMusicDetailList:[{musicId:7,level:3,scoreMax:1009000}],
});
assert.deepEqual(muNetProfile.player_profile,{level:41,rating:16.67});
assert.deepEqual(parseScores(JSON.parse(JSON.stringify(muNetProfile))).player_profile,muNetProfile.player_profile);
const namedTrophy=parseScores({
 userData:{userName:'Test',trophyName:'Sample Title',trophyId:10321},
 userMusicDetailList:[{musicId:7,level:3,scoreMax:1009000}],
});
assert.deepEqual(namedTrophy.player_profile,{title:'Sample Title'});
