import type Stripe from 'stripe';
import { billingDatabase, billingMode, stripeClient } from '@/lib/billing/server';
export const runtime='nodejs';
export const maxDuration=60;
export async function POST(request:Request) {
 const secret=process.env.STRIPE_WEBHOOK_SECRET;
 if(!secret) return Response.json({error:'Billing is not configured.'},{status:503});
 const signature=request.headers.get('stripe-signature');
 if(!signature) return Response.json({error:'Missing signature.'},{status:400});
 const stripe=stripeClient(); let event:Stripe.Event;
 try {event=stripe.webhooks.constructEvent(await request.text(),signature,secret);}
 catch {return Response.json({error:'Invalid signature.'},{status:400});}
 const mode=billingMode();
 if(event.livemode!==(mode==='live')) return Response.json({error:'Wrong billing environment.'},{status:400});
 const supported=['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','invoice.paid','invoice.payment_failed'];
 if(!supported.includes(event.type)) return Response.json({received:true});
 try {
  const object=event.data.object as unknown as {id:string;subscription?:string;parent?:{subscription_details?:{subscription?:string}}};
  const subscriptionId=event.type.startsWith('customer.subscription.')?object.id:object.subscription||object.parent?.subscription_details?.subscription;
  if(!subscriptionId) return Response.json({received:true});
  // Retrieve current state instead of trusting potentially delayed snapshots.
  const subscription=await stripe.subscriptions.retrieve(subscriptionId);
  const customer=typeof subscription.customer==='string'?subscription.customer:subscription.customer.id;
  const db=billingDatabase();
  const {data:account,error}=await db.from('billing_accounts').select('workspace_id').eq('mode',mode).eq('customer_id',customer).maybeSingle();
  if(error) throw Error('Database unavailable');
  if(!account) return Response.json({received:true}); // Other products in this Stripe account are out of scope.
  if(subscription.metadata.fresnel_workspace!==account.workspace_id || subscription.items.data.length!==1) throw Error('Subscription does not match studio');
  const item=subscription.items.data[0];
  if(item.quantity!==1) throw Error('Unexpected subscription quantity');
  const {error:saveError}=await db.rpc('apply_billing_subscription',{payload:{mode,event_id:event.id,event_created:event.created,
   customer_id:customer,subscription_id:subscription.id,price_id:item.price.id,status:subscription.status,
   current_period_end:item.current_period_end?new Date(item.current_period_end*1000).toISOString():null,cancel_at_period_end:subscription.cancel_at_period_end}});
  if(saveError) throw Error('Subscription could not be saved');
  return Response.json({received:true});
 } catch {return Response.json({error:'Payment update could not be processed. Retry delivery.'},{status:500});}
}
