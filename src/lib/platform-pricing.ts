import { createClient } from '@supabase/supabase-js';

export type PlanPrice = { id: string; name: string; monthly: number; annual: number };
export const defaultPrices: PlanPrice[] = [
  { id: 'independent', name: 'Website', monthly: 22, annual: 19 },
  { id: 'studio', name: 'Website Plus', monthly: 42, annual: 35 },
  { id: 'production', name: 'Studio', monthly: 69, annual: 59 },
];

export async function publicPrices(): Promise<PlanPrice[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return defaultPrices;
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) } });
  const { data, error } = await db.from('platform_prices').select('id,monthly,annual_monthly');
  if (error) return defaultPrices;
  return resolvePrices(data);
}

export function resolvePrices(rows: {id:string;monthly:unknown;annual_monthly:unknown}[]): PlanPrice[] {
  return defaultPrices.map(plan => {
    const saved = rows.find(row => row.id === plan.id);
    // Retire the previous launch prices without letting old database defaults override the new catalogue.
    const legacy = saved && ((plan.id === 'studio' && Number(saved.monthly) === 89 && Number(saved.annual_monthly) === 69) || (plan.id === 'production' && Number(saved.monthly) === 149 && Number(saved.annual_monthly) === 119));
    return saved && !legacy ? { ...plan, monthly: Number(saved.monthly), annual: Number(saved.annual_monthly) } : plan;
  });
}
