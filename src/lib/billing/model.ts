export type BillingMode = 'test' | 'live';
export type BillingInterval = 'month' | 'year';
export const planIds = ['independent', 'studio', 'production'] as const;
export type BillingPlan = typeof planIds[number];
export function validPlan(value: string): value is BillingPlan { return (planIds as readonly string[]).includes(value); }
export function cents(value: number) {
  if (!Number.isFinite(value) || value <= 0 || value > 1200000) throw Error('Enter a positive subscription price.');
  return Math.round((value + Number.EPSILON) * 100);
}
export function priceAmount(plan: { monthly: number; annual: number }, interval: BillingInterval) {
  // Round the monthly equivalent to cents before multiplying, matching the public annual total.
  return interval === 'year' ? cents(plan.annual) * 12 : cents(plan.monthly);
}
export function keyMode(key: string): BillingMode {
  if (/^(sk|rk)_test_/.test(key)) return 'test';
  if (/^(sk|rk)_live_/.test(key)) return 'live';
  throw Error('Add a valid Stripe server key in hosting settings.');
}
export function paidStatus(status: string) { return status === 'active'; }
export function platformStatus(status: string) { return status === 'active' ? 'active' : 'paused'; }
export function canStartSubscription(status: string) { return ['canceled', 'incomplete_expired'].includes(status); }
