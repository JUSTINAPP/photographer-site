import test from 'node:test';
import assert from 'node:assert/strict';
import {salesSnapshot} from '../src/lib/admin-sales';
test('brand sales reporting separates test subscriptions and normalises annual contracts',()=>{
 const result=salesSnapshot([
 {mode:'live',price_id:'annual',status:'active',workspace_id:'a',cancel_at_period_end:true},
 {mode:'live',price_id:'monthly',status:'past_due',workspace_id:'b',cancel_at_period_end:false},
 {mode:'test',price_id:'test',status:'active',workspace_id:'c',cancel_at_period_end:false},
 {mode:'live',price_id:'annual',status:'canceled',workspace_id:'d',cancel_at_period_end:false}],
 [{mode:'live',price_id:'annual',amount:22800,interval:'year'},{mode:'live',price_id:'monthly',amount:4200,interval:'month'}]);
 assert.equal(result.monthlyCents,6100);assert.equal(result.liveCustomers,2);assert.equal(result.testSubscriptions,1);assert.equal(result.pastDue,1);assert.equal(result.cancelling,1);
});
test('missing price data is unavailable rather than an understated revenue figure',()=>{
 assert.equal(salesSnapshot([{mode:'live',price_id:'missing',status:'active',workspace_id:'a',cancel_at_period_end:false}],[]).monthlyCents,null);
});

test('empty live billing data reports zero without treating sandbox revenue as sales',()=>{
 const result=salesSnapshot([{mode:'test',price_id:'test',status:'active',workspace_id:'a',cancel_at_period_end:false}],[{mode:'test',price_id:'test',amount:999999,interval:'month'}]);
 assert.equal(result.monthlyCents,0);assert.equal(result.liveCustomers,0);
});
