import test from 'node:test';
import assert from 'node:assert/strict';
import {openSave,draftValues,listEquipChoices,patchSave} from '../docs/save-edit-data.mjs';
const sample='\uFEFF{\n "userData":{"userId":900719925474099333333, "nested":{"voiceId":777},"voiceId":1,"trophyId":189,"trophyIdSub1":-1,"trophyIdSub2":190},\n "userItemList":[{"itemKind":9,"itemId":1,"isValid":true,"stock":1},{"itemKind":9,"itemId":66,"isValid":true,"stock":1},{"itemKind":9,"itemId":67,"isValid":false,"stock":1},{"itemKind":9,"itemId":68,"isValid":true,"stock":0},{"itemKind":3,"itemId":189,"isValid":true,"stock":1},{"itemKind":3,"itemId":190,"isValid":true,"stock":1},{"itemKind":4,"itemId":123,"isValid":true,"stock":1},{"itemKind":5,"itemId":124,"isValid":true,"stock":1}],\n "userMusicDetailList":[{"trophyId":189,"scoreMax":1009000,"something":"{hi} \\"voiceId\\": 1","id":99999999999999999999}],"other":1e+100}';
test('patch only equipped numeric values, preserving arbitrary original bytes, nested fields, large integers and BOM',()=>{
 const save=openSave(sample), draft=draftValues(save);
 assert.deepEqual(draft,{voiceId:1,trophyId:189,trophyIdSub1:-1,trophyIdSub2:190});
 const result=patchSave(save,{...draft,voiceId:66,trophyId:190,trophyIdSub1:123,trophyIdSub2:-1});
 const expected=sample.replace('"voiceId":1,"trophyId":189,"trophyIdSub1":-1,"trophyIdSub2":190','"voiceId":66,"trophyId":190,"trophyIdSub1":123,"trophyIdSub2":-1');
 assert.equal(result.text,expected);assert.equal(result.changes.length,4);
 assert.equal(patchSave(save,draft).text,sample);
 assert.equal(openSave(result.text).fields.voiceId.original,66);
});
test('unowned, invalid, zero-stock and wrong-slot items cannot be assigned',()=>{
 const save=openSave(sample);
 for(const v of [67,68,999,123,-1])assert.throws(()=>patchSave(save,{voiceId:v}));
 assert.throws(()=>patchSave(save,{trophyId:123}));
 assert.throws(()=>patchSave(save,{trophyIdSub1:124}));
 assert.throws(()=>patchSave(save,{trophyIdSub2:123}));
 assert.throws(()=>patchSave(save,{trophyId:-1}));
 assert.throws(()=>patchSave(save,{scoreMax:1009000}));
 assert.doesNotThrow(()=>patchSave(save,{trophyIdSub2:124}));
});
test('known and unmatched owned IDs selectable; search/page and valid supplementary slot only',()=>{
 const save=openSave(sample),catalog={items:[{id:189,name:'A'},{id:190,name:'B'},{id:123,name:'C'},{id:124,name:'D'}]};
 assert.deepEqual(listEquipChoices(save,'trophyIdSub1',catalog,'',1,99).rows.map(x=>x.id),[-1,123,189,190]);
 assert.deepEqual(listEquipChoices(save,'trophyIdSub2',catalog,'D').rows.map(x=>x.id),[124]);
 assert(listEquipChoices(save,'trophyIdSub1',{items:[]},'123').rows[0].unmatched);
 assert.equal(listEquipChoices(save,'trophyIdSub1',catalog,'',99,2).page,2);
});
test('reject normalized or partial files, duplicate equip fields and malformed JSON, do not manufacture missing slots',()=>{
 assert.throws(()=>openSave('{"scores":[]}'));
 assert.throws(()=>openSave('{"userData":{"voiceId":1},"userItemList":[]}'));
 assert.throws(()=>openSave(sample.replace('"voiceId":1,"trophyId"','"voiceId":1,"voiceId":66,"trophyId"')));
 assert.throws(()=>openSave('not JSON'));
 const noSub=sample.replace('"trophyIdSub1":-1,','');
 const s=openSave(noSub);assert.equal(s.fields.trophyIdSub1.editable,false);
 assert.throws(()=>patchSave(s,{trophyIdSub1:123}));
});
test('nameplate slot changes only nameplateId and only valid itemKind 1',()=>{
 const raw=sample.replace('"voiceId":1,"trophyId":','"voiceId":1,"nameplateId":1,"trophyId":').replace('"userItemList":[','"userItemList":[{"itemKind":1,"itemId":1,"isValid":true,"stock":1},{"itemKind":1,"itemId":2,"isValid":true,"stock":1},{"itemKind":1,"itemId":3,"isValid":false,"stock":1},');
 const save=openSave(raw);assert.equal(save.fields.nameplateId.original,1);
 assert.equal(patchSave(save,{nameplateId:2}).text,raw.replace('"nameplateId":1','"nameplateId":2'));
 assert.throws(()=>patchSave(save,{nameplateId:66}));
 assert.throws(()=>patchSave(save,{nameplateId:3}));
});
test('frame slot edits only owned kind 2 frameId token, including unrecognized verified inventory ID',()=>{
 const raw=sample.replace('"voiceId":1,"trophyId":','"voiceId":1,"frameId":1,"trophyId":').replace('"userItemList":[','"userItemList":[{"itemKind":2,"itemId":1,"isValid":true,"stock":1},{"itemKind":2,"itemId":5,"isValid":true,"stock":1},{"itemKind":2,"itemId":3,"isValid":false,"stock":1},');
 const save=openSave(raw);
 assert.equal(patchSave(save,{frameId:5}).text,raw.replace('"frameId":1','"frameId":5'));
 assert.throws(()=>patchSave(save,{frameId:66}));
 assert.throws(()=>patchSave(save,{frameId:3}));
 assert.equal(listEquipChoices(save,'frameId',{items:[{id:1,name:'NEW'}]},'5').rows[0].unmatched,true);
});
test('map icon edit only changes the allowed owned kind 8 slot and no unrelated bytes',()=>{
 const raw=sample.replace('"voiceId":1,"trophyId":','"voiceId":1,"mapIconId":1,"trophyId":').replace('"userItemList":[','"userItemList":[{"itemKind":8,"itemId":1,"isValid":true,"stock":1},{"itemKind":8,"itemId":2,"isValid":true,"stock":1},{"itemKind":8,"itemId":3,"isValid":false,"stock":1},');
 const save=openSave(raw);
 assert.equal(patchSave(save,{mapIconId:2}).text,raw.replace('"mapIconId":1','"mapIconId":2'));
 assert.throws(()=>patchSave(save,{mapIconId:66}));assert.throws(()=>patchSave(save,{mapIconId:3}));
});
test('stage slot uses actual kind 13 inventory only; supports the original stage and random special IDs',()=>{
 const raw=sample.replace('"voiceId":1,"trophyId":','"voiceId":1,"stageId":99999,"trophyId":').replace('"userItemList":[','"userItemList":[{"itemKind":13,"itemId":99999,"isValid":true,"stock":1},{"itemKind":13,"itemId":99996,"isValid":true,"stock":1},{"itemKind":13,"itemId":11,"isValid":true,"stock":1},');
 const save=openSave(raw);
 assert.equal(patchSave(save,{stageId:11}).text,raw.replace('"stageId":99999','"stageId":11'));
 assert.equal(patchSave(save,{stageId:99996}).text,raw.replace('"stageId":99999','"stageId":99996'));
 assert.throws(()=>patchSave(save,{stageId:66}));assert.throws(()=>patchSave(save,{stageId:12}));
});
test('avatar edits restrict kind 11 and digit-coded slot; cannot equip owned hat as clothes, CPU or unowned item',()=>{
 const raw=sample.replace('"voiceId":1,"trophyId":','"voiceId":1,"avatarWear":1100001,"avatarHead":1200001,"avatarItem":1500001,"trophyId":').replace('"userItemList":[','"userItemList":[{"itemKind":11,"itemId":1100001,"isValid":true,"stock":1},{"itemKind":11,"itemId":2100001,"isValid":true,"stock":1},{"itemKind":11,"itemId":2200002,"isValid":true,"stock":1},{"itemKind":11,"itemId":9299999,"isValid":true,"stock":1},{"itemKind":11,"itemId":2500001,"isValid":true,"stock":1},');
 const save=openSave(raw);
 assert.equal(patchSave(save,{avatarWear:2100001,avatarHead:2200002}).text,raw.replace('"avatarWear":1100001,"avatarHead":1200001','"avatarWear":2100001,"avatarHead":2200002'));
 assert.throws(()=>patchSave(save,{avatarWear:2200002}));assert.throws(()=>patchSave(save,{avatarHead:9299999}));assert.throws(()=>patchSave(save,{avatarItem:2500002}));
 assert.deepEqual(listEquipChoices(save,'avatarHead',{items:[]},'').rows.map(x=>x.id),[2200002]);
});
