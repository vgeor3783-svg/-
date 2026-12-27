-- Run only in the isolated test project after migration and creating a test user.
-- Read/write checks occur in a transaction which is rolled back; never run in production.
begin;
do $$
declare u uuid; o jsonb; s jsonb; oid uuid; method text:='dddddddd-dddd-4ddd-8ddd-dddddddddddd'; prev timestamptz;
begin
 select id into u from auth.users order by created_at limit 1;
 if u is null then raise exception 'Create a test user first'; end if;
 if exists(select 1 from public.np_pro_subscriptions where user_id=u) then raise exception 'Use a fresh test user'; end if;
 if has_table_privilege('authenticated','public.np_pro_orders','SELECT') or has_table_privilege('anon','public.np_pro_subscriptions','UPDATE') or
   has_function_privilege('authenticated','public.np_pro_finalize(uuid,text,text,text,boolean)','EXECUTE') then raise exception 'Unexpected browser privilege'; end if;
 o:=public.np_pro_start(u,'month',1,'test-recurring-v1');
 if o->>'error'<>'invalid' then raise exception 'Price check failed'; end if;
 o:=public.np_pro_start(u,'month',149,'test-recurring-v1'); oid:=(o->>'id')::uuid;
 o:=public.np_pro_start(u,'month',149,'test-recurring-v1');
 if (o->>'id')::uuid is distinct from oid then raise exception 'Duplicate order'; end if;
 o:=public.np_pro_dispatch(oid);
 o:=public.np_pro_finalize(oid,'cccccccc-cccc-4ccc-8ccc-cccccccccccc','succeeded',method,true);
 s:=public.np_pro_state(u); prev:=(s->>'valid_until')::timestamptz;
 if (s->>'active')::boolean is distinct from true or (s->>'auto_renew')::boolean is distinct from true then raise exception 'No active subscription'; end if;
 o:=public.np_pro_finalize(oid,'cccccccc-cccc-4ccc-8ccc-cccccccccccc','succeeded',method,true);
 s:=public.np_pro_state(u); if (s->>'valid_until')::timestamptz is distinct from prev then raise exception 'Duplicate extension'; end if;
 s:=public.np_pro_stop(u);
 if (s->>'active')::boolean is distinct from true or (s->>'auto_renew')::boolean is distinct from false then raise exception 'Cancel failed'; end if;
 raise notice 'Test subscription transaction passed';
end $$;
rollback;
