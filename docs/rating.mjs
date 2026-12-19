// Modern CHUNITHM single-chart formula, cross-checked against Diving-Fish's
// database/routes/chunithm.py single_ra. Atlas rounds to the nearest
// hundredth (ties up) using the exact integer interpolation ratio.
export function roundRatingCents(numerator, denominator) {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}
export function calculateRating(constant, score) {
  if (!Number.isFinite(constant) || constant <= 0 || constant > 20 || Math.abs(constant*10-Math.round(constant*10)) > 1e-8) {
    throw new RangeError('请输入 0.1–20.0 的定数，最多一位小数。');
  }
  if (!Number.isInteger(score) || score < 0 || score > 1010000) {
    throw new RangeError('分数须为 0–1,010,000 的整数。');
  }
  const t = Math.round(constant*10);
  const points = [[500000,0],[800000,(t-50)*5],[900000,(t-50)*10],
    [925000,(t-30)*10],[975000,t*10],[1000000,t*10+100],
    [1005000,t*10+150],[1007500,t*10+200],[1009000,t*10+215]];
  if (score < 500000) return 0;
  if (score >= 1009000) return (t*10+215)/100;
  for (let i=1; i<points.length; i++) {
    const [x1,y1]=points[i-1], [x2,y2]=points[i];
    if (score < x2) return Math.max(0,roundRatingCents(y1*(x2-x1)+(score-x1)*(y2-y1),x2-x1))/100;
  }
}

// SEGA's points and JC bonus: https://info-chunithm.sega.jp/2088/
// Weights and floor of the combined score: https://gut-gensokyo.tokyo/blog/2017/20171209_chunithm_perfect_math/
// Cabinet rounding corroboration: https://note.com/p_coin2004/n/ne1193335dfa8 (1851 notes, J=20 → 1,009,891).
export function judgmentTolerance(total,target,judgments=[0,0,0]){
  if(!Number.isSafeInteger(total)||total<1||!Number.isSafeInteger(target)||target<0||target>1010000||
    !Array.isArray(judgments)||judgments.length!==3||![...judgments].every(n=>Number.isSafeInteger(n)&&n>=0))
    throw new RangeError('Invalid note count, target score, or judgment counts');
  const notes=BigInt(total),counts=judgments.map(n=>BigInt(n));
  const used=counts.reduce((sum,n)=>sum+n,0n);
  if(used>notes)throw new RangeError('Judgment counts exceed total notes');
  const penalties=[10000n,510000n,1010000n];
  const loss=counts.reduce((sum,n,i)=>sum+n*penalties[i],0n);
  const budget=BigInt(1010000-target)*notes;
  const score=1010000-Number((loss+notes-1n)/notes);
  const independent=(points,notesLeft)=>penalties.map(p=>{
    if(points<0n)return 0;
    const cap=points/p;
    return Number(cap<notesLeft?cap:notesLeft);
  });
  return {max:independent(budget,notes),score,remaining:independent(budget-loss,notes-used),margin:score-target};
}
