import {calculateRating} from './rating.mjs?v=half-up-1';

export function recordRating(chart, record) {
  if (!record || chart.constant == null || chart.difficultyIndex === 5) return null;
  return calculateRating(chart.constant, record.score);
}

export function sortByRecord(charts, getScore, mode) {
  const byRating = mode.startsWith('rating-');
  const direction = mode.endsWith('-asc') ? 1 : -1;
  const ranked = charts.map(chart => {
    const record = getScore(chart);
    const value = byRating ? recordRating(chart, record) : record?.score ?? null;
    return {chart,value};
  });
  ranked.sort((a,b) => {
    if (a.value == null && b.value != null) return 1;
    if (b.value == null && a.value != null) return -1;
    return direction * ((a.value ?? 0) - (b.value ?? 0))
      || Number(a.chart.songId) - Number(b.chart.songId)
      || a.chart.difficultyIndex - b.chart.difficultyIndex;
  });
  return ranked.map(({chart}) => chart);
}
