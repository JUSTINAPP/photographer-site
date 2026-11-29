import Link from 'next/link';
import BillingPlans from '@/components/BillingPlans';
import StudioShell from '@/components/StudioShell';
import { SubmitButton } from '@/components/ActionFeedback';
import { requireStudioAccess } from '@/lib/supabase';
import { publicPrices } from '@/lib/platform-pricing';
import { billingMode, checkoutEnabled, sandboxAccess, billingDatabase } from '@/lib/billing/server';
import { startCheckout, openBillingPortal } from './actions';
const notices: Record<string,string> = {
 changed:'The active studio changed. Please choose your plan again.', disabled:'Checkout is not available yet.', invalid:'Choose a plan and billing period.',
 open:'A checkout is already open. Reopen the same plan and billing period, or wait up to 40 minutes before choosing another.',
 existing:'This studio already has a subscription. Use Manage billing to view it or update your payment details.',
 processing:'Stripe is confirming your subscription. Refresh this page shortly to see the confirmed status. Your plan is activated only after payment confirmation.',
 cancelled:'Checkout was closed. You have not started a new subscription. You can reopen the same checkout below.',
 error:'Checkout could not be opened. Please try again. If this continues, contact Fresnel support.',
 portal:'Billing management is not available yet. Please contact Fresnel support.',
};
export default async function Billing({searchParams}:{searchParams:Promise<{notice?:string}>}) {
 const {db,user,workspace,platformAdmin}=await requireStudioAccess('owner');
 const canTest=sandboxAccess(platformAdmin,user);
 let catalogReady=true;
 let enabled=false; let mode:'test'|'live'='test';
 try { mode=billingMode(); enabled=checkoutEnabled(canTest); } catch { /* Unconfigured installations remain usable. */ }
 const [websitePrices,subscriptions,account,params]=await Promise.all([
  publicPrices(),db.from('billing_subscriptions').select('*').eq('workspace_id',workspace.id).eq('mode',mode).order('updated_at',{ascending:false}),
  db.from('billing_accounts').select('customer_id').eq('workspace_id',workspace.id).eq('mode',mode).maybeSingle(),searchParams,
 ]);
 let prices = websitePrices;
 if(mode==='test'&&canTest) {
  try {
  const rows=await billingDatabase().from('billing_prices').select('plan,interval,amount').eq('mode','test').eq('current',true);
  catalogReady=!rows.error&&rows.data?.length===6;
  prices=prices.map(p=>({...p,monthly:Number(rows.data?.find(r=>r.plan===p.id&&r.interval==='month')?.amount??p.monthly*100)/100,
   annual:Number(rows.data?.find(r=>r.plan===p.id&&r.interval==='year')?.amount??p.annual*1200)/1200}));
  } catch { catalogReady=false; }
 }
 const ready=enabled&&catalogReady&&!subscriptions.error&&!account.error;
 const current=subscriptions.data?.find(s=>!['canceled','incomplete_expired'].includes(s.status));
 return <StudioShell active="Billing" email={user.email}>
  <div className="studio-page-heading"><div><h1>Plan and billing</h1><p>Choose your website and creative tools. All prices are in Australian dollars.</p></div></div>
  {params.notice&&notices[params.notice]&&<p className="studio-panel" role="status">{notices[params.notice]}</p>}
  {!ready&&<section className="studio-panel billing-availability" role="status"><h2>{mode==='test'&&!canTest?'Test checkout is by invitation':'Checkout is not ready yet'}</h2><p>{mode==='test'&&!canTest?'Fresnel is currently testing payments. This account needs to be approved for sandbox testing before it can continue. You can keep building your website in the meantime.':'Your studio is available while payment setup is completed. No payment will be taken here. Please contact Fresnel if you expected checkout to be available.'}</p></section>}
  {mode==='test'&&canTest&&<p className="studio-panel">Sandbox billing · test payments only. Test subscriptions do not change a studio’s live plan.</p>}
  {current&&<section className="studio-panel"><h2>{prices.find(p=>p.id===current.plan)?.name || 'Your plan'}</h2><p>Payment status: {String(current.status).replaceAll('_',' ')}.</p>{current.current_period_end&&<p>{current.cancel_at_period_end?'Scheduled to end':'Current period ends'} {new Date(current.current_period_end).toLocaleDateString('en-AU',{timeZone:'Australia/Sydney'})}.</p>}<p>Subscription changes are confirmed by Stripe. Storage and AI allowances remain proposed; they are not yet enforced by plan.</p></section>}
  {account.data?.customer_id&&ready&&<section className="studio-panel"><h2>Manage your subscription</h2><p>View invoices, update your payment method or cancel at the end of your paid period.</p><form action={openBillingPortal}><input type="hidden" name="workspace" value={workspace.id}/><SubmitButton className="secondary-button">Manage billing</SubmitButton></form></section>}
  {!current&&<BillingPlans prices={prices} workspace={workspace.id} ready={ready} sandbox={mode==='test'&&canTest}/>}
  <p><Link href="/pricing">Compare the features and proposed allowances in each plan →</Link></p><p>All prices are in AUD. GST is not currently charged.</p>
 </StudioShell>;
}

export const maxDuration = 60;
