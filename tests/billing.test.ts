import test from 'node:test';
import assert from 'node:assert/strict';
import type Stripe from 'stripe';
import { priceAmount, keyMode, canStartSubscription, isSandboxTester, billingSavings } from '../src/lib/billing/model';
import { expireOwnedCheckout } from '../src/lib/billing/checkout';
import { syncCatalog } from '../src/lib/billing/catalog';

test('annual billing uses the annual total and rejects invalid or zero paid prices', () => {
 assert.equal(priceAmount({ monthly: 22, annual: 19 }, 'year'), 22800);
 assert.equal(priceAmount({ monthly: 42, annual: 35 }, 'month'), 4200);
 assert.equal(priceAmount({ monthly: 22, annual: 19.99 }, 'year'), 23988);
 for (const annual of [NaN, Infinity, -1, 0]) assert.throws(() => priceAmount({ monthly: 22, annual }, 'year'));
});
test('only terminal subscriptions allow another checkout; paused or unpaid subscriptions require billing management', () => {
 for (const status of ['active','trialing','past_due','unpaid','paused','incomplete']) assert.equal(canStartSubscription(status),false);
 assert.equal(canStartSubscription('canceled'),true);
 assert.equal(canStartSubscription('incomplete_expired'),true);
 assert.equal(keyMode(['sk','test','placeholder'].join('_')),'test');
 assert.equal(keyMode(['rk','live','placeholder'].join('_')),'live');
 assert.throws(() => keyMode(''));
});
test('catalog adopts the existing exact-name product, reuses prices and creates a new immutable price on an amount change', async () => {
 const products=[{id:'prod_existing',name:'Fresnel Website',metadata:{},active:true}];
 const stored:any[]=[]; let created=0;
 const fake={products:{
  list:()=>({async *[Symbol.asyncIterator](){yield* products;}}),
  retrieve:async()=>products[0], create:async()=>{throw Error('Should adopt existing product');},
 },prices:{list:async()=>({data:stored}),create:async(p:any)=>{created++; const price={id:'price_'+created,...p,recurring:{...p.recurring,interval_count:1,usage_type:'licensed'},billing_scheme:'per_unit'};stored.push(price);return price;}}} as unknown as Stripe;
 const plans=[{id:'independent',name:'Website',monthly:22,annual:19}];
 const first=await syncCatalog(fake,'test',plans,[]);
 assert.equal(created,2); assert.deepEqual(first.map(p=>p.amount),[2200,22800]);
 const retry=await syncCatalog(fake,'test',plans,first);
 assert.equal(created,2);assert.deepEqual(retry,first);
 const changed=await syncCatalog(fake,'test',[{...plans[0],monthly:23}],first);
 assert.equal(created,3); assert.equal(changed[1].price_id,first[1].price_id);
 assert.equal(stored[0].unit_amount,2200,'Existing subscriber price must not be changed');
});
test('catalog rejects duplicate manually created matching products', async()=>{
 const fake={products:{list:()=>({async *[Symbol.asyncIterator](){yield {id:'a',name:'Fresnel Website',metadata:{}};yield {id:'b',name:'Fresnel Website',metadata:{}};}})}} as unknown as Stripe;
 await assert.rejects(syncCatalog(fake,'test',[{id:'independent',name:'Website',monthly:22,annual:19}],[]),/More than one/);
});

test('sandbox invitations require an exact verified email and do not open testing to other accounts',()=>{
 const user={email:'Tester@Example.com',email_confirmed_at:'2026-11-29T00:00:00Z'};
 assert.equal(isSandboxTester(false,user,' tester@example.com, another@example.com '),true);
 assert.equal(isSandboxTester(false,{...user,email_confirmed_at:null},'tester@example.com'),false);
 assert.equal(isSandboxTester(false,{...user,email:'other@example.com'},'tester@example.com'),false);
 assert.equal(isSandboxTester(false,{...user,email:'attacker+tester@example.com'},'tester@example.com'),false);
 assert.equal(isSandboxTester(false,user,''),false);
 assert.equal(isSandboxTester(true,user,''),true);
});
test('annual savings compare twelve monthly payments with the actual annual charge',()=>{
 assert.deepEqual(billingSavings({monthly:22,annual:19}),{yearly:22800,saving:3600,percent:13});
 assert.deepEqual(billingSavings({monthly:42,annual:35}),{yearly:42000,saving:8400,percent:16});
 assert.deepEqual(billingSavings({monthly:69,annual:59}),{yearly:70800,saving:12000,percent:14});
 assert.equal(billingSavings({monthly:22,annual:22}).saving,0);
});

test('changing billing choices expires only the owned open session and never a completed payment',async()=>{
 let expired=0;
 let session={id:'cs_local',status:'open',customer:'cus_owner',client_reference_id:'workspace',metadata:{fresnel_workspace:'workspace'}};
 const fake={checkout:{sessions:{retrieve:async()=>session,expire:async()=>{expired++;}}}} as unknown as Stripe;
 const account={checkout_session:'cs_local',customer_id:'cus_owner'};
 assert.equal(await expireOwnedCheckout(fake,account,'workspace'),true);assert.equal(expired,1);
 session={...session,status:'complete'};
 assert.equal(await expireOwnedCheckout(fake,account,'workspace'),false);assert.equal(expired,1);
 session={...session,status:'open',client_reference_id:'another-studio'};
 await assert.rejects(expireOwnedCheckout(fake,account,'workspace'),/ownership/);assert.equal(expired,1);
 await assert.rejects(expireOwnedCheckout(fake,{...account,customer_id:'another-customer'},'workspace'),/ownership/);
});
