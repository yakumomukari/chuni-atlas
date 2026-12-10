import assert from 'node:assert/strict';
import {calculateRating as rating} from '../docs/rating.mjs';
for (const [score,expected] of [[0,0],[499999,0],[500000,0],[800000,4.95],
  [900000,9.9],[925000,11.9],[950000,13.4],[975000,14.9],[990000,15.5],
  [999999,15.9],[1000000,15.9],[1004999,16.4],[1005000,16.4],
  [1007499,16.9],[1007500,16.9],[1007549,16.9],[1007550,16.91],[1007551,16.91],[1007600,16.91],
  [1008999,17.05],[1009000,17.05],[1010000,17.05]]) assert.equal(rating(14.9,score),expected,`14.9 / ${score}`);
assert.equal(rating(14.8,1008042),16.85);
assert.equal(rating(14.7,1007776),16.73);
assert.equal(rating(14.9,1006423),16.68);
assert.equal(rating(1,900000),0);
for(const ds of [1,5,13.6,14.9,16])for(const edge of [500000,800000,900000,925000,975000,1000000,1005000,1007500,1009000]){
  assert.ok(rating(ds,edge-1)<=rating(ds,edge));
  assert.ok(rating(ds,edge)<=rating(ds,edge+1));
}
for(const [ds,score]of [[NaN,1000000],[14.95,1000000],[0,1000000],[14.9,1010001],[14.9,-1],[14.9,1000000.5]])assert.throws(()=>rating(ds,score),RangeError);
console.log('Rating thresholds, half-up rounding, cap, reference scores and invalid input passed.');
