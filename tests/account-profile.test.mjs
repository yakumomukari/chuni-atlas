import assert from 'node:assert/strict';
import {test} from 'node:test';
import {accountDisplayName,normalizeDisplayName,saveDisplayName,storedAccountUser} from '../docs/account-profile.mjs';

test('display name supports CJK and emoji, resets with blanks and caps length', ()=>{
  assert.equal(normalizeDisplayName('  墨卡莉 🎵  '),'墨卡莉 🎵');
  assert.equal(normalizeDisplayName('   '),'');
  assert.equal(normalizeDisplayName('🎵'.repeat(32)),'🎵'.repeat(32));
  assert.throws(()=>normalizeDisplayName('🎵'.repeat(33)));
  assert.throws(()=>normalizeDisplayName('name\u202etest'));
  assert.equal(accountDisplayName({user_metadata:{user_name:'github-handle',atlas_display_name:' 墨卡莉 '}}),'墨卡莉');
  assert.equal(accountDisplayName({user_metadata:{user_name:'github-handle'}}),'');
});

test('custom name updates only dedicated metadata for the authenticated owner',async()=>{
  const updates=[];
  let currentId='someone-else', denied=false;
  const client={auth:{
    getUser:async()=>({data:{user:{id:currentId}}}),
    updateUser:async payload=>{
      updates.push(payload);
      if(denied)return {error:new Error('offline')};
      return {data:{user:{id:currentId,user_metadata:{user_name:'github-handle',...payload.data}}}};
    },
  }};
  await assert.rejects(saveDisplayName(client,'owner','新名字'),/登录已失效/);
  assert.deepEqual(updates,[]);
  currentId='owner';
  const user=await saveDisplayName(client,'owner','新名字');
  assert.equal(user.user_metadata.user_name,'github-handle');
  assert.equal(accountDisplayName(user),'新名字');
  assert.equal(accountDisplayName(await saveDisplayName(client,'owner','')),'');
  assert.deepEqual(updates,[{data:{atlas_display_name:'新名字'}},{data:{atlas_display_name:null}}]);
  denied=true;
  await assert.rejects(saveDisplayName(client,'owner','新名字'),/未能保存/);
});

test('the cosmetic account link follows the login session, not the auto-sync opt-in',()=>{
  const old=globalThis.sessionStorage;
  let session=null;
  globalThis.sessionStorage={getItem:key=>key==='atlas-sync-auth-v1'?JSON.stringify(session):null};
  try{
    assert.equal(storedAccountUser(),null);
    session={user:{id:'owner'},expires_at:Math.floor(Date.now()/1000)+1000};
    assert.equal(storedAccountUser().id,'owner');
    session.expires_at=1;
    assert.equal(storedAccountUser(),null);
  }finally{if(old===undefined)delete globalThis.sessionStorage;else globalThis.sessionStorage=old;}
});

test('a successful response that did not retain the new name is not a successful save', async ()=>{
  const unchanged={id:'owner',user_metadata:{atlas_display_name:'old'}};
  const client={auth:{
    getUser:async()=>({data:{user:unchanged}}),
    updateUser:async()=>({data:{user:unchanged}}),
  }};
  await assert.rejects(saveDisplayName(client,'owner','new'),/未能保存/);
});
