import {STORAGE_KEY} from './score-data.mjs';
import {planSync,confirmSync} from './sync-data.mjs';
import {getSyncClient,AUTO_OWNER,LAST_OWNER} from './sync-client.mjs';

import {DEFAULT_AVATAR,readAvatar,resizeAvatar,saveAvatar} from './export-avatar.mjs?v=assets-2';
import {accountDisplayName,normalizeDisplayName,saveDisplayName} from './account-profile.mjs?v=2';

const $ = id => document.getElementById('sync-'+id);
const alert = message => { $('status').textContent=message; };
const readLocal = () => localStorage.getItem(STORAGE_KEY);
const saveLocal = data => localStorage.setItem(STORAGE_KEY,data);
const ownerKey=LAST_OWNER;
const pendingConsent='atlas-auto-sync-login-v1';
const autoOwner=()=>sessionStorage.getItem(AUTO_OWNER);
let client, user, identity, pending=null, busy=false, profileBusy=false;

function renderProfileName(){
  const name=accountDisplayName(user);
  $('username').value=name;
  $('display-name').textContent=user?(name||identity):'';
  $('display-name').hidden=!user;
}

function renderButtons() {
  $('profile').hidden=!user;
  $('username').disabled=busy||profileBusy;
  $('save-name').disabled=busy||profileBusy;
  $('login').hidden=!client||!!user;
  $('logout').hidden=!user;
  $('preview').hidden=!user;
  $('auto').hidden=!user;
  $('auto').textContent=autoOwner()===user?.id?'关闭自动同步':'开启自动同步';
  for (const id of ['login','logout','preview','apply','cancel','auto']) $(id).disabled=busy||profileBusy;
}
function cancel() { pending=null; $('plan').hidden=true; }
async function run(action) {
  if (busy||profileBusy) return;
  busy=true;renderButtons();
  try { await action(); }
  catch(error) { cancel(); alert(error?.message||'同步失败，本地可照常使用'); }
  finally { busy=false;renderButtons(); }
}

async function preview() {
  cancel();
  const {data:{user:current},error:identityError}=await client.auth.getUser();
  if (identityError||!current) throw Error('登录已失效，请退出并重新登录');
  user=current;
  const priorOwner=localStorage.getItem(ownerKey);
  const localRaw=readLocal();
  if (priorOwner&&priorOwner!==user.id&&localRaw) throw Error('这个浏览器的成绩曾与另一个账号同步。请先导出备份，再单独清除本机成绩或换用另一个浏览器配置');
  const {data:remote,error}=await client.from('atlas_snapshots').select('revision,payload').eq('owner_id',user.id).maybeSingle();
  if (error) throw Error('暂时无法读取云端成绩。本地记录未改动，可以稍后再试');
  const plan=planSync(localRaw,remote);
  if (!plan.scores.length) {alert('本机和云端都没有成绩。可以先回曲库导入');return;}
  pending={plan,expectedLocal:localRaw,owner:user.id};
  const label = stats => `新增 ${stats.added} 张，${stats.improved} 张提分，新增 FC ${stats.newFC} / AJ ${stats.newAJ}`;
  $('incoming').textContent=`保存到本机：${label(plan.fromCloud)}，补入 ${plan.playlogs.length-(plan.local.playlogs?.length??0)} 条游玩记录`;
  $('outgoing').textContent=`保存到云端：${label(plan.toCloud)}，补入 ${plan.playlogs.length-(plan.cloud.playlogs?.length??0)} 条游玩记录`;
  $('plan').hidden=false;
  alert(`当前账号：${identity}。还未上传，取消不会修改任何数据`);
}

async function apply() {
  if (!pending) return;
  const {plan,expectedLocal,owner}=pending;
  cancel();
  const {data:{user:current},error:identityError}=await client.auth.getUser();
  if (identityError || current?.id!==owner) throw Error('账号已变更或登录已过期，请重新预览');
  const outcome=await confirmSync({plan,expectedLocal,readLocal,
    saveLocal: value=>{
      // Tag the browser before writing to prevent later cross-account mixing.
      localStorage.setItem(ownerKey,owner);saveLocal(value);
    },
    saveCloud:async (expected,payload)=>{
      const {data,error}=await client.rpc('atlas_save_snapshot',{expected_revision:expected,snapshot:payload});
      if(error) throw Error('无法确认云端是否保存成功。本机未改动，请重新预览后再试');
      return data;
    }});
  if(outcome==='saved') alert('同步完成。本机已有副本，回到曲库或 Rating 就能查看');
  else if(outcome==='local-changed-after-upload') alert('已同步预览中的数据，但另一标签页刚改过本机成绩，没有覆盖它，请重新预览');
  else alert('本机或云端刚有更新，没有覆盖记录，请重新预览');
}

