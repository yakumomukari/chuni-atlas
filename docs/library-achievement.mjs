const goals={
  s:record=>record.score>=975000,
  sss:record=>record.score>=1007500,
  'sss+':record=>record.score>=1009000,
  fc:record=>Boolean(record.fc_including_aj||record.aj||record.ajc),
  aj:record=>Boolean(record.aj||record.ajc),
};

export function isUnachieved(value){
  return typeof value==='string' && value.startsWith('not-') && Object.hasOwn(goals,value.slice(4));
}
export function validAchievement(value){
  return ['','played','unplayed'].includes(value)||Object.hasOwn(goals,value)||isUnachieved(value);
}
export function matchesAchievement(record,value,excludeUnplayed=false){
  if(value==='played')return Boolean(record);
  if(value==='unplayed')return !record;
  if(isUnachieved(value))return record ? !goals[value.slice(4)](record) : !excludeUnplayed;
  if(Object.hasOwn(goals,value))return Boolean(record && goals[value](record));
  return true;
}
