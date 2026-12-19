import assert from 'node:assert/strict';
import {test} from 'node:test';
import {runImportSync} from '../docs/auto-sync.mjs';

const row=(id,score)=>({music_id:id,difficulty_index:3,score});
const snapshot=(...scores)=>({format:'chuni-atlas-scores',formatVersion:1,scores,playlogs:[]});
function scenario({permission='account',prior=null,user='account',conflict=false,changeOnUpload=false}={}){
 const expectedLocal=JSON.stringify(snapshot(row(982,1007500))), calls=[];
 let local=expectedLocal;
 return {calls,get local(){return local},run:()=>runImportSync({owner:'account',expectedLocal,
  readLocal:()=>local,readPermission:()=>permission,readOwner:()=>prior,getUser:async()=>({id:user}),
  readCloud:async owner=>{calls.push(['read',owner]);return {revision:5+calls.filter(([k])=>k==='read').length,payload:snapshot(row(982,1009000),row(35,1007500))};},
  saveLocal:(raw,id)=>{calls.push(['local',id]);local=raw;},
  saveCloud:async(rev,data)=>{calls.push(['cloud',rev,data]);if(changeOnUpload)local='unrelated update';return conflict&&rev===6?null:rev+1;}
 })};
}
test('import sync merges higher scores and keeps cloud-only rows when replacing locally',async()=>{
 const a=scenario();assert.equal(await a.run(),'saved');
 assert.deepEqual(JSON.parse(a.local).scores.map(s=>[s.music_id,s.score]).sort((a,b)=>a[0]-b[0]),[[35,1007500],[982,1009000]]);
 assert.equal(a.calls.some(([k])=>k==='cloud'),false);
});
test('without matching permission and identity, or with a different last owner, does not read the cloud',async()=>{
 for(const options of [{permission:null},{user:'other'},{prior:'other'}]){
  const a=scenario(options);await assert.rejects(a.run());assert.deepEqual(a.calls,[]);
 }
});
test('cloud revision conflict can retry without overwriting other-tab local changes',async()=>{
 const expectedLocal=JSON.stringify(snapshot(row(1,1009000)));let raw=expectedLocal,tries=0,rev=1;
 const result=await runImportSync({owner:'account',expectedLocal,readLocal:()=>raw,readPermission:()=> 'account',readOwner:()=>null,getUser:async()=>({id:'account'}),
 readCloud:async()=>({revision:rev,payload:snapshot(row(2,1007500))}),
 saveCloud:async(expected,payload)=>{assert.equal(payload.scores.length,2);assert.equal(expected,rev);rev++;if(++tries===1)return null;raw='later local data';return rev;},
 saveLocal:()=>assert.fail('cannot overwrite a later local edit')
 });
 assert.equal(result,'local-changed-after-upload');assert.equal(tries,2);assert.equal(raw,'later local data');
});