async function init() {
  const granted=new URL(location.href).searchParams.has('code')&&sessionStorage.getItem(pendingConsent)==='yes';
  client=await getSyncClient();
  const {data:{session},error}=await client.auth.getSession();
  if(error) throw Error('登录没完成，请返回此页再试');
  user=session?.user||null;
  sessionStorage.removeItem(pendingConsent);
  if(granted&&user)sessionStorage.setItem(AUTO_OWNER,user.id);
  identity=user?.user_metadata?.user_name||user?.user_metadata?.preferred_username||'GitHub 用户';
  renderProfileName();
  alert(user?`已登录：${identity} · ${autoOwner()===user.id?'导入后自动同步':'导入仅保存本机'}`:'未登录，仅保存到本机');
  renderButtons();
}

$('login').onclick=()=>run(async()=>{
  const redirectTo=new URL('./sync.html',location.href).href;
  sessionStorage.setItem(pendingConsent,'yes');
  const {error}=await client.auth.signInWithOAuth({provider:'github',options:{redirectTo}});
  if(error){sessionStorage.removeItem(pendingConsent);throw Error('连接 GitHub 登录失败，可稍后重试');}
});
$('logout').onclick=()=>run(async()=>{
  const {error}=await client.auth.signOut({scope:'local'});
  if(error) throw Error('暂时无法退出当前会话');
  sessionStorage.removeItem(AUTO_OWNER);
  user=null;renderProfileName();$('profile-status').textContent='';cancel();alert('已退出，仍保留本机成绩');
});
$('auto').onclick=()=>run(async()=>{
  const {data,error}=await client.auth.getUser();
  if(error||!data.user||data.user.id!==user?.id)throw Error('请重新登录再设置自动同步');
  if(autoOwner()===user.id){sessionStorage.removeItem(AUTO_OWNER);alert('已关闭自动同步，原有成绩不受影响');}
  else{sessionStorage.setItem(AUTO_OWNER,user.id);alert('已开启，下一次导入后会自动同步');}
});
$('export').onclick=e=>{
  e.preventDefault();
  const raw=readLocal();if(!raw){alert('本机暂无可导出的成绩');return;}
  const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='chuni-atlas-scores-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('preview').onclick=()=>run(preview);
$('apply').onclick=()=>run(apply);
$('cancel').onclick=()=>{cancel();alert('已取消，没有修改本地或云端成绩');};
function initExportAvatar(){
 const preview=document.getElementById('export-avatar-preview');
 const choose=document.getElementById('choose-export-avatar');
 const reset=document.getElementById('reset-export-avatar');
 const input=document.getElementById('export-avatar-file');
 const status=document.getElementById('export-avatar-status');
 const refresh=()=>{
  const avatar=readAvatar();
  preview.src=avatar||DEFAULT_AVATAR;
  reset.hidden=!avatar;
 };
 refresh();
 choose.onclick=()=>input.click();
 input.onchange=async()=>{
  const file=input.files[0];
  input.value='';
  if(!file)return;
  choose.disabled=true;
  reset.disabled=true;
  status.textContent='';
  try{
   saveAvatar(await resizeAvatar(file));
   refresh();
   status.textContent='导出头像已更新';
  }catch(error){status.textContent=error.message;}
  finally{choose.disabled=false;reset.disabled=false;}
 };
 reset.onclick=()=>{
  try{saveAvatar(null);refresh();status.textContent='已恢复默认头像';}
  catch(error){status.textContent=error.message;}
 };
}


$('profile').onsubmit=async event=>{
  event.preventDefault();
  if(!user||busy||profileBusy)return;
  profileBusy=true;renderButtons();
  const status=$('profile-status');
  status.textContent='正在保存…';
  try{
    const name=normalizeDisplayName($('username').value);
    user=await saveDisplayName(client,user.id,name);
    renderProfileName();
    status.textContent=name?'用户名已保存':'已恢复默认用户名';
  }catch(error){status.textContent=error.message||'未能保存用户名，请重试';}
  finally{profileBusy=false;renderButtons();}
};
initExportAvatar();
run(init);
