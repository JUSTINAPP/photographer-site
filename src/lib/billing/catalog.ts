import type Stripe from 'stripe';
import { priceAmount, type BillingInterval, type BillingMode } from './model';
import type { PlanPrice } from '../platform-pricing';
export type CatalogRow = { mode: BillingMode; plan: string; interval: BillingInterval; amount: number; product_id: string; price_id: string };

export async function syncCatalog(stripe: Stripe, mode: BillingMode, plans: PlanPrice[], existing: CatalogRow[]): Promise<CatalogRow[]> {
  const result: CatalogRow[] = [];
  for (const plan of plans) {
    let productId = existing.find(row => row.plan === plan.id)?.product_id;
    if (productId) {
      const product = await stripe.products.retrieve(productId);
      if (product.deleted || !product.active) throw Error('A linked Stripe product is archived. Restore it before syncing.');
    } else {
      // Adopt the manually created sandbox product only on an exact, unique name match.
      const matches: Stripe.Product[] = [];
      for await (const product of stripe.products.list({ active: true, limit: 100 })) {
        if (product.metadata.fresnel_plan === plan.id || product.name === `Fresnel ${plan.name}`) matches.push(product);
      }
      if (matches.length > 1) throw Error('More than one matching Stripe product exists. Resolve duplicates in Stripe first.');
      const product = matches[0] ?? await stripe.products.create({ name: `Fresnel ${plan.name}`, metadata: { fresnel_plan: plan.id } }, { idempotencyKey: `fresnel-product-${mode}-${plan.id}` });
      if (product.metadata.fresnel_plan && product.metadata.fresnel_plan !== plan.id) throw Error('Stripe product belongs to another plan.');
      productId = product.id;
    }
    for (const interval of ['month', 'year'] as const) {
      const amount = priceAmount(plan, interval);
      const prices = await stripe.prices.list({ product: productId, active: true, type: 'recurring', limit: 100 });
      const price = prices.data.find(p => p.currency === 'aud' && p.unit_amount === amount
        && p.recurring?.interval === interval && p.recurring.interval_count === 1
        && p.recurring.usage_type === 'licensed' && p.billing_scheme === 'per_unit'
        && p.tax_behavior === 'inclusive')
        ?? await stripe.prices.create({ product: productId, currency: 'aud', unit_amount: amount,
          recurring: { interval }, tax_behavior: 'inclusive', metadata: { fresnel_plan: plan.id } },
          { idempotencyKey: `fresnel-price-${mode}-${productId}-${interval}-${amount}-inclusive` });
      result.push({ mode, plan: plan.id, interval, amount, product_id: productId, price_id: price.id });
    }
  }
  return result;
}
