import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from './sync-config.mjs';

export const AUTO_OWNER='atlas-auto-sync-owner-v1';
export const LAST_OWNER='chuni-atlas.last-sync-owner.v1';
let client;

export async function getSyncClient(){
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(SUPABASE_URL)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(SUPABASE_PUBLISHABLE_KEY))
    throw Error('云端服务尚未配置，本地导入照常使用');
  if(client)return client;
  if(!globalThis.supabase?.createClient) await new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=new URL('./vendor/supabase.js',import.meta.url).href;
    script.onload=resolve;
    script.onerror=()=>reject(Error('同步组件无法加载'));
    document.head.append(script);
  });
  client=globalThis.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{
    auth:{flowType:'pkce',storage:sessionStorage,storageKey:'atlas-sync-auth-v1',autoRefreshToken:true,persistSession:true,detectSessionInUrl:true}
  });
  return client;
}
