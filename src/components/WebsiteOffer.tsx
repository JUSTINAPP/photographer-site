import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { publicPrices } from '@/lib/platform-pricing';
import { ActionLink } from './ActionFeedback';
export default async function WebsiteOffer() {
  const prices = await publicPrices();
  const plus = prices.find(plan => plan.name === 'Website Plus')!;
  const studio = prices.find(plan => plan.name === 'Studio')!;
  const price = prices.find(plan => plan.id === 'independent')!;
  return <section className="fh-pricing" id="pricing">
    <div><p className="fh-eyebrow">A SIMPLE START</p><h2>Distinctive by design.<br/>Simple by choice.</h2><p>Start with your website. Website Plus adds creative tools; Studio brings your business together.</p><Link href="/pricing" className="fh-link">View all plans <ArrowUpRight size={16}/></Link></div>
    <div className="fh-price"><p className="fh-eyebrow">WEBSITE / PROPOSED LAUNCH PRICE</p><p className="fh-price-amount"><span>A$</span>{price.annual}<small>/ month</small></p><p>A${price.annual * 12} billed annually, or A${price.monthly} month-to-month.</p><ul><li>Photography and campaign galleries · external video embeds</li><li>Your own logo, type and layouts</li><li>Private drafts and website import</li><li>Proposed: 5 GB portfolio library</li></ul><ActionLink href="/signup/start" className="fh-button">Start building <ArrowUpRight size={17}/></ActionLink><small className="fh-price-note">Proposed pricing. No payments taken yet. Website Plus from A${plus.annual}/month and Studio from A${studio.annual}/month on annual billing. Allowances and GST treatment will be confirmed before checkout opens.</small></div>
  </section>;
}
