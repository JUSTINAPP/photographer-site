begin;
create table public.billing_prices (
 mode text not null check(mode in ('test','live')), price_id text not null,
 plan text not null check(plan in ('independent','studio','production')),
 interval text not null check(interval in ('month','year')), amount bigint not null check(amount>0),
 product_id text not null, current boolean not null default true, primary key(mode,price_id)
);
create unique index billing_current_price on public.billing_prices(mode,plan,interval) where current;
alter table public.billing_prices enable row level security;
revoke all on public.billing_prices from anon,authenticated;
grant select on public.billing_prices to authenticated;
create policy billing_price_admin on public.billing_prices for select to authenticated using(public.is_platform_admin());

create table public.billing_accounts (
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 mode text not null check(mode in ('test','live')), customer_id text,
 checkout_attempt uuid not null default gen_random_uuid(), checkout_price text,
 checkout_expires_at timestamptz, checkout_session text,
 primary key(workspace_id,mode), unique(mode,customer_id)
);
alter table public.billing_accounts enable row level security;
revoke all on public.billing_accounts from anon,authenticated;
grant select on public.billing_accounts to authenticated;
create policy billing_account_owner on public.billing_accounts for select to authenticated using(exists(select 1 from public.workspaces w where w.id=workspace_id and w.owner_id=auth.uid()));

create table public.billing_subscriptions (
 mode text not null, subscription_id text not null, workspace_id uuid not null,
 customer_id text not null, price_id text not null, plan text not null,
 status text not null, current_period_end timestamptz, cancel_at_period_end boolean not null default false,
 event_created bigint not null default 0, updated_at timestamptz not null default now(),
 primary key(mode,subscription_id), foreign key(workspace_id,mode) references public.billing_accounts(workspace_id,mode),
 foreign key(mode,price_id) references public.billing_prices(mode,price_id)
);
alter table public.billing_subscriptions enable row level security;
revoke all on public.billing_subscriptions from anon,authenticated;
grant select on public.billing_subscriptions to authenticated;
create policy billing_subscription_owner on public.billing_subscriptions for select to authenticated using(exists(select 1 from public.workspaces w where w.id=workspace_id and w.owner_id=auth.uid()));
create table public.billing_events (mode text not null, event_id text not null, received_at timestamptz not null default now(), primary key(mode,event_id));
alter table public.billing_events enable row level security;
revoke all on public.billing_events from anon,authenticated;
grant all on public.billing_accounts,public.billing_prices,public.billing_subscriptions,public.billing_events to service_role;

create function public.publish_billing_prices(prices jsonb, catalog jsonb, billing_mode text) returns void
language plpgsql security definer set search_path='' as $$
declare entry record;
begin
 if not public.is_platform_admin() then raise exception 'Platform admin required'; end if;
 perform pg_catalog.pg_advisory_xact_lock(290001);
 if billing_mode not in ('test','live') or billing_mode is null or jsonb_array_length(catalog)<>6 then raise exception 'Provide six Stripe prices'; end if;
 if (select count(distinct (value->>'plan',value->>'interval')) from jsonb_array_elements(catalog))<>6 then raise exception 'Each billing interval must appear once'; end if;
 if prices is null or jsonb_typeof(prices)<>'array' or jsonb_array_length(prices)<>3
   or (select count(distinct value->>'id') from jsonb_array_elements(prices))<>3 then raise exception 'Provide all plans'; end if;
 if exists(select 1 from jsonb_to_recordset(prices) as p(id text,monthly numeric,annual_monthly numeric)
   where p.id is null or p.id not in ('independent','studio','production') or p.monthly is null or p.annual_monthly is null
     or p.monthly<=0 or p.monthly>100000 or p.annual_monthly<=0 or p.annual_monthly>p.monthly) then raise exception 'Check prices'; end if;
 -- Sandbox price experiments must never change the live website's advertised prices.
 if billing_mode='live' then perform public.publish_platform_prices(prices); end if;
 update public.billing_prices set current=false where mode=billing_mode;
 for entry in select * from jsonb_to_recordset(catalog) as x(plan text,interval text,amount bigint,product_id text,price_id text) loop
   if not exists(select 1 from jsonb_to_recordset(prices) as p(id text,monthly numeric,annual_monthly numeric) where p.id=entry.plan and entry.interval in ('month','year')
     and entry.amount=case when entry.interval='month' then round(p.monthly*100) else round(p.annual_monthly*100)*12 end)
     or entry.price_id !~ '^price_[A-Za-z0-9]+$' or entry.product_id !~ '^prod_[A-Za-z0-9]+$' then raise exception 'Stripe prices do not match website pricing'; end if;
   insert into public.billing_prices(mode,price_id,plan,interval,amount,product_id,current)
     values(billing_mode,entry.price_id,entry.plan,entry.interval,entry.amount,entry.product_id,true)
     on conflict(mode,price_id) do update set current=true;
 end loop;
