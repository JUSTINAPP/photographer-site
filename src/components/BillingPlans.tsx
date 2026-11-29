'use client';
import { useState } from 'react';
import { ArrowRight, Check, LockKeyhole } from 'lucide-react';
import { SubmitButton } from './ActionFeedback';
import { startCheckout } from '@/app/studio/billing/actions';
import { billingSavings } from '@/lib/billing/model';
import type { PlanPrice } from '@/lib/platform-pricing';

const details: Record<string, {line:string;features:string[]}> = {
 independent:{line:'A considered home for your photography.',features:['Your portfolio website and galleries','Custom templates, logo and typography','Website import and private previews']},
 studio:{line:'Your website, with more ways to create.',features:['Everything in Website','Short video editing and moodboards','Social calendar planning']},
 production:{line:'Bring your creative business together.',features:['Everything in Website Plus','Contacts and equipment organisation','Proposal and invoice drafts']},
};
const dollars=(cents:number)=>new Intl.NumberFormat('en-AU',{style:'currency',currency:'AUD',currencyDisplay:'narrowSymbol',minimumFractionDigits:cents%100?2:0,maximumFractionDigits:2}).format(cents/100);
export default function BillingPlans({prices,workspace,ready,sandbox}:{prices:PlanPrice[];workspace:string;ready:boolean;sandbox:boolean}) {
 const [interval,setInterval]=useState<'month'|'year'>('year');
 return <section className="billing-choices" aria-label="Choose a subscription">
  <div className="billing-choice-heading"><div><h2>Find your fit.</h2><p>One website. Choose the tools you need around it.</p></div>
   <div className="billing-cycle" role="group" aria-label="Billing frequency"><button type="button" aria-pressed={interval==='month'} onClick={()=>setInterval('month')}>Monthly</button><button type="button" aria-pressed={interval==='year'} onClick={()=>setInterval('year')}>Yearly <span>Save more</span></button></div>
  </div>
  <div className="billing-plan-grid">{prices.map(plan=>{
   const saving=billingSavings(plan); const annual=interval==='year'; const description=details[plan.id];
   return <article key={plan.id} className={'billing-plan-card'+(plan.id==='studio'?' billing-plan-featured':'')}>
    <div className="billing-plan-top"><h3>{plan.name}</h3>{annual&&saving.saving>0&&<span className="billing-saving">Save {saving.percent}%</span>}</div>
    <p className="billing-plan-line">{description?.line}</p>
    <div className="billing-plan-price"><span className="billing-currency">A</span>{dollars(Math.round((annual?plan.annual:plan.monthly)*100))}<span className="billing-price-period">/ month</span></div>
    <p className="billing-charge">{annual?`A${dollars(saving.yearly)} billed once a year`:`A${dollars(Math.round(plan.monthly*100))} billed each month`}</p>
    <p className="billing-saving-detail">{annual&&saving.saving>0?`Save A${dollars(saving.saving)} a year compared with monthly billing.`:saving.saving>0?`Switch to yearly and save A${dollars(saving.saving)} a year.`:'Choose the billing period that suits you.'}</p>
    <ul>{description?.features.map(feature=><li key={feature}><Check size={16} aria-hidden="true"/>{feature}</li>)}</ul>
    <form action={startCheckout}><input type="hidden" name="workspace" value={workspace}/><input type="hidden" name="plan" value={plan.id}/><input type="hidden" name="interval" value={interval}/>
     <SubmitButton className="primary-button" disabled={!ready} aria-label={(sandbox?'Test ':'Choose ')+plan.name+' · '+(annual?'yearly':'monthly')}>{ready?(sandbox?'Test '+plan.name:'Choose '+plan.name):'Checkout not available yet'}<ArrowRight size={16} aria-hidden="true"/></SubmitButton>
    </form>
   </article>;
  })}</div>
  <p className="billing-secure-note"><LockKeyhole size={15} aria-hidden="true"/>{sandbox?'Sandbox checkout · use a test card. No real money will be charged.':'Secure checkout with Stripe. Review your total before subscribing.'}</p>
 </section>;
}
