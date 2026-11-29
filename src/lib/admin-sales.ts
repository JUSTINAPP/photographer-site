export type SalesSubscription = {mode:string;price_id:string;status:string;cancel_at_period_end:boolean;workspace_id:string};
export type SalesPrice = {mode:string;price_id:string;amount:number;interval:string};
export function salesSnapshot(subscriptions:SalesSubscription[],prices:SalesPrice[]){
 const live=subscriptions.filter(s=>s.mode==='live');
 const recurring=live.filter(s=>['active','past_due'].includes(s.status));
 const catalog=new Map(prices.filter(p=>p.mode==='live').map(p=>[p.price_id,p]));
 const missingPrices=recurring.filter(s=>!catalog.has(s.price_id)).length;
 const monthlyCents=recurring.reduce((sum,s)=>{const price=catalog.get(s.price_id);return sum+(price?Number(price.amount)/(price.interval==='year'?12:1):0)},0);
 return {liveCustomers:new Set(recurring.map(s=>s.workspace_id)).size,monthlyCents:missingPrices?null:monthlyCents,pastDue:live.filter(s=>s.status==='past_due').length,cancelling:recurring.filter(s=>s.cancel_at_period_end).length,testSubscriptions:subscriptions.filter(s=>s.mode==='test').length};
}
