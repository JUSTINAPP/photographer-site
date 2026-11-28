import { requirePlatformAdmin } from '@/lib/platform-admin';
import { publicPrices } from '@/lib/platform-pricing';
import PricingForm from '@/components/admin/PricingForm';

export default async function AdminPricing() {
  await requirePlatformAdmin();
  const prices = await publicPrices();
  return <>
    <div className="studio-page-heading"><div><h1>Pricing</h1><p>Set the launch prices displayed on the Fresnel home and pricing pages.</p></div></div>
    <section className="studio-panel"><h2>Plans in Australian dollars</h2><p>These are the public proposed launch prices. Subscription checkout and payment collection will need to be connected before charging customers.</p><PricingForm prices={prices} /></section>
  </>;
}
