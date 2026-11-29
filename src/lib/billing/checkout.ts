import type Stripe from 'stripe';

export async function expireOwnedCheckout(stripe: Stripe, account: {checkout_session:string|null;customer_id:string|null}, workspace:string) {
 if(!account.checkout_session || !account.customer_id) throw Error('Previous checkout is still being prepared.');
 const session=await stripe.checkout.sessions.retrieve(account.checkout_session);
 const customer=typeof session.customer==='string'?session.customer:session.customer?.id;
 if(customer!==account.customer_id || session.client_reference_id!==workspace || session.metadata?.fresnel_workspace!==workspace) throw Error('Checkout ownership mismatch.');
 if(session.status==='complete') return false;
 if(session.status==='open') await stripe.checkout.sessions.expire(session.id);
 return true;
}
