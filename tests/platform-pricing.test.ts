import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolvePrices} from '../src/lib/platform-pricing';
test('retired database defaults cannot restore the previous Studio and Production offers',()=>{
 const plans=resolvePrices([{id:'independent',monthly:22,annual_monthly:19},{id:'studio',monthly:89,annual_monthly:69},{id:'production',monthly:149,annual_monthly:119}]);
 assert.deepEqual(plans.map(p=>[p.name,p.monthly,p.annual]),[['Website',22,19],['Website Plus',42,35],['Studio',69,59]]);
});
test('new prices can still be published through the existing admin price controls',()=>{
 const plans=resolvePrices([{id:'studio',monthly:44,annual_monthly:36}]);
 assert.equal(plans[1].monthly,44);assert.equal(plans[1].annual,36);assert.equal(plans[2].annual,59);
});
