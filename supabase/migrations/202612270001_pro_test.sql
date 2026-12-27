-- TEST ONLY. Apply to a separate Supabase project with test accounts.
-- No browser role can read or mutate these billing tables or functions.
begin;
create table public.np_pro_subscriptions (
 user_id uuid primary key references auth.users(id) on delete restrict,
 plan text check (plan in ('month','year')),
 amount integer check (amount > 0),
 valid_until timestamptz not null default '-infinity',
 auto_renew boolean not null default false,
 method_id text,
 canceled_at timestamptz,
 check (not auto_renew or (method_id is not null and plan is not null and amount is not null))
);
create table public.np_pro_orders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 plan text not null check (plan in ('month','year')),
 amount integer not null check (amount > 0),
 kind text not null check (kind in ('initial','renewal')),
 state text not null default 'creating' check (state in ('creating','pending','succeeded','canceled')),
 provider_id text unique,
 method_id text,
 consent_version text,
 created_at timestamptz not null default now(),
 dispatched_at timestamptz,
 finished_at timestamptz,
 check (kind <> 'initial' or consent_version is not null),
 check (kind <> 'renewal' or method_id is not null)
);
create unique index np_pro_one_open on public.np_pro_orders(user_id) where state in ('creating','pending');
create index np_pro_orders_user on public.np_pro_orders(user_id,created_at desc);
create index np_pro_due on public.np_pro_subscriptions(valid_until) where auto_renew;
create index np_pro_open_orders on public.np_pro_orders(created_at) where state in ('creating','pending');
alter table public.np_pro_subscriptions enable row level security;
alter table public.np_pro_orders enable row level security;
revoke all on public.np_pro_subscriptions, public.np_pro_orders from public, anon, authenticated;
grant select,insert,update on public.np_pro_subscriptions, public.np_pro_orders to service_role;

