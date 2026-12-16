import {SHARE_URL,SHARE_PUBLISHABLE_KEY} from './b50-share-config.mjs';
import {serializeB50,deserializeB50} from './b50-snapshot.mjs';
import {mountBoard} from './b50-board.mjs';

const $=id=>document.getElementById(id);
const validKey=key=>/^[a-f0-9]{64}$/.test(key);
async function rpc(action,body,token){
 if(!SHARE_URL||!SHARE_PUBLISHABLE_KEY)throw Error('开发版还未连接分享服务');
 const res=await fetch(SHARE_URL+'/rest/v1/rpc/'+action,{
  method:'POST',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000),
  headers:{apikey:SHARE_PUBLISHABLE_KEY,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
  body:JSON.stringify(body),
 });
 if(!res.ok)throw Error(res.status===404?'当前环境尚未启用 B50 分享':'请求未完成，请检查网络或 GitHub 登录后重试');
 return res.json();
}

export function setupSharing(result,version){
 const button=$('share-b50'),dialog=$('share-dialog'),create=$('share-create'),out=$('share-url'),status=$('share-status');
 button.disabled=!result.b30.length&&!result.n20.length;
 button.onclick=()=>{
  out.value='';out.hidden=true;status.textContent='';$('share-name').value='';dialog.showModal();
 };
 $('share-close').onclick=()=>dialog.close();
 out.onclick=()=>out.select();
 create.onclick=async()=>{
  create.disabled=true;out.hidden=true;status.textContent='正在生成…';
  try{
   if(!SHARE_URL||!SHARE_PUBLISHABLE_KEY)throw Error('开发版还未连接分享服务，本地成绩不受影响');
   let token;
   try{token=JSON.parse(sessionStorage.getItem('atlas-sync-auth-v1'))?.access_token;}catch{}
   if(!token)throw Error('请先在「成绩保存 / 同步」登录 GitHub，然后在同一个标签页返回 B50。分享不会触发成绩同步。');
   const snapshot=serializeB50(result,version,$('share-name').value);
   deserializeB50(snapshot);
   const key=await rpc('atlas_create_b50_share',{snapshot},token);
   if(!validKey(key))throw Error('服务器未返回分享链接');
   const url=new URL('./b50.html',location.href);url.hash=key;
   out.hidden=false;out.value=url.href;out.select();
   try{await navigator.clipboard.writeText(url.href);status.textContent='已复制 · 30 分钟有效';}
   catch{status.textContent='请复制下方链接 · 30 分钟有效';}
  }catch(e){status.textContent=e.message||'暂时无法生成快照';}
  finally{create.disabled=false;}
 };
}

export async function openSnapshot(){
 const status=$('snapshot-status'),root=$('b50-board');
 try{
  const key=location.hash.slice(1);
  if(!validKey(key))throw Error('这不是有效的 B50 分享链接');
  const data=await rpc('atlas_read_b50_share',{share_token:key});
  const ms=Number(data?.seconds_left)*1000;
  if(!data||!Number.isFinite(ms)||ms<=0)throw Error('快照不存在或链接已过期');
  mountBoard(root,deserializeB50(data.snapshot));
  status.textContent='只读快照 · '+new Date(data.created_at).toLocaleString('zh-CN')+' 生成';
  setTimeout(()=>{root.replaceChildren();status.textContent='快照链接已过期';},ms);
 }catch(e){status.textContent=e.message||'暂时无法读取快照';}
}
