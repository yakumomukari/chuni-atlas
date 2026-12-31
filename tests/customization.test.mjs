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

const titleData=JSON.parse(fs.readFileSync(new URL('../docs/data/trophies.json',import.meta.url)));
const {expandTrophyCatalog,unmatchedTrophyRows}=await import('../docs/customization-data.mjs');
const trophies=expandTrophyCatalog(titleData);
test('title catalog keeps distinct identical-name IDs and style families, excludes special mode',()=>{
 assert.equal(trophies.items.length,8608);
 assert.equal(new Set(trophies.items.map(i=>i.id)).size,8608);
 assert.equal(trophies.special[0].id,99996);
 assert(!trophies.items.some(i=>i.id===99996));
 const twins=trophies.items.filter(i=>i.name==='All I Want');
 assert(twins.some(i=>i.style===4&&i.unlockMethod.includes('EXPERT')));
 assert(twins.some(i=>i.style===6&&i.unlockMethod.includes('MASTER')));
 assert(trophies.items.some(i=>i.unlockMethod===null));
});
test('title main and two subslots use correct kinds and deduplicate same id across slots',()=>{
 const root={userData:{trophyId:189,trophyIdSub1:190,trophyIdSub2:-1,voiceId:66},userItemList:[take(189,1,true,3),take(189,1,true,4),take(190,1,true,5),take(99996,1,true,3),take(120000,1,true,4),take(120001,0,true,3),take(12,1,false,3),take(66)]};
 const data=parseCustomization(root),inv=data.categories.trophy;
 assert.deepEqual(inv.subEquippedIds,[190,null]);
 assert(inv.records.every(r=>[3,4,5].includes(r.itemKind)&&!('userId' in r)));
 const m=collectionState(trophies,inv);assert.equal(m.count,2);
 assert.deepEqual(m.equippedSlots(trophies.items.find(i=>i.id===189)),[0]);
 assert.deepEqual(m.equippedSlots(trophies.items.find(i=>i.id===190)),[1]);
 assert.equal(m.special.length,1);assert.equal(unmatchedTrophyRows(m).length,2);
 assert.deepEqual(parseCustomization({player_customization:JSON.parse(JSON.stringify(data))}),data);
 assert.equal(filterCollection(trophies,m,{status:'equipped'}).length,2);
 assert.equal(filterCollection(trophies,m,{status:'owned'}).length,2);
});
test('legacy voice only stays unknown for titles, unknown equipped id is retained without inventing a name',()=>{
 const legacy={player_customization:{schemaVersion:1,categories:{systemVoice:parseCustomization(raw).categories.systemVoice}}};
 assert.equal(parseCustomization(legacy).categories.trophy,undefined);
 const m=collectionState(trophies,parseCustomization({userData:{trophyId:123456,trophyIdSub1:-1,trophyIdSub2:-1}}).categories.trophy);
 assert.equal(m.complete,false);
 assert.equal(m.status(trophies.items[0]),'unknown');
 assert.deepEqual(unmatchedTrophyRows(m).map(i=>i.id),[123456]);
});
test('partial title imports preserve previously known subslots unless explicitly cleared',()=>{
 const old=parseCustomization({userData:{trophyId:189,trophyIdSub1:190,trophyIdSub2:188},userItemList:[take(189,1,true,3)]});
 const newer=mergeCustomization(old,parseCustomization({userData:{trophyId:190,trophyIdSub1:-1}}),true);
 assert.deepEqual(newer.categories.trophy.subEquippedIds,[null,188]);
 assert.equal(newer.categories.trophy.equippedId,190);
 assert.equal(newer.categories.trophy.records.length,1);
});
test('title data does not enter cloud sync payload',()=>{
 const doc=parseScores({...raw,userData:{...raw.userData,trophyId:189},userItemList:[...raw.userItemList,take(189,1,true,3)]});
 assert(doc.player_customization.categories.trophy.records.length);
 assert(!('player_customization' in planSync(JSON.stringify(doc),null).payload));
});

