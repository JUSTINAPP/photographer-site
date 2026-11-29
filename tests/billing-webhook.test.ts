import test from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import { POST } from '../src/app/api/stripe/webhook/route';

test('payment notifications reject missing/invalid signatures and the wrong environment before any database access', async()=>{
 const previous={key:process.env.STRIPE_SECRET_KEY,secret:process.env.STRIPE_WEBHOOK_SECRET};
 process.env.STRIPE_SECRET_KEY=['sk','test','placeholder'].join('_');
 process.env.STRIPE_WEBHOOK_SECRET='local-not-a-real-signing-secret';
 try {
  assert.equal((await POST(new Request('https://example.com/api/stripe/webhook',{method:'POST',body:'{}'}))).status,400);
  assert.equal((await POST(new Request('https://example.com/api/stripe/webhook',{method:'POST',body:'{}',headers:{'stripe-signature':'invalid'}}))).status,400);
  const stripe=new Stripe(process.env.STRIPE_SECRET_KEY);
  async function signed(livemode:boolean){
   const payload=JSON.stringify({id:'evt_local',object:'event',type:'product.updated',livemode,data:{object:{id:'prod_local'}}});
   const signature=stripe.webhooks.generateTestHeaderString({payload,secret:process.env.STRIPE_WEBHOOK_SECRET!});
   return POST(new Request('https://example.com/api/stripe/webhook',{method:'POST',body:payload,headers:{'stripe-signature':signature}}));
  }
  assert.equal((await signed(true)).status,400);
  assert.equal((await signed(false)).status,200,'Unrelated, correctly signed events should be acknowledged without processing');
 } finally {
  for(const [name,value] of [['STRIPE_SECRET_KEY',previous.key],['STRIPE_WEBHOOK_SECRET',previous.secret]]) {
   if(value===undefined) delete process.env[name!];else process.env[name!]=value;
  }
 }
});
