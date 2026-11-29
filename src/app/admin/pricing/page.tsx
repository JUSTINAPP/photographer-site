import { requirePlatformAdmin } from '@/lib/platform-admin';
import { publicPrices } from '@/lib/platform-pricing';
import { billingMode } from '@/lib/billing/server';
import PricingForm from '@/components/admin/PricingForm';

export default async function AdminPricing() {
  const { db } = await requirePlatformAdmin();
  let sandbox = false;
  let connection = 'Stripe is not connected yet. Add the server key in hosting settings before syncing.';
  try { sandbox = billingMode() === 'test'; connection = billingMode() === 'test' ? 'Connected to Stripe sandbox. Syncing creates test prices only; public website prices stay unchanged.' : 'Connected to live Stripe. Publishing updates prices for new real subscriptions.'; } catch {}
  const schema = await db.from('billing_prices').select('price_id').limit(1);
  let prices = await publicPrices();
  if (sandbox && !schema.error) {
    const rows = await db.from('billing_prices').select('plan,interval,amount').eq('mode','test').eq('current',true);
    prices = prices.map(p => ({...p, monthly: Number(rows.data?.find(r=>r.plan===p.id&&r.interval==='month')?.amount ?? p.monthly*100)/100,
      annual: Number(rows.data?.find(r=>r.plan===p.id&&r.interval==='year')?.amount ?? p.annual*1200)/1200}));
  }
  return <>
    <div className="studio-page-heading"><div><h1>Pricing</h1><p>Manage website prices and publish matching subscription prices to Stripe.</p></div></div>
    <section className="studio-panel"><p>{connection}</p>{schema.error && <p>The billing database update is still required before Stripe sync is available.</p>}<h2>Plans in Australian dollars</h2><p>Use Publish to Stripe to create or reuse the monthly and yearly billing prices. Existing subscriptions keep their agreed prices. Checkout remains closed until payment setup is complete.</p><PricingForm prices={prices} /></section>
  </>;
}

export const maxDuration = 60;
