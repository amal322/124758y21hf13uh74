-- EGOX Operations v17 · финансы по заказам (проект worldsense-os).
-- Учёт WorldSense (app_private: ws3:tx и др.) не меняется: v17 читает его под входом
-- владельца (правило is_owner()). Здесь хранится только то, что добавляет v17:
-- привязка операции к заказу, статье, локации и человеку, и настройки расчёта.
-- Читать и писать могут только владельцы из egox_ops_members. Повторный запуск безопасен.

create table if not exists public.egox_ops_fin_links (
  tx_id      text primary key check (length(tx_id) between 1 and 120),
  order_id   text not null default '' check (length(order_id) <= 80),
  article    text not null default '' check (length(article) <= 160),
  loc_id     text not null default '' check (length(loc_id) <= 80),
  person     text not null default '' check (length(person) <= 120),
  note       text not null default '' check (length(note) <= 500),
  updated_by text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.egox_ops_fin_settings (
  key        text primary key check (key ~ '^[a-z0-9_.-]{1,60}$'),
  value      jsonb not null,
  updated_by text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.egox_ops_fin_links    enable row level security;
alter table public.egox_ops_fin_settings enable row level security;
revoke all on public.egox_ops_fin_links, public.egox_ops_fin_settings from anon, authenticated;

create or replace function public.egox_ops_fin_get()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform public.egox_ops_require(true);
  return json_build_object(
    'links', coalesce((select json_object_agg(tx_id, json_build_object('order', order_id, 'article', article, 'loc', loc_id,
                         'person', person, 'note', note, 'by', updated_by, 'at', updated_at)) from public.egox_ops_fin_links), '{}'::json),
    'settings', coalesce((select json_object_agg(key, value) from public.egox_ops_fin_settings), '{}'::json));
end $$;

-- p_links: [{"tx": "...", "order": "...", "article": "...", "loc": "...", "person": "...", "note": "..."}].
-- Пустые order, article, loc, person и note снимают привязку.
create or replace function public.egox_ops_fin_link(p_links jsonb)
returns json language plpgsql volatile security definer set search_path = public as $$
declare
  v_email text := public.egox_ops_require(true);
  r jsonb;
  n int := 0;
begin
  if jsonb_typeof(p_links) is distinct from 'array' or jsonb_array_length(p_links) > 2000 then
    perform public.egox_ops_fail(400, 'Ожидается список привязок до 2000 строк.');
  end if;
  for r in select value from jsonb_array_elements(p_links) loop
    if jsonb_typeof(r) <> 'object' or coalesce(r ->> 'tx', '') = '' then
      perform public.egox_ops_fail(400, 'У привязки нет операции.');
    end if;
    if coalesce(r ->> 'order', '') = '' and coalesce(r ->> 'article', '') = '' and coalesce(r ->> 'loc', '') = ''
       and coalesce(r ->> 'person', '') = '' and coalesce(r ->> 'note', '') = '' then
      delete from public.egox_ops_fin_links where tx_id = r ->> 'tx';
    else
      insert into public.egox_ops_fin_links (tx_id, order_id, article, loc_id, person, note, updated_by, updated_at)
      values (r ->> 'tx', coalesce(r ->> 'order', ''), coalesce(r ->> 'article', ''), coalesce(r ->> 'loc', ''),
              coalesce(r ->> 'person', ''), coalesce(r ->> 'note', ''), v_email, now())
      on conflict (tx_id) do update set order_id = excluded.order_id, article = excluded.article, loc_id = excluded.loc_id,
        person = excluded.person, note = excluded.note, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
    end if;
    n := n + 1;
  end loop;
  return json_build_object('saved', n);
end $$;

create or replace function public.egox_ops_fin_set(p_key text, p_value jsonb)
returns json language plpgsql volatile security definer set search_path = public as $$
declare
  v_email text := public.egox_ops_require(true);
begin
  if p_key is null or p_key !~ '^[a-z0-9_.-]{1,60}$' or p_value is null or octet_length(p_value::text) > 200000 then
    perform public.egox_ops_fail(400, 'Проверьте настройку.');
  end if;
  insert into public.egox_ops_fin_settings (key, value, updated_by, updated_at) values (p_key, p_value, v_email, now())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  return json_build_object('saved', true);
end $$;

revoke all on function public.egox_ops_fin_get(), public.egox_ops_fin_link(jsonb), public.egox_ops_fin_set(text, jsonb) from public, anon;
grant execute on function public.egox_ops_fin_get(), public.egox_ops_fin_link(jsonb), public.egox_ops_fin_set(text, jsonb) to authenticated;

-- Учётная запись по почте — только для функции egox-ops (service_role).
create or replace function public.egox_ops_admin_user(p_email text)
returns uuid language sql stable security definer set search_path = public, auth as $$
  select id from auth.users where lower(email) = lower(btrim(p_email)) limit 1
$$;
revoke all on function public.egox_ops_admin_user(text) from public, anon, authenticated;
grant execute on function public.egox_ops_admin_user(text) to service_role;

-- Синхронизация с WorldSense: чтение и запись только трёх ключей, только владельцами v17.
-- Запись — сравнением с хешем прочитанного значения: если ключ изменили (в WorldSense
-- или другой вкладке), запись отклоняется с 409 и синхронизация читает заново.
create or replace function public.egox_ops_ws_get(p_keys text[])
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform public.egox_ops_require(true);
  if p_keys is null or not p_keys <@ array['ws3:field', 'ws3:payroll', 'ws3:orders'] then
    perform public.egox_ops_fail(400, 'Недопустимый ключ WorldSense.');
  end if;
  return coalesce((select json_object_agg(key, json_build_object('value', value, 'hash', md5(value::text), 'at', updated_at)) from (
    select key, value, updated_at from public.app_private where key = any(p_keys) and key in ('ws3:field', 'ws3:payroll')
    union all
    select key, value, updated_at from public.app_shared where key = any(p_keys) and key = 'ws3:orders') x), '{}'::json);
end $$;

create or replace function public.egox_ops_ws_put(p_key text, p_hash text, p_value jsonb)
returns json language plpgsql volatile security definer set search_path = public as $$
declare
  n int;
begin
  perform public.egox_ops_require(true);
  if p_value is null or octet_length(p_value::text) > 5000000 then
    perform public.egox_ops_fail(400, 'Проверьте данные для WorldSense.');
  end if;
  if p_key in ('ws3:field', 'ws3:payroll') then
    update public.app_private set value = p_value, updated_at = now() where key = p_key and md5(value::text) = p_hash;
  elsif p_key = 'ws3:orders' then
    update public.app_shared set value = p_value, updated_at = now() where key = p_key and md5(value::text) = p_hash;
  else
    perform public.egox_ops_fail(400, 'Недопустимый ключ WorldSense.');
  end if;
  get diagnostics n = row_count;
  if n = 0 then
    perform public.egox_ops_fail(409, 'Данные WorldSense изменились во время синхронизации. Повторите.');
  end if;
  return json_build_object('saved', true, 'hash', md5(p_value::text));
end $$;

revoke all on function public.egox_ops_ws_get(text[]), public.egox_ops_ws_put(text, text, jsonb) from public, anon;
grant execute on function public.egox_ops_ws_get(text[]), public.egox_ops_ws_put(text, text, jsonb) to authenticated;
