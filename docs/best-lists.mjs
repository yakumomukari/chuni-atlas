import {calculateRating,roundRatingCents} from './rating.mjs?v=half-up-1';

export const VERSIONS=['無印','PLUS','AIR','AIR+','STAR','STAR+','AMAZON','AMAZON+','CRYSTAL','CRYSTAL+','PARADISE','PARADISE×','NEW','NEW+','SUN','SUN+','LUMINOUS','LUMINOUS+','VERSE','X-VERSE','X-VERSE-X','Mate','Mate PLUS'];

export function buildBestLists(charts,scores,newVersion){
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
  const compare=(a,b)=>b.cents-a.cents||b.score-a.score||Number(a.chart.songId)-Number(b.chart.songId)||a.chart.difficultyIndex-b.chart.difficultyIndex;
  old.sort(compare);fresh.sort(compare);
  const b30=old.slice(0,30),n20=fresh.slice(0,20),bSum=b30.reduce((sum,x)=>sum+x.cents,0),nSum=n20.reduce((sum,x)=>sum+x.cents,0);
  return {b30,n20,b30Reserve:old.slice(30,45),n20Reserve:fresh.slice(20,35),rating:roundRatingCents(bSum+nSum,50)/100,b30Average:roundRatingCents(bSum,30)/100,n20Average:roundRatingCents(nSum,20)/100,
    unmatched,missingConstant,worldsEnd,laterVersion,retired};
}
