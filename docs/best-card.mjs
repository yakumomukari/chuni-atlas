export function rankFor(score){for(const [rank,min] of [['SSS+',1009000],['SSS',1007500],['SS+',1005000],['SS',1000000],['S+',990000],['S',975000],['AAA',950000],['AA',925000],['A',900000],['BBB',800000],['BB',700000],['B',600000],['C',500000]])if(score>=min)return rank;return 'D';}

const difficultyColors = [
  ['#178554','#105f40'],
  ['#b36809','#874605'],
  ['#d52931','#a8182b'],
  ['#851bd2','#5e119e'],
  ['#393544','#1c1925'],
  ['#575eae','#34376b'],
];

const sssColors = ['#ebc3ff','#fbecad','#19345d'];

const statusBadges = {
  ajc: ['AJC','#a9f5fa','#f8bae9','#2d2159'],
  aj: ['ALL JUSTICE','#ffd0ff','#ff8ed3','#54163f'],
  fc: ['FULL COMBO',...sssColors],
  catastrophy: ['CATASTROPHY','#edb9ff','#c49afc','#391960'],
  absolutep: ['ABSOLUTE+','#ffa4c1','#f28dee','#511647'],
  absolute: ['ABSOLUTE','#ffb0a9','#ff827e','#581721'],
  brave: ['BRAVE','#ffce91','#ff9a50','#582900'],
  hard: ['HARD','#ffc986','#ffac44','#5a2900'],
  clear: ['CLEAR','#fff48a','#ffcf39','#442700'],
  failed: ['FAILED','#e6e3eb','#c9c2d2','#3d3349'],
};

function badge([label,start,end,ink,border='#978a9d']) {
  return {label,start,end,ink,border};
}

export function presentBestCard(entry, position) {
  return presentChartCard(entry,`#${position}`);
}

export function presentChartCard({chart,score,rating,record = {}}, position) {
  const [tone,shade] = difficultyColors[chart.difficultyIndex] ?? difficultyColors[4];
  const status = record.ajc ? 'ajc' : record.aj ? 'aj' : record.fc_including_aj ? 'fc' : record.clear;
  const played = score != null;
  const rank = played ? rankFor(score) : '';
  const grade = rank === 'SSS+' ? [rank,'#aff3ff','#f3a7ef','#27215c']
    : rank === 'SSS' ? [rank,...sssColors]
    : [rank,'#fff0a0','#ffcf52','#472900','#ac740e'];
  const difficulty = chart.difficulty === 'WORLDS_END' ? 'WORLD’S END' : chart.difficulty;
  const level = chart.difficultyIndex === 5 ? `☆${chart.stars}` : chart.level;
  const constant = chart.constant == null ? level : chart.constant.toFixed(1);
  return {
    tone,shade,position,title:chart.title,score:played ? score.toLocaleString('en-US') : '------',
    difficulty:constant ? `${difficulty} ${constant}` : difficulty,
    rating:rating == null ? '' : `Rating ${rating.toFixed(2)}`,
    status:played ? badge(statusBadges[status] ?? statusBadges.clear) : null,
    grade:played ? badge(grade) : null,
  };
}
