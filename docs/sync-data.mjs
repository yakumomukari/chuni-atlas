import {parseScores,mergeScores,changesBetween} from './score-data.mjs';
import {mergePlaylogs} from './playlog-data.mjs';

const format = 'chuni-atlas-scores';
export const EMPTY = Object.freeze({format,formatVersion:1,scores:[],playlogs:[]});
const MAX_SNAPSHOT_BYTES = 3_500_000;

export function parseSnapshot(raw, cloud = false) {
  if (!raw) return EMPTY;
  const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (data?.format !== format || data.formatVersion !== 1 || !Array.isArray(data.scores)) {
    throw Error('成绩格式无法识别，未覆盖任何数据');
  }
  if (data.scores.length === 0 && (!data.playlogs || data.playlogs.length === 0)) return EMPTY;
  const parsed = parseScores(data);
  if ((data.playlogs?.length ?? 0) !== (parsed.playlogs?.length ?? 0)) {
    throw Error('有游玩记录无法核对，未覆盖任何数据');
  }
  return cloud ? publicPayload(parsed) : {...data, ...parsed};
}

function publicPayload(data) {
  return {format,formatVersion:1,scores:data.scores,playlogs:data.playlogs??[]};
}

export function planSync(localRaw, remote) {
  const local = parseSnapshot(localRaw);
  const cloud = parseSnapshot(remote?.payload, true);
  const scores = mergeScores(local.scores,cloud.scores);
  const playlogs = mergePlaylogs(cloud.playlogs,local.playlogs);
  const payload = publicPayload({scores,playlogs});
  if (new TextEncoder().encode(JSON.stringify(payload)).length > MAX_SNAPSHOT_BYTES) {
    throw Error('成绩文件超过同步大小限制，本地成绩不受影响');
  }
  return {
    scores,playlogs,payload,revision:remote?.revision??0,
    local,cloud,
    fromCloud:changesBetween(local.scores,scores),
    toCloud:changesBetween(cloud.scores,scores)
  };
}

export async function confirmSync({plan,expectedLocal,readLocal,saveLocal,saveCloud,now=()=>new Date()}) {
  if (readLocal() !== expectedLocal) return 'local-changed';
  if (!plan.scores.length) return 'empty';
  const unchangedCloud = JSON.stringify(plan.payload) === JSON.stringify(publicPayload(plan.cloud));
  if (!unchangedCloud) {
    const revision = await saveCloud(plan.revision,plan.payload);
    if (revision === null) return 'cloud-changed';
    if (!Number.isSafeInteger(revision) || revision < 1) throw Error('云端保存状态无法确认');
  }
  if (readLocal() !== expectedLocal) return unchangedCloud?'local-changed':'local-changed-after-upload';
  saveLocal(JSON.stringify({...plan.local,...plan.payload,updatedAt:now().toISOString()}));
  return 'saved';
}