create function public.np_pro_state(p_user uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
 select jsonb_build_object(
 'active',coalesce(s.valid_until>now(),false),
 'valid_until',case when s.valid_until>'-infinity'::timestamptz then s.valid_until else null end,
 'auto_renew',coalesce(s.auto_renew,false), 'plan',s.plan, 'amount',s.amount,
 'pending',o.state,'order_id',o.id)
 from (select p_user as user_id) u
 left join public.np_pro_subscriptions s using(user_id)
 left join lateral (select state,id from public.np_pro_orders
 where user_id=p_user and state in ('creating','pending') limit 1) o on true
$$;

create function public.np_pro_start(p_user uuid,p_plan text,p_amount integer,p_consent text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare o public.np_pro_orders%rowtype;
begin
 if p_plan not in ('month','year') or p_consent is distinct from 'test-recurring-v1'
    or p_amount is distinct from (case p_plan when 'month' then 149 when 'year' then 999 end)
 then return jsonb_build_object('error','invalid'); end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 select * into o from public.np_pro_orders where user_id=p_user and state in ('creating','pending');
 if found then
   if o.kind='initial' and o.plan=p_plan then return to_jsonb(o); end if;
   return jsonb_build_object('error','pending');
 end if;
 if exists(select 1 from public.np_pro_subscriptions where user_id=p_user and valid_until>now() or user_id=p_user and auto_renew)
 then return jsonb_build_object('error','active'); end if;
 insert into public.np_pro_subscriptions(user_id) values(p_user) on conflict do nothing;
 insert into public.np_pro_orders(user_id,plan,amount,kind,consent_version)
 values(p_user,p_plan,p_amount,'initial',p_consent) returning * into o;
 return to_jsonb(o);
end $$;

create function public.np_pro_stop(p_user uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 insert into public.np_pro_subscriptions(user_id,canceled_at) values(p_user,now())
 on conflict(user_id) do update set auto_renew=false,method_id=null,canceled_at=now();
 -- A renewal not yet dispatched can be canceled locally.
 update public.np_pro_orders set state='canceled',finished_at=now()
 where user_id=p_user and kind='renewal' and state='creating' and dispatched_at is null;
 return public.np_pro_state(p_user);
end $$;

create function public.np_pro_get_order(p_order uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
 select to_jsonb(o) from public.np_pro_orders o where id=p_order
$$;

create function public.np_pro_dispatch(p_order uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare o public.np_pro_orders%rowtype;
begin
 select * into o from public.np_pro_orders where id=p_order;
 if not found then return jsonb_build_object('error','unknown'); end if;
 perform pg_advisory_xact_lock(hashtextextended(o.user_id::text,0));
 select * into o from public.np_pro_orders where id=p_order for update;
 if o.state <> 'creating' or o.provider_id is not null then return to_jsonb(o); end if;
 -- Never resend an ambiguous creation beyond the provider idempotency window.
 if o.created_at < now()-interval '23 hours' then return jsonb_build_object('error','manual'); end if;
 if o.kind='renewal' and not exists(select 1 from public.np_pro_subscriptions
  where user_id=o.user_id and auto_renew and method_id=o.method_id) then
  return jsonb_build_object('error','stopped');
 end if;
 update public.np_pro_orders set dispatched_at=coalesce(dispatched_at,now()) where id=o.id returning * into o;
 return to_jsonb(o);
end $$;

create function public.np_pro_finalize(p_order uuid,p_provider text,p_state text,p_method text,p_saved boolean)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare o public.np_pro_orders%rowtype; s public.np_pro_subscriptions%rowtype; renew boolean;
begin
 select * into o from public.np_pro_orders where id=p_order;
 if not found then return jsonb_build_object('error','unknown'); end if;
 perform pg_advisory_xact_lock(hashtextextended(o.user_id::text,0));
 select * into o from public.np_pro_orders where id=p_order for update;
 if o.dispatched_at is null or p_provider is null or p_state not in ('pending','succeeded','canceled') or
   (o.provider_id is not null and o.provider_id<>p_provider) then return jsonb_build_object('error','mismatch'); end if;
 if o.state in ('succeeded','canceled') then return to_jsonb(o); end if;
 update public.np_pro_orders set state=p_state,provider_id=p_provider,
 finished_at=case when p_state in ('succeeded','canceled') then now() else null end
 where id=o.id returning * into o;
 if p_state='succeeded' then
  select * into s from public.np_pro_subscriptions where user_id=o.user_id for update;
  renew:=coalesce(p_saved,false) and p_method is not null and
   (case when o.kind='initial' then s.canceled_at is null or s.canceled_at<o.created_at else s.auto_renew and s.method_id=p_method end);
  update public.np_pro_subscriptions set plan=o.plan,amount=o.amount,
   valid_until=greatest(now(),s.valid_until)+case when o.plan='month' then interval '1 month' else interval '1 year' end,
   auto_renew=renew,method_id=case when renew then p_method else null end where user_id=o.user_id;
 elsif p_state='canceled' and o.kind='renewal' then
  -- Pause on decline rather than unexpectedly retrying a charge.
  update public.np_pro_subscriptions set auto_renew=false,method_id=null where user_id=o.user_id;
 end if;
 return to_jsonb(o);
end $$;

create function public.np_pro_due_orders() returns setof public.np_pro_orders
language plpgsql security invoker set search_path = '' as $$
declare s public.np_pro_subscriptions%rowtype; o public.np_pro_orders%rowtype;
begin
 for s in select * from public.np_pro_subscriptions where auto_renew and valid_until<=now() order by valid_until limit 20 loop
  if not pg_try_advisory_xact_lock(hashtextextended(s.user_id::text,0)) then continue; end if;
  select * into s from public.np_pro_subscriptions where user_id=s.user_id for update;
  if not s.auto_renew or s.valid_until>now() then continue; end if;
  insert into public.np_pro_orders(user_id,plan,amount,kind,method_id)
  values(s.user_id,s.plan,s.amount,'renewal',s.method_id) on conflict do nothing;
 end loop;
 return query select * from public.np_pro_orders where state='pending' or (state='creating' and kind='renewal' and created_at>now()-interval '23 hours') order by created_at limit 30;
end $$;

revoke all on function public.np_pro_state(uuid),public.np_pro_start(uuid,text,integer,text),
 public.np_pro_stop(uuid),public.np_pro_get_order(uuid),public.np_pro_dispatch(uuid),
 public.np_pro_finalize(uuid,text,text,text,boolean),public.np_pro_due_orders()
 from public,anon,authenticated;
grant execute on function public.np_pro_state(uuid),public.np_pro_start(uuid,text,integer,text),
 public.np_pro_stop(uuid),public.np_pro_get_order(uuid),public.np_pro_dispatch(uuid),
 public.np_pro_finalize(uuid,text,text,text,boolean),public.np_pro_due_orders()
 to service_role;
commit;
