import assert from 'node:assert/strict';
import {planSync,confirmSync,parseSnapshot,EMPTY} from '../docs/sync-data.mjs';
const chart = (id,score,extra={})=>({music_id:id,difficulty_index:3,score,...extra});
const play = (id,date,extra={})=>({...chart(id,1000000),played_at:date,...extra});
const day='2026-12-01T00:00:00Z', next='2026-12-02T00:00:00Z';
const local={...EMPTY,player:'local nickname',scores:[chart(1,1007000)],playlogs:[play(1,day)]};
const cloud={...EMPTY,scores:[chart(1,1008000,{aj:true}),chart(2,1007000)],playlogs:[play(1,day,{aj:true}),play(2,next)]};
let expectedLocal=JSON.stringify(local), localRaw=expectedLocal, written=0, revision=5, uploaded;
const plan=planSync(expectedLocal,{revision,payload:cloud});
assert.equal(plan.scores[0].score,1008000);
assert.equal(plan.scores[0].aj,true);
assert.equal(plan.playlogs.length,2);
assert.equal(plan.playlogs[0].aj,true);
assert.equal(plan.fromCloud.added,1);
assert.equal(plan.fromCloud.improved,1);
assert.equal(plan.payload.player,undefined);
assert.deepEqual(parseSnapshot(null),EMPTY);
assert.throws(()=>planSync('{"scores":[]}',null),/格式/);
const config={plan,expectedLocal,readLocal:()=>localRaw,
  saveLocal:raw=>{written++;localRaw=raw;},
  saveCloud:async (r,payload)=>{assert.equal(r,revision);uploaded=payload;return revision+1;}};
assert.equal(await confirmSync(config),'saved');
assert.equal(uploaded,undefined); // the cloud copy already had everything
assert.equal(JSON.parse(localRaw).player,'local nickname');
assert.equal(written,1);
assert.equal(planSync(null,{revision,payload:cloud}).playlogs.length,2);
assert.equal(await confirmSync(config),'local-changed');
localRaw=expectedLocal;
const push=planSync(expectedLocal,null);
assert.equal(await confirmSync({...config,plan:push,saveCloud:async()=>null}),'cloud-changed');
assert.equal(localRaw,expectedLocal);
assert.equal(await confirmSync({...config,plan:push,saveCloud:async()=>{localRaw='changed on another tab';return 1;}}),'local-changed-after-upload');
assert.equal(localRaw,'changed on another tab');
localRaw=expectedLocal;
assert.equal(await confirmSync({...config,plan:push,saveCloud:async (r,p)=>{assert.equal(r,0);assert.equal(p.scores.length,1);return 1;}}),'saved');
assert.equal(planSync(localRaw,null).playlogs.length,1);
assert.equal(written,2);
