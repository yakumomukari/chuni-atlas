import {calculateRating,roundRatingCents} from './rating.mjs?v=half-up-1';

export const VERSIONS=['無印','PLUS','AIR','AIR+','STAR','STAR+','AMAZON','AMAZON+','CRYSTAL','CRYSTAL+','PARADISE','PARADISE×','NEW','NEW+','SUN','SUN+','LUMINOUS','LUMINOUS+','VERSE','X-VERSE','X-VERSE-X','Mate','Mate PLUS'];

const compare=(a,b)=>b.cents-a.cents||b.score-a.score||Number(a.chart.songId)-Number(b.chart.songId)||a.chart.difficultyIndex-b.chart.difficultyIndex;
const sumCents=rows=>rows.reduce((sum,x)=>sum+x.cents,0);

export function buildBestLists(charts,scores,newVersion,{includeAll=false}={}){
  const index=new Map(charts.filter(c=>c.difficultyIndex!==5).map(c=>[`${Number(c.songId)}:${c.difficultyIndex}`,c]));
  const unique=new Map();
  for(const s of scores.filter(s=>!s.unmatched)){const key=`${s.music_id}:${s.difficulty_index}`,prev=unique.get(key);if(!prev||s.score>prev.score)unique.set(key,s);}
  const old=[],fresh=[];let unmatched=scores.filter(s=>s.unmatched).length,missingConstant=0,worldsEnd=0,retired=0;
  const versionIndex=VERSIONS.indexOf(newVersion);let laterVersion=0;
  for(const s of unique.values()){
    if(s.difficulty_index===5){worldsEnd++;continue;}
    const chart=index.get(`${s.music_id}:${s.difficulty_index}`);
    if(!chart){unmatched++;continue;}
    if(VERSIONS.indexOf(chart.version)>versionIndex&&versionIndex>=0){laterVersion++;continue;}
    if(newVersion==='Mate PLUS'&&chart.playable===false){retired++;continue;}
    const isMate=newVersion==='Mate'&&Object.hasOwn(chart,'mateConstant');
    const constant=isMate?chart.mateConstant:chart.constant;
    if(constant===null||constant===undefined){missingConstant++;continue;}
    const rating=calculateRating(constant,s.score);
    const item={chart:isMate?{...chart,constant,level:chart.mateLevel??chart.level}:chart,score:s.score,rating,cents:Math.round(rating*100),record:s};
    (chart.version===newVersion?fresh:old).push(item);
  }
  old.sort(compare);fresh.sort(compare);
  const b30=old.slice(0,30),n20=fresh.slice(0,20),bSum=sumCents(b30),nSum=sumCents(n20);
  return {b30,n20,b30Reserve:old.slice(30,45),n20Reserve:fresh.slice(20,35),rating:roundRatingCents(bSum+nSum,50)/100,b30Average:roundRatingCents(bSum,30)/100,n20Average:roundRatingCents(nSum,20)/100,
    unmatched,missingConstant,worldsEnd,laterVersion,retired,...(includeAll?{allB30:old,allN20:fresh}:{})};
}

// Forecast a hypothetical candidate's rank without replacing a better saved PB.
// Pool gains are computed with the canonical version constant, not a manual what-if constant.
export function makePushProjection(charts,scores,newVersion,chart){
  const fallback={pool:null,version:newVersion,constant:null,reason:null,project:null};
  if(chart.difficultyIndex===5)return {...fallback,reason:'WORLD’S END 不计 Rating'};
  const matches=c=>Number(c.songId)===Number(chart.songId)&&c.difficultyIndex===chart.difficultyIndex;
  const canonical=charts.findLast(matches);
  if(!canonical)return {...fallback,reason:'未匹配到曲库谱面'};
  const constant=newVersion==='Mate'&&Object.hasOwn(canonical,'mateConstant')?canonical.mateConstant:canonical.constant;
  const unavailable=reason=>({...fallback,constant:constant??null,reason});
  const versionIndex=VERSIONS.indexOf(newVersion);
  if(versionIndex>=0&&VERSIONS.indexOf(canonical.version)>versionIndex)return unavailable('该谱面晚于所选版本');
  if(newVersion==='Mate PLUS'&&canonical.playable===false)return unavailable('该谱面已退出当前曲库');
  if(constant==null)return unavailable('未确认定数，不计入成绩池');
  const isNew=canonical.version===newVersion, pool=isNew?'N20':'B30', limit=isNew?20:30;
  const baseline=buildBestLists(charts,scores,newVersion,{includeAll:true});
  const projectedRows=isNew?baseline.allN20:baseline.allB30;
  const before=projectedRows.slice(0,limit), beforeSum=sumCents(before);
  const otherSum=sumCents(isNew?baseline.b30:baseline.n20);
  const beforeAverage=isNew?baseline.n20Average:baseline.b30Average;
  const rivals=projectedRows.filter(row=>!matches(row.chart));
  const old=projectedRows.find(row=>matches(row.chart));
  const entry=score=>({chart:canonical,score,cents:Math.round(calculateRating(constant,score)*100)});
  const rankOf=row=>{
    let lo=0,hi=rivals.length;
    while(lo<hi){const mid=Math.floor((lo+hi)/2);if(compare(rivals[mid],row)<0)lo=mid+1;else hi=mid;}
    return lo+1;
  };
  const floor=rivals[limit-1];
  let minScore=null;
  if(!floor)minScore=0;
  else if(compare(entry(1010000),floor)<0){
    let lo=0,hi=1010000;
    while(lo<hi){const mid=Math.floor((lo+hi)/2);if(compare(entry(mid),floor)<0)hi=mid;else lo=mid+1;}
    minScore=lo;
  }
  return {pool,version:newVersion,constant,reason:null,project(target){
    const hypothetical=entry(target),rank=rankOf(hypothetical);
    const PBProtected=old!=null&&old.score>target;
    let sum=beforeSum;
    if(!PBProtected){
      const rows=rivals.slice(0,limit);
      if(rank<=limit)rows.splice(rank-1,0,hypothetical);
      sum=sumCents(rows.slice(0,limit));
    }
    return {rank,limit,minScore:rank>limit?minScore:null,
      poolDelta:(roundRatingCents(sum,limit)-Math.round(beforeAverage*100))/100,
      totalDelta:(roundRatingCents(sum+otherSum,50)-Math.round(baseline.rating*100))/100,PBProtected};
  }};
}
