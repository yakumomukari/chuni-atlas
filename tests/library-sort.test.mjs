import assert from 'node:assert/strict';
import {sortByRecord} from '../docs/library-sort.mjs';

const charts = [
  {songId:'1',difficultyIndex:3,constant:15},
  {songId:'2',difficultyIndex:3,constant:12},
  {songId:'3',difficultyIndex:5,constant:null},
  {songId:'4',difficultyIndex:3,constant:14},
  {songId:'5',difficultyIndex:3,constant:14},
  {songId:'6',difficultyIndex:2,constant:null},
];
const records = new Map([['1',1000000],['2',1009000],['3',1005000],['4',0],['6',1000000]]);
const getScore = chart => records.has(chart.songId) ? {score:records.get(chart.songId)} : undefined;
const order = mode => sortByRecord(charts,getScore,mode).map(chart => Number(chart.songId));

assert.deepEqual(order('score-desc'),[2,3,1,6,4,5]);
assert.deepEqual(order('score-asc'),[4,1,6,3,2,5]);
assert.deepEqual(order('rating-desc'),[1,2,4,3,5,6]);
assert.deepEqual(order('rating-asc'),[4,2,1,3,5,6]);
