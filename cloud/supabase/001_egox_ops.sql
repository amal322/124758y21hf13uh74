-- EGOX Operations v17 · облачное хранилище в Supabase (проект worldsense-os).
-- Повторяет контракт service/workspace.py: две базы (live, training), версии с
-- проверкой «ожидаемой» версии, 15 последних версий, неизменяемые фото, копии.
-- Доступ только у адресов из egox_ops_members. Таблицы закрыты RLS без политик:
-- читать и писать можно только через функции ниже (SECURITY DEFINER).
-- Повторный запуск безопасен.

create table if not exists public.egox_ops_members (
  email      text primary key check (email = lower(btrim(email)) and email like '%_@_%'),
  name       text not null default '',
  role       text not null default 'member' check (role in ('owner', 'member')),
  added_at   timestamptz not null default now()
);

create table if not exists public.egox_ops_revisions (
  scope      text   not null check (scope in ('live', 'training')),
  revision   bigint not null check (revision > 0),
  updated_ms bigint not null,
  raw_bytes  integer not null check (raw_bytes > 0),
  digest     text   not null,
  payload    text   not null,
  updated_by text   not null default '',
  primary key (scope, revision)
);

create table if not exists public.egox_ops_photos (
  key        text primary key,
  mime       text not null,
  digest     text not null,
  payload    bytea not null,
  created_by text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.egox_ops_backups (
  id                 bigserial primary key,
  name               text not null unique,
  created_at         timestamptz not null default now(),
  created_by         text not null default '',
  live_revision      bigint,
  training_revision  bigint,
  live_payload       text,
  training_payload   text
);

alter table public.egox_ops_members   enable row level security;
alter table public.egox_ops_revisions enable row level security;
alter table public.egox_ops_photos    enable row level security;
alter table public.egox_ops_backups   enable row level security;
revoke all on public.egox_ops_members, public.egox_ops_revisions,
              public.egox_ops_photos, public.egox_ops_backups from anon, authenticated;

-- Ошибки уходят клиенту как HTTP-статус: PostgREST превращает SQLSTATE PTxyz в xyz.
create or replace function public.egox_ops_fail(p_status int, p_message text)
returns void language plpgsql volatile as $$
begin
  raise exception using errcode = 'PT' || p_status::text, message = p_message;
end $$;

-- Текущий пользователь из JWT. Пустая строка — нет входа.
create or replace function public.egox_ops_email()
returns text language sql stable as $$
  select lower(coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email', ''))
$$;

create or replace function public.egox_ops_require(p_owner boolean default false)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  v_email text := public.egox_ops_email();
  v_role  text;
begin
  if v_email = '' then
    perform public.egox_ops_fail(401, 'Войдите в EGOX Operations.');
  end if;
  select role into v_role from public.egox_ops_members where email = v_email;
  if v_role is null then
    perform public.egox_ops_fail(403, 'У этой учётной записи нет доступа к EGOX Operations. Обратитесь к Амалю.');
  end if;
  if p_owner and v_role <> 'owner' then
    perform public.egox_ops_fail(403, 'Действие доступно только владельцам.');
  end if;
  return v_email;
end $$;

create or replace function public.egox_ops_me()
returns json language plpgsql stable security definer set search_path = public as $$
declare
  v_email text := public.egox_ops_require();
begin
  return (select json_build_object('email', m.email, 'name', m.name, 'role', m.role)
            from public.egox_ops_members m where m.email = v_email);
end $$;

create or replace function public.egox_ops_scope(p_scope text)
returns void language plpgsql stable as $$
begin
  if p_scope is null or p_scope not in ('live', 'training') then
    perform public.egox_ops_fail(400, 'Выберите рабочую или учебную базу.');
  end if;
end $$;

-- Проверка формата как в workspace._validate.
create or replace function public.egox_ops_validate(p_scope text, p_data jsonb)
returns void language plpgsql stable as $$
declare
  bad   constant text := 'Некорректный формат данных EGOX. Проверьте исходную копию.';
  v_db  jsonb;
  v_rv  jsonb;
  k     text;
  rows  jsonb;
  r     jsonb;
  ids   text[];
begin
  if jsonb_typeof(p_data) is distinct from 'object'
     or (select array_agg(x order by x) from jsonb_object_keys(p_data) x) is distinct from array['db', 'reviews'] then
    perform public.egox_ops_fail(400, bad);
  end if;
  v_db := p_data -> 'db';
  v_rv := p_data -> 'reviews';
  if jsonb_typeof(v_db) is distinct from 'object' or (v_db -> 'v') is distinct from '3'::jsonb then
    perform public.egox_ops_fail(400, bad);
  end if;
  if (p_scope = 'live' and v_db ? 'training16')
     or (p_scope = 'training' and (v_db -> 'training16') is distinct from 'true'::jsonb) then
    perform public.egox_ops_fail(400, 'Учебные и рабочие данные должны храниться отдельно.');
  end if;
  foreach k in array array['agents', 'locs', 'orders', 'people', 'customers', 'contracts'] loop
    rows := v_db -> k;
    if jsonb_typeof(rows) is distinct from 'array' then
      perform public.egox_ops_fail(400, bad);
    end if;
    ids := array[]::text[];
    for r in select value from jsonb_array_elements(rows) loop
      if jsonb_typeof(r) is distinct from 'object' or jsonb_typeof(r -> 'id') is distinct from 'string'
         or (r ->> 'id') = '' or (r ->> 'id') = any(ids) then
        perform public.egox_ops_fail(400, bad);
      end if;
      ids := ids || (r ->> 'id');
    end loop;
  end loop;
  foreach k in array array['events', 'runs15', 'proposals16', 'drafts12', 'scenarios15', 'payroll21', 'shiftConfig15'] loop
    rows := case when k = 'events' then v_db -> k else coalesce(v_db -> k, '[]'::jsonb) end;
    if jsonb_typeof(rows) is distinct from 'array'
       or exists (select 1 from jsonb_array_elements(rows) e where jsonb_typeof(e) <> 'object') then
      perform public.egox_ops_fail(400, bad);
    end if;
  end loop;
  if jsonb_typeof(v_rv) is distinct from 'object' or jsonb_typeof(v_rv -> 'entries') is distinct from 'object'
     or exists (select 1 from jsonb_each(v_rv -> 'entries') e where jsonb_typeof(e.value) <> 'object')
     or exists (select 1 from jsonb_object_keys(v_rv) x where x not in ('entries', 'enabled', 'critical'))
     or (v_rv ? 'enabled' and jsonb_typeof(v_rv -> 'enabled') <> 'boolean')
     or (v_rv ? 'critical' and jsonb_typeof(v_rv -> 'critical') <> 'boolean') then
    perform public.egox_ops_fail(400, bad);
  end if;
end $$;

-- GET /api/workspace?scope=…[&revision=…]
create or replace function public.egox_ops_get(p_scope text, p_revision bigint default null)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  r public.egox_ops_revisions;
begin
  perform public.egox_ops_require();
  perform public.egox_ops_scope(p_scope);
  if p_revision is not null and (p_revision < 1 or p_revision >= 9007199254740992) then
    perform public.egox_ops_fail(400, 'Неверный номер версии.');
  end if;
  select * into r from public.egox_ops_revisions
   where scope = p_scope and (p_revision is null or revision = p_revision)
   order by revision desc limit 1;
  if not found then
    if p_revision is not null then
      perform public.egox_ops_fail(404, 'Версия не найдена в истории этой базы.');
    end if;
    return json_build_object('revision', 0, 'updatedAt', 0, 'data', null);
  end if;
  if encode(sha256(convert_to(r.payload, 'UTF8')), 'hex') <> r.digest then
    perform public.egox_ops_fail(500, 'Версия базы повреждена. Выберите исправную копию из истории.');
  end if;
  return json_build_object('revision', r.revision, 'updatedAt', r.updated_ms, 'data', r.payload::json);
end $$;

create or replace function public.egox_ops_history(p_scope text)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform public.egox_ops_require();
  perform public.egox_ops_scope(p_scope);
  return json_build_object('versions', coalesce((
    select json_agg(json_build_object('revision', revision, 'updatedAt', updated_ms, 'bytes', raw_bytes,
                                      'by', updated_by) order by revision desc)
      from public.egox_ops_revisions where scope = p_scope), '[]'::json));
end $$;

create or replace function public.egox_ops_head(p_scope text)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  r record;
begin
  perform public.egox_ops_require();
  perform public.egox_ops_scope(p_scope);
  select revision, updated_ms, raw_bytes, updated_by into r from public.egox_ops_revisions
   where scope = p_scope order by revision desc limit 1;
  if not found then
    return json_build_object('revision', 0, 'updatedAt', 0, 'bytes', 0);
  end if;
  return json_build_object('revision', r.revision, 'updatedAt', r.updated_ms, 'bytes', r.raw_bytes, 'by', r.updated_by);
end $$;

-- POST /api/workspace {scope, expected, data}: запись только поверх ожидаемой версии.
create or replace function public.egox_ops_put(p_scope text, p_expected bigint, p_data json)
returns json language plpgsql volatile security definer set search_path = public as $$
declare
  v_email   text := public.egox_ops_require();
  v_raw     text;
  v_bytes   integer;
  v_head    bigint;
  v_rev     bigint;
  v_updated bigint;
begin
  perform public.egox_ops_scope(p_scope);
  if p_expected is null or p_expected < 0 or p_expected >= 9007199254740992 then
    perform public.egox_ops_fail(400, 'Неверный номер версии.');
  end if;
  if p_data is null then
    perform public.egox_ops_fail(400, 'Некорректный формат данных EGOX. Проверьте исходную копию.');
  end if;
  v_raw := p_data::text;
  v_bytes := octet_length(v_raw);
  if v_bytes > 32 * 1024 * 1024 then
    perform public.egox_ops_fail(413, 'Размер базы превышает 32 МиБ.');
  end if;
  perform public.egox_ops_validate(p_scope, p_data::jsonb);
  -- Одна блокировка на базу: проверка версии, запись и чистка истории.
  perform pg_advisory_xact_lock(hashtext('egox_ops_workspace:' || p_scope));
  select coalesce(max(revision), 0) into v_head from public.egox_ops_revisions where scope = p_scope;
  if p_expected <> v_head then
    perform public.egox_ops_fail(409, 'На сервере уже есть другая версия. Сохраните локальную копию и обновите страницу.');
  end if;
  v_rev := p_expected + 1;
  v_updated := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
  insert into public.egox_ops_revisions (scope, revision, updated_ms, raw_bytes, digest, payload, updated_by)
  values (p_scope, v_rev, v_updated, v_bytes, encode(sha256(convert_to(v_raw, 'UTF8')), 'hex'), v_raw, v_email);
  delete from public.egox_ops_revisions where scope = p_scope and revision <= v_rev - 15;
  return json_build_object('revision', v_rev, 'updatedAt', v_updated);
end $$;

create or replace function public.egox_ops_photo_put(p_key text, p_mime text, p_content text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare
  v_email text := public.egox_ops_require();
  v_blob  bytea;
  v_old   public.egox_ops_photos;
begin
  if p_key is null or p_key !~ '^local-[A-Za-z0-9_-]{1,120}$' then
    perform public.egox_ops_fail(400, 'Неверный идентификатор фотографии.');
  end if;
  begin
    v_blob := decode(coalesce(p_content, ''), 'base64');
  exception when others then
    perform public.egox_ops_fail(400, 'Проверьте параметры запроса к базе.');
  end;
  if octet_length(v_blob) > 6000000 then
    perform public.egox_ops_fail(413, 'Размер фотографии превышает 6 МБ.');
  end if;
  if not ((p_mime = 'image/jpeg' and substring(v_blob from 1 for 3) = '\xffd8ff'::bytea)
       or (p_mime = 'image/png' and substring(v_blob from 1 for 8) = '\x89504e470d0a1a0a'::bytea)
       or (p_mime = 'image/webp' and substring(v_blob from 1 for 4) = '\x52494646'::bytea
                                 and substring(v_blob from 9 for 4) = '\x57454250'::bytea)) then
    perform public.egox_ops_fail(400, 'Приложите фото JPG, PNG или WebP с верным типом файла.');
  end if;
  perform pg_advisory_xact_lock(hashtext('egox_ops_photo:' || p_key));
  select * into v_old from public.egox_ops_photos where key = p_key;
  if not found then
    insert into public.egox_ops_photos (key, mime, digest, payload, created_by)
    values (p_key, p_mime, encode(sha256(v_blob), 'hex'), v_blob, v_email);
  elsif v_old.mime <> p_mime or v_old.payload <> v_blob then
    perform public.egox_ops_fail(409, 'Этот идентификатор занят другой фотографией.');
  end if;
  return json_build_object('stored', true);
end $$;

create or replace function public.egox_ops_photo_get(p_key text)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  r public.egox_ops_photos;
begin
  perform public.egox_ops_require();
  if p_key is null or p_key !~ '^local-[A-Za-z0-9_-]{1,120}$' then
    perform public.egox_ops_fail(400, 'Неверный идентификатор фотографии.');
  end if;
  select * into r from public.egox_ops_photos where key = p_key;
  if not found then
    perform public.egox_ops_fail(404, 'Фотография не найдена на сервере.');
  end if;
  if encode(sha256(r.payload), 'hex') <> r.digest then
    perform public.egox_ops_fail(500, 'Фотография повреждена. Проверьте резервную копию.');
  end if;
  return json_build_object('mime', r.mime, 'content', translate(encode(r.payload, 'base64'), E'\n', ''));
end $$;

-- Копия обеих баз на момент вызова. Фото неизменяемы и остаются в egox_ops_photos.
create or replace function public.egox_ops_backup()
returns json language plpgsql volatile security definer set search_path = public as $$
declare
  v_email text := public.egox_ops_require();
  v_name  text;
  lr public.egox_ops_revisions;
  tr public.egox_ops_revisions;
begin
  perform pg_advisory_xact_lock(hashtext('egox_ops_workspace:live'));
  perform pg_advisory_xact_lock(hashtext('egox_ops_workspace:training'));
  select * into lr from public.egox_ops_revisions where scope = 'live' order by revision desc limit 1;
  select * into tr from public.egox_ops_revisions where scope = 'training' order by revision desc limit 1;
  v_name := 'egox-' || to_char(clock_timestamp() at time zone 'Asia/Tashkent', 'YYYYMMDD-HH24MISS-MS');
  insert into public.egox_ops_backups (name, created_by, live_revision, training_revision, live_payload, training_payload)
  values (v_name, v_email, lr.revision, tr.revision, lr.payload, tr.payload);
  return json_build_object('file', v_name);
end $$;

-- Список доступа (только владельцы).
create or replace function public.egox_ops_members_list()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform public.egox_ops_require(true);
  return coalesce((select json_agg(json_build_object('email', email, 'name', name, 'role', role) order by role, email)
                     from public.egox_ops_members), '[]'::json);
end $$;

revoke all on function public.egox_ops_fail(int, text), public.egox_ops_email(), public.egox_ops_require(boolean),
  public.egox_ops_scope(text), public.egox_ops_validate(text, jsonb) from public, anon, authenticated;
revoke all on function public.egox_ops_me(), public.egox_ops_get(text, bigint), public.egox_ops_history(text),
  public.egox_ops_head(text), public.egox_ops_put(text, bigint, json), public.egox_ops_photo_put(text, text, text),
  public.egox_ops_photo_get(text), public.egox_ops_backup(), public.egox_ops_members_list() from public, anon;
grant execute on function public.egox_ops_me(), public.egox_ops_get(text, bigint), public.egox_ops_history(text),
  public.egox_ops_head(text), public.egox_ops_put(text, bigint, json), public.egox_ops_photo_put(text, text, text),
  public.egox_ops_photo_get(text), public.egox_ops_backup(), public.egox_ops_members_list() to authenticated;