end $$;
revoke all on function public.publish_billing_prices(jsonb,jsonb,text) from public;
grant execute on function public.publish_billing_prices(jsonb,jsonb,text) to authenticated;

create function public.reserve_billing_checkout(studio uuid, billing_mode text, stripe_price text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare account public.billing_accounts;
begin
 if not exists(select 1 from public.workspaces where id=studio and owner_id=auth.uid()) then raise exception 'Studio owner required'; end if;
 if not exists(select 1 from public.billing_prices where mode=billing_mode and price_id=stripe_price and current) then raise exception 'Publish Stripe pricing first'; end if;
 insert into public.billing_accounts(workspace_id,mode) values(studio,billing_mode) on conflict do nothing;
 select * into account from public.billing_accounts where workspace_id=studio and mode=billing_mode for update;
 if account.checkout_expires_at is null or account.checkout_expires_at<now() then
  update public.billing_accounts set checkout_attempt=gen_random_uuid(), checkout_price=stripe_price,
   checkout_session=null,checkout_expires_at=date_trunc('second',now()+interval '40 minutes')
   where workspace_id=studio and mode=billing_mode returning * into account;
 elsif account.checkout_price<>stripe_price then
  raise exception 'A checkout for another plan is open. Finish it or wait up to 40 minutes before changing plans';
 end if;
 return to_jsonb(account);
end $$;
revoke all on function public.reserve_billing_checkout(uuid,text,text) from public;
grant execute on function public.reserve_billing_checkout(uuid,text,text) to authenticated;

-- User changes retain the existing audit trail. Verified Stripe events have their own billing_events trail.
create or replace function public.log_platform_record_change() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then return new; end if;
 insert into public.platform_activity(actor_id,kind,workspace_id,details)
 values(auth.uid(),case when tg_table_name='platform_prospects' then 'prospect_saved' else 'account_updated' end,
 new.workspace_id,case when tg_table_name='platform_prospects' then jsonb_build_object('prospect_id',to_jsonb(new)->>'id') else '{}'::jsonb end);
 return new;
end $$;

create function public.apply_billing_subscription(payload jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare account public.billing_accounts; old public.billing_subscriptions; price public.billing_prices; effective public.billing_subscriptions;
 mode_value text=payload->>'mode'; subscription_value text=payload->>'subscription_id';
begin
 if auth.role()<>'service_role' then raise exception 'Billing service required'; end if;
 select * into account from public.billing_accounts where mode=mode_value and customer_id=payload->>'customer_id' for update;
 if not found then raise exception 'Unknown billing customer'; end if;
 if exists(select 1 from public.billing_events where mode=mode_value and event_id=payload->>'event_id') then return; end if;
 select * into price from public.billing_prices where mode=mode_value and price_id=payload->>'price_id';
 if not found then raise exception 'Unknown billing price'; end if;
 select * into old from public.billing_subscriptions where mode=mode_value and subscription_id=subscription_value;
 if found and (old.event_created>(payload->>'event_created')::bigint or (old.status='canceled' and payload->>'status'<>'canceled')) then
   insert into public.billing_events(mode,event_id) values(mode_value,payload->>'event_id'); return;
 end if;
 insert into public.billing_subscriptions(mode,subscription_id,workspace_id,customer_id,price_id,plan,status,current_period_end,cancel_at_period_end,event_created)
 values(mode_value,subscription_value,account.workspace_id,account.customer_id,price.price_id,price.plan,payload->>'status',
 (payload->>'current_period_end')::timestamptz,coalesce((payload->>'cancel_at_period_end')::boolean,false),(payload->>'event_created')::bigint)
 on conflict(mode,subscription_id) do update set price_id=excluded.price_id,plan=excluded.plan,status=excluded.status,
 current_period_end=excluded.current_period_end,cancel_at_period_end=excluded.cancel_at_period_end,event_created=excluded.event_created,updated_at=now();
 if mode_value='live' then
  -- A delayed cancellation for an older subscription must not pause a newer active subscription.
  select * into effective from public.billing_subscriptions where workspace_id=account.workspace_id and mode='live'
    order by (status='active') desc, current_period_end desc nulls last, updated_at desc limit 1;
  insert into public.platform_studio_accounts(workspace_id,plan,status) values(account.workspace_id,effective.plan,case when effective.status='active' then 'active' else 'paused' end)
  on conflict(workspace_id) do update set plan=excluded.plan,status=excluded.status
   where public.platform_studio_accounts.status<>'complimentary';
 end if;
 insert into public.billing_events(mode,event_id) values(mode_value,payload->>'event_id');
end $$;
revoke all on function public.apply_billing_subscription(jsonb) from public;
grant execute on function public.apply_billing_subscription(jsonb) to service_role;
do $$
begin
 if to_regclass('supabase_migrations.schema_migrations') is not null then
  execute $record$insert into supabase_migrations.schema_migrations(version,name,statements)
   values('202611290001','stripe_billing',array[]::text[]) on conflict(version) do nothing$record$;
 end if;
end $$;
commit;
