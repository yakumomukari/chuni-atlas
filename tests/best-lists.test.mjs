import assert from 'node:assert/strict';
import {buildBestLists} from '../docs/best-lists.mjs';
const charts=[],scores=[];
for(let i=0;i<65;i++){
 charts.push({songId:String(i),difficultyIndex:3,constant:14.9,version:i<40?'X-VERSE-X':'Mate'});
 scores.push({music_id:i,difficulty_index:3,score:1009000});
}
let result=buildBestLists(charts,scores,'Mate');
assert.equal(result.b30.length,30);assert.equal(result.n20.length,20);assert.equal(result.rating,17.05);
assert.equal(new Set([...result.b30,...result.n20].map(x=>x.chart.songId)).size,50);
assert.equal(buildBestLists(charts,[], 'Mate').rating,0);
result=buildBestLists(charts,[scores[0],scores[0]],'Mate');assert.equal(result.b30.length,1);assert.equal(result.rating,0.34);
result=buildBestLists(charts,scores,'X-VERSE-X');assert.equal(result.n20.length,20);assert.equal(result.b30.length,0);assert.equal(result.laterVersion,25);
result=buildBestLists([{songId:'90',difficultyIndex:0,constant:null,version:'Mate'}],[{music_id:90,difficulty_index:0,score:1007500},{music_id:99,difficulty_index:3,score:1007500},{music_id:1,difficulty_index:5,score:1007500}],'Mate');
assert.equal(result.missingConstant,1);assert.equal(result.unmatched,1);assert.equal(result.worldsEnd,1);assert.equal(result.rating,0);
console.log('B30/N20 partition, caps, fixed denominators, deduplication and exclusions passed.');

const {presentBestCard,presentChartCard} = await import('../docs/best-card.mjs');
const {parseScores} = await import('../docs/score-data.mjs');
const chart = {...charts[0], title:'Best chart', difficulty:'MASTER'};
const records = parseScores({scores:[
  {id:0,level_index:3,score:1009000,clear:'failed'},
  {id:0,level_index:3,score:1008000,clear:'hard',full_combo:'alljustice'},
]}).scores;
const [best] = buildBestLists([chart], records, 'Mate').b30;
assert.equal(best.record.clear,'hard');
assert.equal(best.record.aj,true);
const card = presentBestCard(best,1);
assert.equal(card.score,'1,009,000');
assert.equal(card.grade.label,'SSS+');
assert.equal(card.status.label,'ALL JUSTICE');
for (const [record, label] of [
  [undefined,'CLEAR'],
  [{},'CLEAR'],
  [{clear:'failed'},'FAILED'],
  [{clear:'clear'},'CLEAR'],
  [{fc_including_aj:true,clear:'clear'},'FULL COMBO'],
  [{ajc:true,aj:true,clear:'clear'},'AJC'],
]) {
  assert.equal(presentBestCard({...best,record},1).status.label,label);
}

const goldGrades = [1005000,1000000,990000,975000,950000,0].map(score =>
  presentBestCard({...best,score},1).grade);
assert.equal(goldGrades[0].label,'SS+');
for (const grade of goldGrades) assert.equal(grade.border,'#ac740e');
for (const score of [1007500,1009000]) {
  assert.notEqual(presentBestCard({...best,score},1).grade.border,goldGrades[0].border);
}

const unplayed = presentChartCard({chart:{...chart,constant:null,level:'14+'}},'Mate');
assert.equal(unplayed.score,'------');
assert.equal(unplayed.difficulty,'MASTER 14+');
assert.equal(unplayed.status,null);
assert.equal(unplayed.grade,null);
const worldsEnd = presentChartCard({
  chart:{...chart,difficulty:'WORLDS_END',difficultyIndex:5,constant:null,stars:4},
  record:{clear:'failed'},score:0,
},'Mate');
assert.equal(worldsEnd.difficulty,'WORLD’S END ☆4');
assert.equal(worldsEnd.rating,'');
assert.equal(worldsEnd.score,'0');
assert.equal(worldsEnd.status.label,'FAILED');

const fullCombo = presentBestCard({...best,score:1007500,record:{fc_including_aj:true}},1);
const clear = presentBestCard({...best,score:1007500,record:{clear:'clear'}},1);
assert.deepEqual(fullCombo.status,{...fullCombo.grade,label:'FULL COMBO'});
assert.notEqual(fullCombo.status.start,clear.status.start);

// A half-cent is retained at each aggregate level, including with zero-filled slots.
const tieCase = buildBestLists(
  [{songId:'1',difficultyIndex:3,constant:12.7,version:'X-VERSE-X'}],
  [{music_id:1,difficulty_index:3,score:976250}],'Mate');
assert.equal(tieCase.b30[0].rating,12.75);
assert.equal(tieCase.rating,0.26); // 12.75 / 50 = 0.255
assert.equal(tieCase.b30Average,0.43); // 12.75 / 30 = 0.425
const newTie = buildBestLists(
  [{songId:'2',difficultyIndex:3,constant:12.7,version:'Mate'}],
  [{music_id:2,difficulty_index:3,score:975000}],'Mate');
assert.equal(newTie.n20Average,0.64); // 12.70 / 20 = 0.635
