import {STORAGE_KEY} from './score-data.mjs';
import {planSync,confirmSync} from './sync-data.mjs';
import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from './sync-config.mjs';

const $ = id => document.getElementById('sync-'+id);
const alert = message => { $('status').textContent=message; };
const readLocal = () => localStorage.getItem(STORAGE_KEY);
const saveLocal = data => localStorage.setItem(STORAGE_KEY,data);
const ownerKey = 'chuni-atlas.last-sync-owner.v1';
let client, user, identity, pending=null, busy=false;

function renderButtons() {
  $('login').hidden=!client||!!user;
  $('logout').hidden=!user;
  $('preview').hidden=!user;
  for (const id of ['login','logout','preview','apply','cancel']) $(id).disabled=busy;
}
function cancel() { pending=null; $('plan').hidden=true; }
async function run(action) {
  if (busy) return;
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
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(SUPABASE_URL)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(SUPABASE_PUBLISHABLE_KEY)) {
    alert('云端服务尚未配置，本地导入导出照常使用'); return;
  }
  await new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=new URL('./vendor/supabase.js',import.meta.url).href;
    script.onload=resolve;
    script.onerror=()=>reject(Error('同步组件无法加载，可稍后再试'));
    document.head.append(script);
  });
  client=globalThis.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{
    auth:{flowType:'pkce',storage:sessionStorage,storageKey:'atlas-sync-auth-v1',autoRefreshToken:true,persistSession:true,detectSessionInUrl:true}
  });
  const {data:{session},error}=await client.auth.getSession();
  if(error) throw Error('登录没完成，请返回此页再试');
  user=session?.user||null;
  identity=user?.user_metadata?.user_name||user?.user_metadata?.preferred_username||'GitHub 用户';
  alert(user?`已登录：${identity}。只有你点确认才会开始同步`:'当前仅保存在本机。可选 GitHub 登录来同步');
  renderButtons();
}

$('login').onclick=()=>run(async()=>{
  const redirectTo=new URL('./sync.html',location.href).href;
  const {error}=await client.auth.signInWithOAuth({provider:'github',options:{redirectTo}});
  if(error) throw Error('连接 GitHub 登录失败，可稍后重试');
});
$('logout').onclick=()=>run(async()=>{
  const {error}=await client.auth.signOut({scope:'local'});
  if(error) throw Error('暂时无法退出当前会话');
  user=null;cancel();alert('已退出，仍保留本机成绩');
});
$('preview').onclick=()=>run(preview);
$('apply').onclick=()=>run(apply);
$('cancel').onclick=()=>{cancel();alert('已取消，没有修改本地或云端成绩');};
run(init);
