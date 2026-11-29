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

export function isSandboxTester(platformAdmin: boolean, user: { email?: string | null; email_confirmed_at?: string | null }, allowlist: string) {
  if (platformAdmin) return true;
  if (!user.email_confirmed_at || !user.email) return false;
  const allowed = allowlist.split(',').map(email => email.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(user.email.trim().toLowerCase());
}

export function billingSavings(plan: {monthly: number; annual: number}) {
  const monthlyYear = priceAmount(plan, 'month') * 12;
  const yearly = priceAmount(plan, 'year');
  const saving = Math.max(0, monthlyYear - yearly);
  return { yearly, saving, percent: Math.floor(saving * 100 / monthlyYear) };
}
