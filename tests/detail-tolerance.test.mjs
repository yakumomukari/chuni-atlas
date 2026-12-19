import test from 'node:test';
import assert from 'node:assert/strict';
import {judgmentTolerance} from '../docs/rating.mjs';

test('tolerance truncates the exact weighted score and budgets each judgment independently',()=>{
  assert.equal(judgmentTolerance(1851,1009000,[20,0,0]).score,1009891);
  assert.deepEqual(judgmentTolerance(1528,1009000),{max:[152,2,1],score:1010000,remaining:[152,2,1],margin:1000});
  assert.deepEqual(judgmentTolerance(1528,1009000,[50,2,0]),{max:[152,2,1],score:1009005,remaining:[0,0,0],margin:5});
  assert.deepEqual(judgmentTolerance(1528,1009000,[51,2,0]),{max:[152,2,1],score:1008998,remaining:[0,0,0],margin:-2});
  assert.equal(judgmentTolerance(1010,1009000,[0,0,1]).margin,0);
  assert.equal(judgmentTolerance(1000,1009000,[0,0,1]).margin,-10);
  assert.deepEqual(judgmentTolerance(1528,1010000).max,[0,0,0]);
  assert.deepEqual(judgmentTolerance(3,0,[2,0,0]).remaining,[1,1,1]);
  for(const args of [[0,0],[3,-1],[3,1010001],[3,1.5],[3,0,[2,2,0]],[3,0,[-1,0,0]],[3,0,[,0,0]],[3,0,[0,0]]])
    assert.throws(()=>judgmentTolerance(...args),RangeError);
});