const {expandNameplateCatalog,unmatchedCollectionRows}=await import('../docs/customization-data.mjs');
const plateData=JSON.parse(fs.readFileSync(new URL('../docs/data/nameplates.json',import.meta.url)));
const plates=expandNameplateCatalog(plateData);
test('nameplate catalog separates ordinary, pending and random IDs with real-source URLs',()=>{
 assert.equal(plates.items.length,850);assert.equal(plates.pending.length,14);
 assert.equal(new Set(plates.items.map(i=>i.id)).size,850);assert.equal(plates.special[0].id,99996);
 assert.equal(plates.items.find(i=>i.id===2).image,'https://assets2.lxns.net/chunithm/plate/2.png');
 assert(plates.pending.every(i=>i.id===null&&!i.image));
 assert.equal(plates.items[0].unlockMethod,'初始持有');
});
test('nameplates use itemKind 1, valid stock only; preserve unknown and special',()=>{
 const root={userData:{voiceId:66,trophyId:189,nameplateId:2},userItemList:[take(1,1,true,1),take(2,1,true,1),take(2,1,true,1),take(3,0,true,1),take(4,1,false,1),take(99996,1,true,1),take(123456,1,true,1),take(66,1,true,9),take(189,1,true,3)]};
 const all=parseCustomization(root),m=collectionState(plates,all.categories.namePlate);
 assert.equal(m.count,2);assert.equal(m.total,850);assert.equal(m.special.length,1);assert.equal(m.equipped,2);
 assert.deepEqual(unmatchedCollectionRows(m,'名牌').map(i=>i.id),[123456]);assert.equal(m.status(plates.pending[0]),'unmapped');
 assert.equal(collectionState(plates,parseCustomization({userData:{voiceId:1}}).categories.namePlate).status(plates.items[0]),'unknown');
 assert.deepEqual(parseCustomization({player_customization:all}),all);
});

const {expandFrameCatalog}=await import('../docs/customization-data.mjs');
const frames=expandFrameCatalog(JSON.parse(fs.readFileSync(new URL('../docs/data/frames.json',import.meta.url))));
test('frame catalog uses verified IDs and does not invent artwork or the unknown frame 5 name',()=>{
 assert.deepEqual(frames.items.map(i=>i.id),[1,2,3,4,1000,1100]);
 assert(frames.items.every(i=>i.image===null&&i.unlockMethod===null));
});
test('frame inventory uses kind 2; unknown IDs survive filtering and persistence',()=>{
 const root={userData:{frameId:1},userItemList:[take(1,1,true,2),take(2,1,true,2),take(5,1,true,2),take(3,0,true,2),take(4,1,false,2),take(1000,1,true,1)]};
 const all=parseCustomization(root),m=collectionState(frames,all.categories.frame);
 assert.equal(m.count,2);assert.equal(m.total,6);assert.equal(m.equipped,1);
 assert.deepEqual(unmatchedCollectionRows(m,'头像框').map(i=>i.id),[5]);
 assert.deepEqual(filterCollection(frames,m,{status:'owned'}).map(i=>i.id),[1,2]);
 assert.deepEqual(parseCustomization({player_customization:all}),all);
 assert.equal(parseCustomization({player_customization:{schemaVersion:1,categories:{systemVoice:all.categories.systemVoice}}}).categories.frame,undefined);
});

const {expandMapIconCatalog}=await import('../docs/customization-data.mjs');
const icons=expandMapIconCatalog(JSON.parse(fs.readFileSync(new URL('../docs/data/map-icons.json',import.meta.url))));
test('map icon catalog uses independent verified item IDs and actual asset endpoint',()=>{
 assert.equal(icons.items.length,83);assert.equal(new Set(icons.items.map(x=>x.id)).size,83);
 assert.equal(icons.items.find(x=>x.id===81).image,'https://assets2.lxns.net/chunithm/icon/81.png');
 assert.equal(icons.items.find(x=>x.id===67).unlockMethod.includes('80'),true);
 assert.equal(icons.special[0].id,99996);assert.equal(icons.pending[0].id,null);
});
test('map icon owned/equipped status reads only kind 8, retains unknowns and random separately',()=>{
 const root={userData:{mapIconId:2},userItemList:[take(1,1,true,8),take(2,1,true,8),take(2,1,true,8),take(3,0,true,8),take(4,1,false,8),take(5,1,true,1),take(88888,1,true,8),take(99996,1,true,8)]};
 const all=parseCustomization(root),m=collectionState(icons,all.categories.mapIcon);
 assert.equal(m.count,2);assert.equal(m.total,83);assert.equal(m.equipped,2);assert.equal(m.special.length,1);
 assert.deepEqual(unmatchedCollectionRows(m,'地图图标').map(i=>i.id),[88888]);
 assert.deepEqual(filterCollection(icons,m,{q:'Ｇ．Ｏ．Ｄ'}).map(i=>i.id),[2]);
 assert.deepEqual(parseCustomization({player_customization:all}),all);
 assert.equal(collectionState(icons,parseCustomization({userData:{voiceId:1}}).categories.mapIcon).status(icons.items[0]),'unknown');
});

