import { requirePlatformAdmin, platformStudios } from '@/lib/platform-admin';
import { billingDatabase, billingMode } from '@/lib/billing/server';
import { salesSnapshot, type SalesSubscription, type SalesPrice } from '@/lib/admin-sales';
import { prospectStages } from '@/lib/platform-types';
import { ActionLink } from '@/components/ActionFeedback';

export default async function Overview(){
 const {db}=await requirePlatformAdmin();
 let testMode=false;try{testMode=billingMode()==='test';}catch{}
 const studios=await platformStudios();
 const prospects=await db.from('platform_prospects').select('stage,next_date');
 let sales:ReturnType<typeof salesSnapshot>|null=null;
 try{
  const service=billingDatabase();
  async function all(table:string,columns:string){const rows:unknown[]=[];for(let offset=0;;offset+=1000){const result=await service.from(table).select(columns).range(offset,offset+999);if(result.error)throw Error('Sales reporting unavailable');rows.push(...result.data);if(result.data.length<1000)return rows;}}
  const [subscriptions,prices]=await Promise.all([all('billing_subscriptions','mode,price_id,status,cancel_at_period_end,workspace_id'),all('billing_prices','mode,price_id,amount,interval')]);
  sales=salesSnapshot(subscriptions as SalesSubscription[],prices as SalesPrice[]);
 }catch{sales=null;}
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney'}).format(new Date());
 const due=prospects.error?null:prospects.data.filter(p=>p.next_date&&p.next_date<=today&&!['won','lost'].includes(p.stage)).length;
 const claimed=studios.filter(s=>s.claimed);const recent=claimed.filter(s=>Date.parse(s.created_at)>=Date.now()-30*86400000);
 const money=(cents:number)=>new Intl.NumberFormat('en-AU',{style:'currency',currency:'AUD'}).format(cents/100);
 return <><div className="studio-page-heading"><div><p className="eyebrow">Fresnel Studio · Business overview</p><h1>Sales & growth</h1><p>Customer onboarding, subscription health and the next sales actions to take.</p></div></div>
 <>{testMode&&<p className="tool-message">Stripe is connected in test mode. Test checkouts do not count as live customers or revenue.</p>}</>
 <div className="admin-stats">{[
 ['Live subscribers',sales?.liveCustomers??'Unavailable'],['Monthly contract value',sales?.monthlyCents!=null?money(sales.monthlyCents):'Unavailable'],['New studios · 30 days',recent.length],['Follow-ups due',due??'Unavailable']
 ].map(([label,value])=><section className="studio-panel" key={label}><p>{label}</p><strong>{value}</strong></section>)}</div>
 <p className="admin-metric-note">Live subscription snapshot from confirmed Stripe updates. Monthly contract value normalises annual prices over 12 months and includes active and past-due subscriptions at their saved list price. It excludes test payments, trials and complimentary access; it does not deduct discounts, refunds, fees or tax. It is not cash received or accounting revenue.</p>
 {sales&&sales.testSubscriptions>0&&<p className="tool-message">{sales.testSubscriptions} test subscription record(s) are excluded from live sales figures.</p>}
 {!sales&&<p role="alert">Subscription reporting could not be loaded. Customer and prospect information remains available below.</p>}
 <div className="admin-overview-links"><ActionLink className="primary-button" href="/admin/prospects?due=1">Review follow-ups</ActionLink><ActionLink className="secondary-button" href="/admin/social">Plan Fresnel content</ActionLink><ActionLink className="secondary-button" href="/admin/marketing/search-console">Search performance</ActionLink><ActionLink className="secondary-button" href="https://dashboard.stripe.com/" target="_blank" rel="noreferrer">Stripe financial reports ↗</ActionLink></div>
 <div className="growth-columns"><section className="studio-panel"><h2>Customer onboarding</h2><div className="admin-sales-pipeline">{[['Signed-up studios',claimed.length],['Prepared for onboarding',studios.filter(s=>!s.claimed).length],['Signed-up studios with a live website',claimed.filter(s=>s.live).length],['Complimentary accounts',claimed.filter(s=>s.status==='complimentary').length],['Payments past due',sales?.pastDue??'Unavailable'],['Cancellations scheduled',sales?.cancelling??'Unavailable']].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><ActionLink href="/admin">Manage studios →</ActionLink></section>
 <section className="studio-panel"><h2>Sales pipeline</h2>{prospects.error?<p role="alert">Prospects could not be loaded.</p>:<div className="admin-sales-pipeline">{prospectStages.map(([stage,label])=><div key={stage}><ActionLink href={'/admin/prospects?stage='+stage}>{label}</ActionLink><strong>{prospects.data.filter(p=>p.stage===stage).length}</strong></div>)}</div>}<ActionLink href="/admin/prospects">Open prospects →</ActionLink></section></div>
 <section className="studio-panel"><h2>Acquisition & retention</h2><p>Connect Fresnel’s Search Console and GA4 properties in Marketing to see search traffic, visitors and acquisition channels.</p><p>Visitor-to-sign-up conversion, acquisition cost, lifetime value and churn trends need conversion events, ad spend and historical subscription snapshots. These are not being calculated yet.</p><p className="admin-metric-note">Contract value follows the monthly-normalisation approach described in <a href="https://support.stripe.com/questions/understanding-monthly-recurring-revenue-%28mrr%29-and-annual-recurring-revenue-%28arr%29" target="_blank" rel="noreferrer">Stripe’s recurring revenue guidance ↗</a>, with the limitations above.</p></section>
 </>;
}
