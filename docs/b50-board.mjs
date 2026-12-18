import {showJacket} from './jacket-assets.mjs';
import {rankFor} from './best-card.mjs';

const make=(tag,cls,value)=>{
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(value!==undefined)node.textContent=value;
 return node;
};
const groups=[['B30','旧曲',30,'b30','b30Average'],['N20','新曲',20,'n20','n20Average']];
const sorts={rating:(a,b)=>b.entry.rating-a.entry.rating,score:(a,b)=>b.entry.score-a.entry.score,
 constant:(a,b)=>b.entry.chart.constant-a.entry.chart.constant,title:(a,b)=>a.entry.chart.title.localeCompare(b.entry.chart.title)};
const fmt=value=>value.toFixed(2);

export function mountBoard(root,{result,version,player,onChart,onImport}){
 const header=make('section','b50-hero');
 const lead=make('div','b50-lead');
 lead.append(make('small','',`CHUNITHM / 日版 · ${version}`),make('h2','',player),make('strong','b50-total',fmt(result.rating)),make('span','','B50 Rating'));
 const figures=make('div','b50-figures');
 for(const [name,kind,limit,key,avg] of groups){
  const list=result[key],box=make('div','b50-figure');
  box.append(make('small','',`${name} · ${kind} · ${list.length}/${limit}`),make('strong','',fmt(result[avg])),
   make('span','',list.length===limit?`地板 ${fmt(list.at(-1).rating)}`:'未满 · 空位按 0 计'));
  figures.append(box);
 }
 if(onImport){
  const action=make('button','atlas-primary b50-import','导入成绩');action.type='button';action.onclick=onImport;
  lead.append(action);
 }
 header.append(lead,figures);
 const controls=make('div','b50-controls'), search=make('input'),sort=make('select'),scope=make('div','b50-tabs');
 search.type='search';search.placeholder='搜索曲名、作曲者';search.setAttribute('aria-label','搜索成绩');
 sort.setAttribute('aria-label','成绩排序');
 for(const [k,v] of [['rating','单曲 Rating'],['score','分数'],['constant','谱面定数'],['title','曲名']])sort.add(new Option(v,k));
 const output=make('div','b50-groups');
 const keys=[['all','全部'],['b30','B30'],['n20','N20']];
 if(result.b30Reserve||result.n20Reserve)keys.push(['reserve','候补']);
 let scopeKey='all';
 for(const [key,label] of keys){
  const button=make('button','',label);button.type='button';button.dataset.key=key;
  button.onclick=()=>{scopeKey=key;draw();};scope.append(button);
 }
 controls.append(scope,search,sort);root.replaceChildren(header);
 if(onImport)return;
 root.append(controls,output);
 function draw(){
  for(const b of scope.children)b.setAttribute('aria-pressed',String(b.dataset.key===scopeKey));
  output.replaceChildren();
  const q=search.value.trim().toLowerCase();
  for(const [name,kind,limit,key] of groups){
   if(!['all','reserve',key].includes(scopeKey))continue;
   const reserve=scopeKey==='reserve',list=(result[reserve?key+'Reserve':key]??[])
    .map((entry,i)=>({entry,position:i+1+(reserve?limit:0)}))
    .filter(({entry:{chart}})=>[chart.title,chart.artist,chart.songId].some(value=>String(value??'').toLowerCase().includes(q)))
    .sort(sorts[sort.value]);
   const section=make('section','b50-section'), grid=make('div','b50-grid');
   const heading=make('header','b50-heading');
   heading.append(make('h2','',reserve?`${name} 候补`:`${name} · ${kind}`),make('span','',reserve?`${list.length} 张 · 不计入 Rating`:`${list.length} / ${limit}`));
   section.append(heading,grid);
   if(!list.length)grid.append(make('p','b50-empty',q?'没有匹配的谱面':reserve?'暂无候补':'暂无计入成绩'));
   for(const {entry,position} of list)grid.append(card(entry,position,onChart,reserve?result[key].at(-1):null));
   output.append(section);
  }
 }
 search.oninput=draw;sort.onchange=draw;draw();
}

function card({chart,score,rating,record={}},position,onChart,floor){
 const row=make(onChart?'button':'article','b50-card');
 row.dataset.diff=chart.difficultyIndex;
 if(onChart){row.type='button';row.onclick=()=>onChart(chart);}
 const cover=make('span','b50-cover','♪');
 if(chart.jacket){
  const img=make('img'); img.alt='';img.loading='lazy';img.decoding='async';cover.replaceChildren(img);
  showJacket(img,chart,undefined,()=>cover.replaceChildren('♪'));
 }
 const info=make('span','b50-card-info'), tags=make('span','b50-tags');
 const badge=label=>{const b=make('span','atlas-badge',label);b.dataset.achievement=label;return b;};
 tags.append(make('span','b50-diff',`${chart.difficulty} ${chart.constant.toFixed(1)}`),badge(rankFor(score)));
 if(record.ajc||record.aj||record.fc_including_aj)tags.append(badge(record.ajc?'AJC':record.aj?'AJ':'FC'));
 info.append(make('strong','b50-name',chart.title),make('span','b50-score',score.toLocaleString('en-US')),tags);
 if(floor)info.append(make('small','b50-gap',rating===floor.rating?'与地板同 Rating，按分数等规则排序':`离地板 ${fmt(Math.max(0,floor.rating-rating))} Rating`));
 const value=make('span','b50-value');value.append(make('small','',`#${position}`),make('strong','',fmt(rating)));
 row.append(cover,info,value);return row;
}
