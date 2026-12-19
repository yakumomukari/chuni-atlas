import {STORAGE_KEY} from './score-data.mjs';
import {planSync,confirmSync} from './sync-data.mjs';
import {getSyncClient,AUTO_OWNER,LAST_OWNER} from './sync-client.mjs';

export async function runImportSync({owner,expectedLocal,readLocal,readPermission,readOwner,saveLocal,getUser,readCloud,saveCloud}){
  const assertOwner=async()=>{
    if(readPermission()!==owner || !owner || (await getUser())?.id!==owner || readPermission()!==owner)
      throw Error('请用原 GitHub 账号重新登录并开启自动同步');
    const previous=readOwner();
    if(previous&&previous!==owner)throw Error('本机成绩关联了另一账号，未上传');
  };
  for(let attempt=0;attempt<2;attempt++){
    if(readLocal()!==expectedLocal)return 'local-changed';
    await assertOwner();
    const remote=await readCloud(owner);
    const plan=planSync(expectedLocal,remote);
    const result=await confirmSync({plan,expectedLocal,readLocal,saveLocal:raw=>{
      if(readPermission()!==owner)throw Error('自动同步已关闭');
      saveLocal(raw,owner);
    },saveCloud:async(revision,payload)=>{
      await assertOwner();
      if(readLocal()!==expectedLocal)return null;
      return saveCloud(revision,payload);
    }});
    if(result!=='cloud-changed')return result;
  }
  return 'cloud-changed';
}

let queue=Promise.resolve();
export function syncImportedScore(owner,expectedLocal){
  const run=queue.then(async()=>{
    const client=await getSyncClient();
    return runImportSync({owner,expectedLocal,
      readLocal:()=>localStorage.getItem(STORAGE_KEY),
      readPermission:()=>sessionStorage.getItem(AUTO_OWNER),
      readOwner:()=>localStorage.getItem(LAST_OWNER),
      saveLocal:(raw,id)=>{localStorage.setItem(LAST_OWNER,id);localStorage.setItem(STORAGE_KEY,raw);},
      getUser:async()=>{const {data,error}=await client.auth.getUser();if(error)throw Error('暂时无法验证 GitHub 登录');return data.user;},
      readCloud:async(id)=>{
        const {data,error}=await client.from('atlas_snapshots').select('revision,payload').eq('owner_id',id).maybeSingle();
        if(error)throw Error('暂时无法读取云端成绩');return data;
      },
      saveCloud:async(expected,snapshot)=>{
        const {data,error}=await client.rpc('atlas_save_snapshot',{expected_revision:expected,snapshot});
        if(error)throw Error('暂时无法保存云端成绩');return data;
      }
    });
  });
  queue=run.catch(()=>{});
  return run;
}
