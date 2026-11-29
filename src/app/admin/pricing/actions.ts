'use server';

import { revalidatePath } from 'next/cache';
import { requirePlatformAdmin } from '@/lib/platform-admin';
import { defaultPrices } from '@/lib/platform-pricing';
import { billingMode, stripeClient } from '@/lib/billing/server';
import { syncCatalog } from '@/lib/billing/catalog';
import type { CatalogRow } from '@/lib/billing/catalog';

export async function publishPrices(_previous: { message: string }, form: FormData) {
  const { db } = await requirePlatformAdmin();
  const prices = defaultPrices.map(plan => ({
    id: plan.id,
    monthly: Number(form.get('monthly_' + plan.id)),
    annual_monthly: Number(form.get('annual_' + plan.id)),
  }));
  if (prices.some(plan => !Number.isFinite(plan.monthly) || !Number.isFinite(plan.annual_monthly)
    || plan.monthly < 0 || plan.monthly > 100000 || plan.annual_monthly < 0 || plan.annual_monthly > plan.monthly))
    return { message: 'Enter valid prices. The annual monthly equivalent must be at most the monthly price.' };
  let error: unknown;
  let sandbox = false;
  const sync = form.get('sync_stripe') === 'yes';
  if (sync) {
    try {
      const mode = billingMode();
      sandbox = mode === 'test';
      const existing = await db.from('billing_prices').select('*').eq('mode', mode).eq('current', true);
      if (existing.error) return { message: 'Apply the billing database update before syncing Stripe.' };
      const catalog = await syncCatalog(stripeClient(), mode, prices.map(p => ({ ...p, name: defaultPrices.find(d => d.id === p.id)!.name, annual: p.annual_monthly })), existing.data as CatalogRow[]);
      ({error} = await db.rpc('publish_billing_prices', { prices, catalog, billing_mode: mode }));
    } catch {
      return { message: 'Stripe could not be synced. Website prices were not changed. Check the Stripe connection and product catalogue, then retry.' };
    }
  } else {
    // Once a catalogue exists, avoid publishing website-only prices that differ from checkout.
    const linked = await db.from('billing_prices').select('price_id').eq('current', true).limit(1);
    if (linked.data?.length) return { message: 'Stripe pricing is connected. Select Publish to Stripe to keep checkout and the website in sync.' };
    ({error} = await db.rpc('publish_platform_prices', { prices }));
  }
  if (error) return { message: 'Pricing could not be saved. Please try again.' };
  revalidatePath('/pricing');
  revalidatePath('/');
  revalidatePath('/admin/pricing');
  return { message: sync ? sandbox ? 'Sandbox prices synced to Stripe. Public website prices and live subscriptions were not changed.' : 'Pricing published to the website and Stripe. Existing subscriptions keep their agreed prices.' : 'Pricing published to the website. Stripe checkout has not been updated.' };
}
