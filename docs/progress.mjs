export function summarizeProgress(charts,scoreMap){
  const result={total:charts.length,recorded:0,s:0,sss:0,aj:0};
  for(const chart of charts){
    const record=scoreMap.get(`${Number(chart.songId)}:${chart.difficultyIndex}`);
    if(!record)continue;
    result.recorded++;
    if(record.score>=975000)result.s++;
    if(record.score>=1007500)result.sss++;
    if(record.aj)result.aj++;
  }
  return result;
}
