import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseScores} from '../docs/score-data.mjs';
import {parseCustomization,mergeCustomization,collectionState,filterCollection} from '../docs/customization-data.mjs';
import {planSync} from '../docs/sync-data.mjs';
const catalog=JSON.parse(fs.readFileSync(new URL('../docs/data/system-voices.json',import.meta.url))).categories.systemVoice;
const score={musicId:3,level:3,scoreMax:1009000,playCount:1,isFullCombo:true};
const take=(itemId,stock=1,isValid=true,itemKind=9)=>({itemId,itemKind,stock,isValid,userId:777,unrelated:'private'});
const raw={userData:{userName:'test',voiceId:66},userMusicDetailList:[score],userItemList:[take(1),take(66),take(66),take(2,0),take(3,1,false),take(4,1,true,1),take(100001),take(99996)]};
test('voice identifiers mapped separately from character identifiers, pending names never guessed',()=>{
 assert.equal(catalog.items.length,66);
 assert.equal(new Set(catalog.items.map(i=>i.id)).size,66);
 assert.equal(catalog.items.find(i=>i.id===66).characterId,30000);
 assert.equal(catalog.items.find(i=>i.id===1).characterId,0);
 assert.equal(catalog.pending.length,5);
 assert(catalog.pending.every(i=>i.id===null));
 assert(catalog.items.every(i=>i.characterImage&&i.cv&&i.source.length));
});
test('MuNET full import statuses strictly valid and positive, duplicates count once; unknown and special retained',()=>{
 const parsed=parseScores(raw);
 const inv=parsed.player_customization.categories.systemVoice;
 assert.equal(inv.equippedId,66);assert.equal(inv.complete,true);
 assert.equal(inv.records.length,7);assert(!('userId' in inv.records[0]));
 const m=collectionState(catalog,inv);
 assert.equal(m.count,2);assert.equal(m.total,66);
 assert.equal(m.status(catalog.items[0]),'owned');assert.equal(m.status(catalog.items[1]),'locked');
 assert.equal(m.status(catalog.items[2]),'locked');assert(m.equippedItem(catalog.items[65]));
 assert.equal(m.status(catalog.pending[0]),'unmapped');assert.equal(m.special[0].itemId,99996);assert.equal(m.unknown[0].itemId,100001);
 assert.deepEqual(parseScores(JSON.parse(JSON.stringify(parsed))).player_customization,parsed.player_customization);
});
test('old and partial data do not mark everything locked; complete empty list is distinct',()=>{
 assert.equal(parseCustomization({scores:[]}),undefined);
 const partial=parseCustomization({userData:{voiceId:66}}).categories.systemVoice;
 assert.equal(collectionState(catalog,partial).status(catalog.items[0]),'unknown');
 assert.equal(collectionState(catalog,partial).equipped,66);
 const empty=parseCustomization({userItemList:[]}).categories.systemVoice;
 assert.equal(collectionState(catalog,empty).status(catalog.items[0]),'locked');
});
test('merging same player preserves missing collection but explicit replacement and other players do not',()=>{
 const old=parseCustomization(raw);
 assert.deepEqual(mergeCustomization(old,undefined,true),old);
 assert.equal(mergeCustomization(old,undefined,false),undefined);
 const incoming=parseCustomization({userItemList:[],userData:{voiceId:2}});
 assert.deepEqual(mergeCustomization(old,incoming,true),incoming);
 const partial=parseCustomization({userData:{voiceId:2}});
 assert.equal(mergeCustomization(old,partial,true).categories.systemVoice.equippedId,2);
 assert.equal(mergeCustomization(old,partial,true).categories.systemVoice.records.length,7);
});
test('filter/sort only known statuses; search Japanese, Chinese, id and CV',()=>{
 const m=collectionState(catalog,parseCustomization(raw).categories.systemVoice);
 assert.deepEqual(filterCollection(catalog,m,{q:'ｕｎｉ'}).map(i=>i.id),[66]);
 assert.deepEqual(filterCollection(catalog,m,{q:'希水しお'}).map(i=>i.id),[66]);
 assert.equal(filterCollection(catalog,m,{status:'locked'}).length,64);
 assert.equal(filterCollection(catalog,m,{status:'owned'}).length,2);
 assert.equal(filterCollection(catalog,m,{sort:'status'})[0].id,66);
});
test('cloud score payload stays unchanged and excludes collection information',()=>{
 const parsed=parseScores(raw);const plan=planSync(JSON.stringify(parsed),null);
 assert(!('player_customization' in plan.payload));
 assert.deepEqual(plan.local.player_customization,parsed.player_customization);
});
