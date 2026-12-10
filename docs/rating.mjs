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
