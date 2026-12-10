function recordTime(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) return null;
  const timestamp = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : value+'Z';
  return Number.isFinite(Date.parse(timestamp)) ? timestamp : null;
}

function integer(value) {
  return typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
}

export function readPlaylogs(rows, normalized = false) {
  if (!Array.isArray(rows)) return [];
  return mergePlaylogs([],rows.flatMap(row => {
    if (!row || typeof row !== 'object') return [];
    const played_at = normalized ? recordTime(row.played_at) : recordTime(row.userPlayDate) ?? recordTime(row.playDate);
    const music_id = integer(normalized ? row.music_id : row.musicId);
    const difficulty_index = integer(normalized ? row.difficulty_index : row.level);
    const score = integer(row.score);
    if (!played_at || !Number.isSafeInteger(music_id) || music_id<0 ||
      !Number.isInteger(difficulty_index) || difficulty_index<0 || difficulty_index>5 ||
      !Number.isInteger(score) || score<0 || score>1010000) return [];
    const rawRating = integer(row.playerRating);
    const rating = normalized ? row.rating : Number.isSafeInteger(rawRating) ? rawRating/100 : undefined;
    const clear = normalized ? row.clear : row.isClear;
    const aj = (normalized ? row.aj : row.isAllJustice) === true || (normalized ? row.aj : row.isAllJustice) === 1;
    const combo = normalized ? row.fc_including_aj : row.isFullCombo;
    return [{
      played_at,music_id,difficulty_index,score,aj,fc_including_aj:aj||combo===true||combo===1,
      ...(Number.isFinite(rating)&&rating>=0&&rating<=100?{rating}:{}),
      ...(clear===true||clear===1?{clear:true}:clear===false||clear===0?{clear:false}:{}),
    }];
  }));
}

export function mergePlaylogs(previous = [], incoming = []) {
  const unique = new Map();
  for (const row of [...previous,...incoming]) {
    const key = `${Date.parse(row.played_at)}:${row.music_id}:${row.difficulty_index}:${row.score}`;
    const old = unique.get(key);
    unique.set(key,old?{...old,...row,aj:old.aj||row.aj,fc_including_aj:old.fc_including_aj||row.fc_including_aj}:row);
  }
  return [...unique.values()].sort((a,b)=>Date.parse(a.played_at)-Date.parse(b.played_at));
}

export function clearFromPlaylogs(score, plays) {
  if (!plays?.length) return undefined;
  if (plays.some(play=>play.clear===true)) return 'clear';
  if (score.play_count_known && score.play_count>0 && plays.length>=score.play_count &&
      plays.every(play=>play.clear===false) && plays.some(play=>play.score===score.score)) return 'failed';
  return undefined;
}
