import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {isUnachieved,matchesAchievement,validAchievement} from '../docs/library-achievement.mjs';
import {buildLibrarySearch,loadAliases,matchLibrarySearch,normalizeSearch} from '../docs/library-search.mjs';

test('all score boundaries and unplayed behavior',()=>{
 for(const [key,min] of [['s',975000],['sss',1007500],['sss+',1009000]]){
  assert.equal(matchesAchievement({score:min},key),true);
  assert.equal(matchesAchievement({score:min-1},key),false);
  assert.equal(matchesAchievement({score:min},'not-'+key),false);
  assert.equal(matchesAchievement({score:min-1},'not-'+key,true),true);
  assert.equal(matchesAchievement(null,'not-'+key),true);
  assert.equal(matchesAchievement(null,'not-'+key,true),false);
 }
 assert.equal(matchesAchievement({score:0},'played'),true);
 assert.equal(matchesAchievement({score:0},'unplayed'),false);
 assert.equal(matchesAchievement(null,'unplayed'),true);
 assert.equal(matchesAchievement(null,''),true);
 assert.equal(isUnachieved('not-typo'),false);
 assert.equal(validAchievement('__proto__'),false);
});
test('committed play flags only, with AJC → AJ → FC',()=>{
 for(const [record,fc,aj] of [
  [null,false,false],[{score:1010000},false,false],
  [{score:900000,fc_including_aj:true},true,false],[{aj:true},true,true],[{ajc:true},true,true],
 ]){
  assert.equal(matchesAchievement(record,'fc'),fc);
  assert.equal(matchesAchievement(record,'aj'),aj);
  assert.equal(matchesAchievement(record,'not-fc'),!fc);
  assert.equal(matchesAchievement(record,'not-aj'),!aj);
 }
 assert.equal(matchesAchievement(null,'not-fc',true),false);
 assert.equal(matchesAchievement(null,'not-aj',true),false);
});
test('canonical title, artist and ID; song vs difficulty aliases, Unicode and multiple hits',()=>{
 const aliases=JSON.parse(readFileSync(new URL('../docs/data/aliases.json',import.meta.url)));
 const catalog=JSON.parse(readFileSync(new URL('../docs/catalog.json',import.meta.url)));
 const charts=catalog.charts.filter(c=>c.title==='ジングルベル');
 const index=buildLibrarySearch(charts,aliases);
 const results=q=>charts.filter(c=>matchLibrarySearch(index.get(c),normalizeSearch(q)));
 assert.equal(charts.length,6);
 assert.equal(results('ｼﾞﾝｸﾞﾙﾍﾞﾙ').length,charts.length);
 assert.equal(results('ＪＩＮＧＬＥ　 B e l l s').length,charts.length);
 assert.equal(results('圣诞歌').length,charts.length);
 assert.equal(results('sEga  Sound Unit').length,charts.length);
 assert.equal(results(' １５９ ').length,5);
 assert.deepEqual(results('黑 圣'),charts.filter(c=>c.difficulty==='ULTIMA'));
 const ultima=results('黑圣诞')[0];
 assert.equal(matchLibrarySearch(index.get(ultima),normalizeSearch('黑圣诞')).alias,'黑圣诞');
 assert.equal(matchLibrarySearch(index.get(ultima),normalizeSearch('ジングルベル')).alias,'');
 const artificial=[{title:'A',songId:10,difficulty:'MASTER'},{title:'B',songId:11,difficulty:'MASTER'}];
 const both=buildLibrarySearch(artificial,{10:{aliases:['same',' SAME ']},11:{aliases:['same']}});
 assert.equal(artificial.filter(c=>matchLibrarySearch(both.get(c),'same')).length,2);
 assert.equal(both.get(artificial[0]).aliases.length,1);
});
test('unavailable or malformed aliases never break canonical search',async()=>{
 for(const request of [async()=>{throw Error('network');},async()=>({ok:false}),async()=>({ok:true,json:async()=>[]})]){
  const c={songId:'159',title:'ジングルベル',difficulty:'ULTIMA'};
  const data=await loadAliases(request);
  assert.deepEqual(data,{});
  assert.equal(matchLibrarySearch(buildLibrarySearch([c],data).get(c),'ジングルベル').alias,'');
 }
});

test('title-derived Han, simplified forms, punctuation and translations are searchable but not aliases',()=>{
 const catalog=JSON.parse(readFileSync(new URL('../docs/catalog.json',import.meta.url)));
 const aliases=JSON.parse(readFileSync(new URL('../docs/data/aliases.json',import.meta.url)));
 const charts=catalog.charts.filter(c=>c.playable);
 const index=buildLibrarySearch(charts,aliases);
 const matches=q=>charts.filter(c=>matchLibrarySearch(index.get(c),normalizeSearch(q)));
 for(const [q,id] of [['六兆年一夜物语','47'],['千本樱','18'],['黑涂世界宛书简','2748'],['bbkkbkk','3'],['奔向夜晚','2010'],['所以我放弃了音乐','1002']]){
  const hits=matches(q);
  assert(hits.some(c=>c.songId===id),q);
  assert(hits.every(c=>matchLibrarySearch(index.get(c),normalizeSearch(q)).alias===''),q);
 }
 for(const [q,id] of [['泡沫世界','2427'],['特大','2035']]){
  const hits=matches(q);
  assert(hits.length>0 && hits.every(c=>c.songId===id),q);
 }
 const christmas=matches('黑圣诞');
 assert.equal(christmas.length,1);
 assert.equal(christmas[0].difficulty,'ULTIMA');
 const numeric={title:'12★34',songId:'98765',difficulty:'MASTER'};
 assert.equal(matchLibrarySearch(buildLibrarySearch([numeric]).get(numeric),'1234'),null);
});
