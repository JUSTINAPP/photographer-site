'use server';
import { redirect } from 'next/navigation';
import { requireStudioAccess } from '@/lib/supabase';
import { billingDatabase, billingMode, billingOrigin, checkoutEnabled, sandboxAccess, stripeClient } from '@/lib/billing/server';
import { canStartSubscription, priceAmount, validPlan } from '@/lib/billing/model';
import { expireOwnedCheckout } from '@/lib/billing/checkout';
import { publicPrices } from '@/lib/platform-pricing';

export async function startCheckout(form: FormData) {
  const { db, user, workspace, platformAdmin } = await requireStudioAccess('owner');
  if (form.get('workspace') !== workspace.id) redirect('/studio/billing?notice=changed');
  if (!checkoutEnabled(sandboxAccess(platformAdmin, user))) redirect('/studio/billing?notice=disabled');
  const plan = String(form.get('plan'));
  const interval = String(form.get('interval'));
  if (!validPlan(plan) || (interval !== 'month' && interval !== 'year')) redirect('/studio/billing?notice=invalid');
  let destination = '';
  try {
    const stripe = stripeClient(); const mode = billingMode(); const service = billingDatabase();
    const { data: price, error } = await service.from('billing_prices').select('*').eq('mode', mode).eq('plan', plan).eq('interval', interval).eq('current', true).single();
    const displayed = (await publicPrices()).find(p => p.id === plan)!;
    if (error || !price || (mode === 'live' && Number(price.amount) !== priceAmount(displayed, interval))) throw Error('Pricing is not synced.');
    const previous = await service.from('billing_accounts').select('customer_id,checkout_session,checkout_price,checkout_attempt,checkout_expires_at')
      .eq('mode',mode).eq('workspace_id',workspace.id).maybeSingle();
    if(previous.error) throw Error('Billing account could not be checked.');
    if(previous.data?.checkout_price && previous.data.checkout_price !== price.price_id
      && Date.parse(previous.data.checkout_expires_at || '') > Date.now()) {
      const expired = await expireOwnedCheckout(stripe,previous.data,workspace.id);
      if(!expired) redirect('/studio/billing?notice=existing');
      const reset=await service.from('billing_accounts').update({checkout_expires_at:null})
        .eq('mode',mode).eq('workspace_id',workspace.id).eq('checkout_attempt',previous.data.checkout_attempt);
      if(reset.error) throw Error('Previous checkout could not be released.');
    }
    const reserved = await db.rpc('reserve_billing_checkout', { studio: workspace.id, billing_mode: mode, stripe_price: price.price_id });
    if (reserved.error || !reserved.data) redirect('/studio/billing?notice=open');
    const account = reserved.data;
    let customer = account.customer_id as string | null;
    if (!customer) {
      const created = await stripe.customers.create({ email: user.email, metadata: { fresnel_workspace: workspace.id } }, { idempotencyKey: `fresnel-customer-${mode}-${workspace.id}` });
      customer = created.id;
      const saved = await service.from('billing_accounts').update({ customer_id: customer }).eq('mode', mode).eq('workspace_id', workspace.id);
      if (saved.error) throw Error('Customer could not be saved.');
    }
    // Check Stripe directly so delayed webhooks cannot create a second subscription.
    for await (const subscription of stripe.subscriptions.list({ customer, status: 'all', limit: 100 })) {
      if (!canStartSubscription(subscription.status)) redirect('/studio/billing?notice=existing');
    }
    const origin = billingOrigin();
    const session = await stripe.checkout.sessions.create({
      customer, mode: 'subscription', line_items: [{ price: price.price_id, quantity: 1 }],
      client_reference_id: workspace.id,
      metadata: { fresnel_workspace: workspace.id },
      subscription_data: { metadata: { fresnel_workspace: workspace.id } },
      automatic_tax: { enabled: false },
      expires_at: Math.floor(Date.parse(account.checkout_expires_at) / 1000),
      success_url: `${origin}/studio/billing?notice=processing`,
      cancel_url: `${origin}/studio/billing?notice=cancelled`,
      integration_identifier: 'fresnel_checkout_qzmdwkra',
    }, { idempotencyKey: `fresnel-checkout-${mode}-${account.checkout_attempt}` });
    if (!session.url || session.status !== 'open') redirect('/studio/billing?notice=processing');
    const saved = await service.from('billing_accounts').update({ checkout_session: session.id }).eq('mode', mode).eq('workspace_id', workspace.id).eq('checkout_attempt', account.checkout_attempt);
    if (saved.error) throw Error('Checkout could not be saved.');
    destination = session.url;
  } catch (error) {
    // Preserve Next redirects, but never expose Stripe errors or credentials to the browser.
    if (error instanceof Error && error.message === 'NEXT_REDIRECT') throw error;
    redirect('/studio/billing?notice=error');
  }
  redirect(destination);
}

export async function openBillingPortal(form: FormData) {
  const { db, user, workspace, platformAdmin } = await requireStudioAccess('owner');
  if (form.get('workspace') !== workspace.id) redirect('/studio/billing?notice=changed');
  if (!checkoutEnabled(sandboxAccess(platformAdmin, user))) redirect('/studio/billing?notice=disabled');
  let destination = '';
  try {
    const { data, error } = await db.from('billing_accounts').select('customer_id').eq('workspace_id', workspace.id).eq('mode', billingMode()).single();
    if (error || !data?.customer_id) throw Error('No customer.');
    const configuration = process.env.STRIPE_PORTAL_CONFIGURATION_ID;
    if (!configuration) throw Error('Configure the billing portal first.');
    const session = await stripeClient().billingPortal.sessions.create({ customer: data.customer_id, configuration, return_url: `${billingOrigin()}/studio/billing` });
    destination = session.url;
  } catch { redirect('/studio/billing?notice=portal'); }
  redirect(destination);
}
