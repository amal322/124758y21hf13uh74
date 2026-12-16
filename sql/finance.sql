-- Execute only after reviewing the schema and backing up worldsense-os.
-- This template cannot change an existing app_private table or migrate unknown data.
begin;
do $$
begin
  if to_regclass('public.app_private') is null then
    create table public.app_private(key text primary key, value jsonb not null);
    alter table public.app_private enable row level security;
    revoke all on table public.app_private from anon, authenticated, public;
  end if;
  if not (select relrowsecurity from pg_class where oid='public.app_private'::regclass)
    or has_table_privilege('anon','public.app_private','SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('authenticated','public.app_private','SELECT,INSERT,UPDATE,DELETE')
    or not exists(select 1 from information_schema.columns where table_schema='public' and table_name='app_private' and column_name='value' and data_type='jsonb')
    or not exists(select 1 from information_schema.columns where table_schema='public' and table_name='app_private' and column_name='key' and data_type='text')
  then raise exception 'Review grants, RLS and table mapping. No changes applied.'; end if;
end $$;
create schema if not exists egox_finance;
revoke all on schema egox_finance from public, anon, authenticated;
create table if not exists egox_finance.server_access (uid uuid primary key references auth.users(id));
create table if not exists egox_finance.backups (revision bigint primary key, ts timestamptz default now(), actor uuid not null, reason text, snapshot jsonb not null);
revoke all on all tables in schema egox_finance from public,anon,authenticated;

create or replace function public.egox_money_v26(request jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 old_data jsonb;
 new_data jsonb := request->'data';
 aux jsonb;
 k text;
 rev bigint;
 uid_now uuid := auth.uid();
begin
 if uid_now is null or not exists(select 1 from egox_finance.server_access a where a.uid=uid_now)
 then raise exception 'Access denied'; end if;
 if request->>'op'='history' then
   return coalesce((select jsonb_agg(jsonb_build_array(revision+1,to_char(ts at time zone 'Asia/Tashkent','YYYY-MM-DD HH24:MI:SS'),'amal',reason) order by revision desc)
    from (select * from egox_finance.backups order by revision desc limit 80) s),'[]'::jsonb);
 end if;
 if request->>'op'='commit' then lock table public.app_private in share row exclusive mode; end if;
 select coalesce(jsonb_object_agg(substr(key,5),value),'{}'::jsonb) into old_data from public.app_private
 where key in ('ws3:tx','ws3:payroll','ws3:debts','ws3:invoices','ws3:money');
 aux:=coalesce(old_data->'money','{"revision":0,"extra":{}}'::jsonb);
 if not (aux ? 'revision' and aux ? 'extra') or jsonb_typeof(aux->'extra')!='object'
   or aux - 'revision' - 'extra'<>'{}'::jsonb or (aux->'extra') ?| array['tx','payroll','invoices','debts']
 then raise exception 'Cannot migrate ws3:money'; end if;
 rev:=(aux->>'revision')::bigint;
 old_data:=(old_data-'money') || (aux->'extra');
 if request->>'op'='read' then return jsonb_build_object('revision',rev,'data',old_data); end if;
 if (request->>'op') is distinct from 'commit' or rev is distinct from (request->>'revision')::bigint
    or old_data is distinct from request->'expected' or jsonb_typeof(new_data) is distinct from 'object'
 then raise exception 'Stale or invalid'; end if;
 insert into egox_finance.backups(revision,actor,reason,snapshot) values (rev,uid_now,request->>'reason',old_data);
 foreach k in array array['tx','payroll','debts','invoices'] loop
   if new_data ? k then
     if jsonb_typeof(new_data->k)!='array' then raise exception 'Invalid list'; end if;
     insert into public.app_private(key,value) values('ws3:'||k,new_data->k)
     on conflict(key) do update set value=excluded.value;
   elsif old_data ? k then raise exception 'Cannot remove a register';
   end if;
 end loop;
 insert into public.app_private(key,value) values('ws3:money',jsonb_build_object('revision',rev+1,
   'extra',new_data-'tx'-'payroll'-'debts'-'invoices')) on conflict(key) do update set value=excluded.value;
 return to_jsonb(rev+1);
end $$;
revoke all on function public.egox_money_v26(jsonb) from public,anon,authenticated;
grant execute on function public.egox_money_v26(jsonb) to authenticated;
-- Separately allow only the dedicated server account UUID using the reviewed procedure in MONEY.md.
commit;
