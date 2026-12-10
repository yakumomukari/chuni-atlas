import {rankFor} from './best-card.mjs?v=fc-badge';

const byId = id => document.getElementById(id);
const chartKey = (id, difficulty) => `${id}:${difficulty}`;
const difficultyNames = ['BASIC','ADVANCED','EXPERT','MASTER','ULTIMA','WORLD’S END'];
const dayOf = play => play.played_at.slice(0,10);
const formatScore = score => score.toLocaleString('en-US');
const dayLength = 86400000;
const numberFormat = new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
let resizeListener;
let themeObserver;

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function playItem(play, chart, showDetails) {
  const item = node('li',null,'history-play');
  const time = node('time',play.played_at.slice(11,19),'history-time');
  time.dateTime = play.played_at;
  const track = node('div',null,'history-track');
  track.dataset.difficulty = play.difficulty_index;
  if (chart?.jacket) {
    const cover = node('img');
    cover.alt = '';
    cover.width = cover.height = 42;
    cover.loading = 'lazy';
    cover.src = '/jackets/'+chart.jacket.split('/').at(-1);
    cover.addEventListener('error',()=>cover.remove(),{once:true});
    track.append(cover);
  }
  const name = chart?.title ?? `歌曲 #${play.music_id}`;
  const trackText = node('div',null,'history-track-text');
  const title = node(chart?'button':'strong',name,'history-song');
  if (chart) {
    title.type = 'button';
    title.onclick = () => showDetails(chart);
  }
  const difficulty = difficultyNames[play.difficulty_index];
  const constant = chart?.constant?.toFixed(1) ?? chart?.level;
  trackText.append(title,node('small',constant?`${difficulty} ${constant}`:difficulty,'history-difficulty'));
  track.append(trackText);

  const performance = node('div',null,'history-performance');
  const badges = node('div',null,'history-badges');
  const status = play.clear===false?'FAILED':play.aj?'ALL JUSTICE':play.fc_including_aj?'FULL COMBO':play.clear?'CLEAR':'';
  badges.append(node('span',rankFor(play.score)));
  if (status) badges.append(node('span',status,status==='FAILED'?'history-failed':''));
  performance.append(node('strong',formatScore(play.score)),badges);
  const rating = play.rating==null?'—':numberFormat.format(play.rating);
  item.append(time,track,performance,node('span',rating,'history-play-rating'));
  item.lastChild.setAttribute('aria-label',`玩家 Rating ${rating}`);
  return item;
}

function drawRating(canvas, points, selectedDay) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height || !points.length) return;
  const scale = Math.min(devicePixelRatio||1,2);
  canvas.width = Math.round(width*scale);
  canvas.height = Math.round(height*scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(canvas.width/width,canvas.height/height);
  const dark = document.documentElement.dataset.theme==='dark';
  const left = 46, right = width-14, top = 12, bottom = height-28;
  const times = points.map(play=>Date.parse(play.played_at));
  const ratings = points.map(play=>play.rating);
  const firstTime = times[0], timeSpan = times.at(-1)-firstTime;
  const min = Math.min(...ratings), max = Math.max(...ratings);
  const step = Math.max(.01, Math.ceil((max-min)/5*100)/100);
  const low = Math.max(0,Math.floor((min-step/2)/step)*step);
  const high = Math.max(low+step*4,Math.ceil(max/step)*step);
  const xAt = index => timeSpan?left+(times[index]-firstTime)/timeSpan*(right-left):(left+right)/2;
  const yAt = rating => bottom-(rating-low)/(high-low)*(bottom-top);

  ctx.strokeStyle = dark?'#4b425b':'#ddd8e7';
  ctx.fillStyle = dark?'#c3b9d0':'#635b73';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const levels = Math.round((high-low)/step);
  for(let i=0;i<=levels;i++){
    const value=low+i*step, y=yAt(value);
    ctx.beginPath();
    ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();
    ctx.fillText(value.toFixed(2),left-7,y);
  }
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText(dayOf(points[0]),left,height-8);
  if(dayOf(points.at(-1))!==dayOf(points[0])){
    ctx.textAlign = 'right';
    ctx.fillText(dayOf(points.at(-1)),right,height-8);
  }

  ctx.strokeStyle = dark?'#c6a0ff':'#6f35b4';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = 2;
  ctx.beginPath();
  points.forEach((play,index)=>{
    if(index===0)ctx.moveTo(xAt(index),yAt(play.rating));
    else ctx.lineTo(xAt(index),yAt(play.rating));
  });
  ctx.stroke();
  const lastSelected = points.findLastIndex(play=>dayOf(play)===selectedDay);
  for(const index of new Set([points.length-1,lastSelected])){
    if(index<0)continue;
    ctx.beginPath();ctx.arc(xAt(index),yAt(points[index].rating),4,0,Math.PI*2);ctx.fill();
  }
}