const {expandStageCatalog}=await import('../docs/customization-data.mjs');
const stages=expandStageCatalog(JSON.parse(fs.readFileSync(new URL('../docs/data/stages.json',import.meta.url))));
test('stage registry distinguishes collectable maps, fixed stages, unverified items and special equipment modes',()=>{
 assert.equal(stages.items.length,199);
 assert.equal(stages.items.filter(x=>x.collectible===true).length,33);
 assert.equal(stages.special.length,2);assert.equal(stages.pending.length,9);
 assert.equal(stages.items.find(i=>i.id===11).collectible,true);
 assert.equal(stages.items.find(i=>i.id===1).collectible,false);
 assert.equal(stages.items.find(i=>i.id===8001).collectible,null);
 const m=collectionState(stages,parseCustomization({userData:{stageId:99999},userItemList:[take(11,1,true,13),take(12,0,true,13),take(1,1,true,9),take(99996,1,true,13),take(99999,1,true,13)]}).categories.stage);
 assert.equal(m.count,1);assert.equal(m.total,33);assert.equal(m.equipped,99999);assert.equal(m.special.length,2);
 assert.equal(m.status(stages.items.find(i=>i.id===1)),'reference');assert.equal(m.status(stages.items.find(i=>i.id===8001)),'unverified');
 assert.equal(m.status(stages.items.find(i=>i.id===11)),'owned');
 assert.equal(filterCollection(stages,m,{category:'可收藏'}).length,42);
});

const {expandAvatarCatalog,avatarUnknownRows,AVATAR_SLOTS}=await import('../docs/customization-data.mjs');
const avatars=expandAvatarCatalog(JSON.parse(fs.readFileSync(new URL('../docs/data/avatar-accessories.json',import.meta.url))));
test('penguin costumes classified by source category and equipment slot, CPU special entries excluded',()=>{
 assert.equal(avatars.items.length,789);assert.equal(avatars.special.length,21);assert.equal(avatars.pending.length,15);
 assert(avatars.items.every(i=>AVATAR_SLOTS[i.slot-1]===i.category&&Math.floor(i.id/100000)%10===i.slot));
 assert.equal(avatars.items.find(i=>i.id===2100001).category,'衣服');
 assert.equal(avatars.items.find(i=>i.id===2200002).category,'头饰');
 assert.equal(avatars.items.filter(i=>i.image).length,98);
});
test('penguin accessories use kind 11, all seven slots, valid inventory, and preserve unmatched parts',()=>{
 const root={userData:{avatarWear:2100001,avatarHead:2200002,avatarFace:1300001,avatarSkin:1400001,avatarItem:1500001,avatarFront:1600001,avatarBack:1700001},userItemList:[take(2100001,1,true,11),take(2200002,1,true,11),take(1300001,1,true,11),take(1400001,1,true,11),take(1500001,1,true,11),take(1600001,1,true,11),take(1700001,1,true,11),take(2200003,0,true,11),take(2200004,1,false,11),take(2200005,1,true,8),take(2209999,1,true,11),take(9299999,1,true,11)]};
 const all=parseCustomization(root),m=collectionState(avatars,all.categories.avatar);
 assert.equal(m.count,7);assert.equal(m.total,789);assert.equal(m.slots.length,7);assert.equal(m.special.length,1);
 assert.equal(m.equippedSlots(avatars.items.find(i=>i.id===2200002))[0],1);
 assert.deepEqual(avatarUnknownRows(m).map(x=>[x.id,x.category]),[[2209999,'头饰']]);
 assert.equal(filterCollection(avatars,m,{category:'头饰',status:'owned'}).length,1);
 assert.deepEqual(parseCustomization({player_customization:all}),all);
});
