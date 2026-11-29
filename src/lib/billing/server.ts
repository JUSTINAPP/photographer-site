import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { isSandboxTester, keyMode, type BillingMode } from './model';

export function billingMode(): BillingMode { return keyMode(process.env.STRIPE_SECRET_KEY || ''); }
export function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY || '';
  keyMode(key);
  return new Stripe(key, { maxNetworkRetries: 2, timeout: 20000 });
}
export function billingDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw Error('The private billing database connection is not configured.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
export function billingOrigin() {
  const origin = process.env.STRIPE_APP_URL;
  if (!origin) throw Error('Set the billing return address in hosting settings.');
  const url = new URL(origin);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw Error('The billing return address must be an HTTPS website origin.');
  return url.origin;
}
export function sandboxAccess(platformAdmin: boolean, user: {email?: string | null; email_confirmed_at?: string | null}) {
  return isSandboxTester(platformAdmin, user, process.env.STRIPE_SANDBOX_TEST_EMAILS || '');
}
export function checkoutEnabled(canUseSandbox: boolean) {
  try { return process.env.STRIPE_BILLING_ENABLED === 'true' && !!process.env.STRIPE_WEBHOOK_SECRET
    && !!process.env.SUPABASE_SERVICE_ROLE_KEY && !!process.env.STRIPE_APP_URL && !!process.env.STRIPE_PORTAL_CONFIGURATION_ID
    && (billingMode() === 'live' || canUseSandbox); } catch { return false; }
}
