import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {groupSongs,songMatch} from '../docs/songs-view.mjs';
import {buildLibrarySearch,normalizeSearch} from '../docs/library-search.mjs';
const read=rel=>JSON.parse(readFileSync(new URL(rel,import.meta.url)));
test('song groups are unique, preserve all chart rows and sort WE last',()=>{
 const {charts}=read('../docs/catalog.json');
 const songs=groupSongs(charts);
 assert.equal(new Set(songs.map(s=>s.id)).size,songs.length);
 assert.equal(songs.flatMap(s=>s.charts).length,charts.length);
 assert.equal(new Set(songs.flatMap(s=>s.charts)).size,charts.length);
 assert.deepEqual(songs.find(s=>s.id==='159').charts.map(c=>[c.songId,c.difficultyIndex]),
 [['159',0],['159',1],['159',2],['159',3],['159',4],['8292',5]]);
 assert.ok(songs.some(s=>s.charts.filter(c=>c.difficultyIndex===5).length>1));
});
test('WE with ambiguous canonical matches and no verified mapping is kept separate',()=>{
 const basis={title:'Same',artist:'Artist',jacket:'https://example.test/a.jpg'};
 const groups=groupSongs([{...basis,songId:1,difficultyIndex:0},{...basis,songId:2,difficultyIndex:0},
 {...basis,songId:3000,difficulty:'WORLDS_END',difficultyIndex:5}]);
 assert.equal(groups.length,3);
});
test('song title or alias does not highlight, difficulty-only alias does',()=>{
 const {charts}=read('../docs/catalog.json'), aliases=read('../docs/data/aliases.json');
 const song=groupSongs(charts).find(s=>s.id==='159');
 const index=buildLibrarySearch(charts,aliases);
 const match=q=>songMatch(song,index,aliases,normalizeSearch(q));
 assert.equal(match('nothing'),null);
 for(const term of ['圣诞歌','ジングルベル',' Jingle Bells ','8292'])assert.equal(match(term).highlight.size,0);
 assert.deepEqual([...match('黑 圣诞').highlight].map(c=>c.difficulty),['ULTIMA']);
});

test('extracted title terms and translations are song-wide, not difficulty highlights',()=>{
 const charts=[{songId:'101',title:'夜に駆ける',difficulty:'MASTER',difficultyIndex:3},
  {songId:'101',title:'夜に駆ける',difficulty:'EXPERT',difficultyIndex:2}];
 const aliases={101:{searchTerms:['奔向夜晚'],charts:{MASTER:['只看紫']}}};
 const [song]=groupSongs(charts);
 const index=buildLibrarySearch(charts,aliases);
 for(const query of ['夜驱','奔向夜晚']) assert.equal(songMatch(song,index,aliases,query)?.highlight.size,0);
 assert.equal(songMatch(song,index,aliases,'只看紫')?.highlight.size,1);
});
