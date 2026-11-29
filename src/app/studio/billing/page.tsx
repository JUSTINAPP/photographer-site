import Link from 'next/link';
import StudioShell from '@/components/StudioShell';
import { SubmitButton } from '@/components/ActionFeedback';
import { requireStudioAccess } from '@/lib/supabase';
import { publicPrices } from '@/lib/platform-pricing';
import { billingMode, checkoutEnabled } from '@/lib/billing/server';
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
 let enabled=false; let mode:'test'|'live'='test';
 try { mode=billingMode(); enabled=checkoutEnabled(platformAdmin); } catch { /* Unconfigured installations remain usable. */ }
 const [websitePrices,subscriptions,account,params]=await Promise.all([
  publicPrices(),db.from('billing_subscriptions').select('*').eq('workspace_id',workspace.id).eq('mode',mode).order('updated_at',{ascending:false}),
  db.from('billing_accounts').select('customer_id').eq('workspace_id',workspace.id).eq('mode',mode).maybeSingle(),searchParams,
 ]);
 let prices = websitePrices;
 if(mode==='test'&&platformAdmin) {
  const rows=await db.from('billing_prices').select('plan,interval,amount').eq('mode','test').eq('current',true);
  prices=prices.map(p=>({...p,monthly:Number(rows.data?.find(r=>r.plan===p.id&&r.interval==='month')?.amount??p.monthly*100)/100,
   annual:Number(rows.data?.find(r=>r.plan===p.id&&r.interval==='year')?.amount??p.annual*1200)/1200}));
 }
 const ready=enabled&&!subscriptions.error&&!account.error;
 const current=subscriptions.data?.find(s=>!['canceled','incomplete_expired'].includes(s.status));
 return <StudioShell active="Billing" email={user.email}>
  <div className="studio-page-heading"><div><h1>Plan and billing</h1><p>Choose the right plan for {workspace.name || 'your studio'}. All prices are in Australian dollars.</p></div></div>
  {params.notice&&notices[params.notice]&&<p className="studio-panel" role="status">{notices[params.notice]}</p>}
  {!ready&&<section className="studio-panel"><h2>Payments are being connected</h2><p>You can keep using your studio while Fresnel finishes payment setup. No payment will be taken here yet.</p></section>}
  {mode==='test'&&platformAdmin&&<p className="studio-panel">Sandbox billing · test payments only. Test subscriptions do not change a studio’s live plan.</p>}
  {current&&<section className="studio-panel"><h2>{prices.find(p=>p.id===current.plan)?.name || 'Your plan'}</h2><p>Payment status: {String(current.status).replaceAll('_',' ')}.</p>{current.current_period_end&&<p>{current.cancel_at_period_end?'Scheduled to end':'Current period ends'} {new Date(current.current_period_end).toLocaleDateString('en-AU',{timeZone:'Australia/Sydney'})}.</p>}<p>Subscription changes are confirmed by Stripe. Storage and AI allowances remain proposed; they are not yet enforced by plan.</p></section>}
  {account.data?.customer_id&&ready&&<section className="studio-panel"><h2>Manage your subscription</h2><p>View invoices, update your payment method or cancel at the end of your paid period.</p><form action={openBillingPortal}><input type="hidden" name="workspace" value={workspace.id}/><SubmitButton className="secondary-button">Manage billing</SubmitButton></form></section>}
  {!current&&<div className="billing-plan-grid">{prices.map(plan=><section key={plan.id} className="studio-panel"><h2>{plan.name}</h2><p>A${plan.monthly} monthly, or A${(plan.annual*12).toFixed(2)} billed yearly.</p><form action={startCheckout}><input type="hidden" name="workspace" value={workspace.id}/><input type="hidden" name="plan" value={plan.id}/><label>Billing period<select name="interval" defaultValue="month"><option value="month">Monthly · A${plan.monthly}</option><option value="year">Yearly · A${(plan.annual*12).toFixed(2)}</option></select></label><SubmitButton className="primary-button" disabled={!ready}>{mode==='test'&&platformAdmin?'Test checkout':'Continue to secure checkout'}</SubmitButton></form></section>)}</div>}
  <p><Link href="/pricing">Compare the features and proposed allowances in each plan →</Link></p><p>Australian GST is not currently charged. No automatic tax collection is enabled.</p>
 </StudioShell>;
}

export const maxDuration = 60;