export function renderPlayHistory(plays, catalog, showDetails) {
  const empty = byId('history-empty');
  const dayPanel = byId('history-plays');
  const ratingPanel = byId('history-rating');
  const date = byId('history-date');
  const previousDate = date.value;
  resizeListener?.disconnect();
  themeObserver?.disconnect();
  empty.hidden = plays.length>0;
  empty.textContent = '暂无逐局记录，请导入含游玩记录的 MU NET 或 Rin 原始 JSON。';
  dayPanel.hidden = plays.length===0;
  if(!plays.length){ratingPanel.hidden=true;return;}

  const days = new Map();
  for(const play of plays){
    const day=dayOf(play);
    if(!days.has(day))days.set(day,[]);
    days.get(day).push(play);
  }
  const dates = [...days.keys()].sort();
  const chartMap = new Map(catalog.map(chart=>[chartKey(Number(chart.songId),chart.difficultyIndex),chart]));
  date.replaceChildren(...dates.slice().reverse().map(day=>new Option(`${day}（${days.get(day).length} 局）`,day)));
  date.value = days.has(previousDate)?previousDate:dates.at(-1);
  const range = byId('history-rating-range');
  const canvas = byId('history-rating-chart');
  const rated = plays.filter(play=>play.rating!=null);
  const prev = byId('history-prev'), next = byId('history-next');
  ratingPanel.hidden = rated.length===0;

  function chartPoints(){
    if(range.value==='all'||!rated.length)return rated;
    const start=Date.parse(dates.at(-1)+'T00:00:00Z')-(Number(range.value)-1)*dayLength;
    return rated.filter(play=>Date.parse(dayOf(play)+'T00:00:00Z')>=start);
  }

  function renderChart(){
    const points=chartPoints();
    const summary=byId('history-rating-summary');
    canvas.hidden=!points.length;
    if(!points.length){summary.textContent='这段日期没有 Rating 记录。';return;}
    const first=points[0].rating, last=points.at(-1).rating;
    const difference=last-first;
    summary.textContent=`${numberFormat.format(first)} → ${numberFormat.format(last)}（${difference>=0?'+':''}${difference.toFixed(2)}） · ${points.length} 局`;
    drawRating(canvas,points,date.value);
  }

  function renderDay(){
    const index = dates.indexOf(date.value);
    prev.disabled=index<=0;
    next.disabled=index>=dates.length-1;
    const records=days.get(date.value);
    const unique=new Set(records.map(play=>play.music_id));
    byId('history-day-summary').textContent=`${records.length} 局 · ${unique.size} 首歌`;
    byId('history-list').replaceChildren(...records.slice().reverse().map(play=>
      playItem(play,chartMap.get(chartKey(play.music_id,play.difficulty_index)),showDetails)));
    renderChart();
  }

  date.onchange=renderDay;
  prev.onclick=()=>{date.value=dates[dates.indexOf(date.value)-1];renderDay();};
  next.onclick=()=>{date.value=dates[dates.indexOf(date.value)+1];renderDay();};
  range.onchange=renderChart;
  if(rated.length){
    resizeListener=new ResizeObserver(renderChart);
    resizeListener.observe(canvas.parentElement);
    themeObserver=new MutationObserver(renderChart);
    themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  }
  renderDay();
}
