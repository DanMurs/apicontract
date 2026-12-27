-- Схема базы данных «АпиКонтракт» для Supabase (PostgreSQL 15+).
-- Безопасная конфигурация: непубличная схема private, строгие RLS-политики,
-- индексы на все внешние ключи и триггер проверки подтверждённой земли.

create extension if not exists pgcrypto;

-- Непубличная служебная схема для helper-функций (недоступна через Data API)
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- 1. Профили пользователей
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null default 'farmer' check (role in ('farmer', 'beekeeper', 'moderator')),
  organization text default '',
  inn text default '',
  phone text default '',
  created_at timestamptz not null default now()
);

-- 2. Поля (сельхозучастки)
create table if not exists public.fields (
  id text primary key,
  name text not null,
  farm text not null,
  agronomist text not null,
  phone text default '',
  cadastral text not null,
  crop_id text not null,
  area_ha numeric not null check (area_ha > 0),
  bloom_start date not null,
  bloom_end date not null,
  fee_per_hive_rub integer not null default 0,
  pesticide_silence_confirmed boolean not null default false,
  night_access_road text default '',
  polygon jsonb not null,
  owner_id uuid references public.profiles (id) on delete set null,
  owner_email text default '',
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'pending', 'verified', 'rejected')),
  verification_note text default '',
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

-- 3. Документы подтверждения права на землю (ЕГРН / аренда)
create table if not exists public.land_documents (
  id text primary key,
  field_id text not null references public.fields (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  owner_email text default '',
  cadastral_number text not null,
  doc_kind text not null default 'egrn_xml'
    check (doc_kind in ('egrn_xml', 'egrn_pdf', 'lease_agreement', 'ownership_scan')),
  file_name text not null,
  file_size bigint not null check (file_size >= 0),
  file_hash_sha256 text not null,
  storage_path text not null default '',
  parsed_cadastral text default '',
  parsed_area_ha numeric,
  parsed_holder text default '',
  status text not null default 'pending'
    check (status in ('pending', 'verified', 'rejected')),
  reviewer_comment text default '',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- 4. Пасеки
create table if not exists public.apiaries (
  id text primary key,
  name text not null,
  beekeeper text not null,
  phone text default '',
  vet_passport text default '',
  type text not null default 'nomadic' check (type in ('nomadic', 'stationary')),
  trailer_type text default '',
  hives_count integer not null check (hives_count > 0),
  lat double precision not null,
  lon double precision not null,
  assigned_field_id text references public.fields (id) on delete set null,
  owner_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- 5. Зоны химобработок (ФГИС «Сатурн»)
create table if not exists public.treatments (
  id text primary key,
  saturn_number text not null,
  farm text not null,
  cadastral text not null,
  crop text default '',
  pesticide_name text not null,
  hazard_class integer not null check (hazard_class between 1 and 4),
  start_date date not null,
  end_date date not null,
  date_window text default '',
  lat double precision not null,
  lon double precision not null,
  source_url text default '',
  polygon jsonb not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- 6. Зафиксированные контракты опыления
create table if not exists public.contracts (
  field_id text primary key references public.fields (id) on delete cascade,
  signed_by uuid references public.profiles (id) on delete set null,
  signed_at timestamptz not null default now()
);

-- Индексы на все внешние ключи
create index if not exists idx_fields_owner_id on public.fields (owner_id);
create index if not exists idx_land_documents_field_id on public.land_documents (field_id);
create index if not exists idx_land_documents_user_id on public.land_documents (user_id);
create index if not exists idx_apiaries_assigned_field_id on public.apiaries (assigned_field_id);
create index if not exists idx_apiaries_owner_id on public.apiaries (owner_id);
create index if not exists idx_treatments_created_by on public.treatments (created_by);
create index if not exists idx_contracts_signed_by on public.contracts (signed_by);

-- Проверка роли модератора в непубличной схеме private
create or replace function private.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'moderator'
  );
$$;

revoke all on function private.is_moderator() from public, anon;
grant execute on function private.is_moderator() to authenticated;

-- Проверка, что пользователь не может сам повысить себе роль
create or replace function private.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role
  from public.profiles
  where id = (select auth.uid());
$$;

revoke all on function private.current_user_role() from public, anon;
grant execute on function private.current_user_role() to authenticated;

-- Автосоздание профиля при регистрации через Supabase Auth
-- Роль ограничивается farmer/beekeeper, чтобы нельзя было подставить moderator из клиента.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role, organization, inn, phone)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    case
      when new.raw_user_meta_data ->> 'role' in ('farmer', 'beekeeper')
        then new.raw_user_meta_data ->> 'role'
      else 'farmer'
    end,
    coalesce(new.raw_user_meta_data ->> 'organization', ''),
    coalesce(new.raw_user_meta_data ->> 'inn', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Жёсткое правило целостности на уровне БД:
-- нельзя привязать пасеку к участку, если право на землю не подтверждено.
create or replace function private.check_apiary_field_verified()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  f_status text;
begin
  if new.assigned_field_id is not null then
    select verification_status into f_status
    from public.fields
    where id = new.assigned_field_id;

    if f_status is distinct from 'verified' then
      raise exception 'Нельзя разместить пасеку: участок % не подтверждён (статус: %)',
        new.assigned_field_id, coalesce(f_status, 'не найден');
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.check_apiary_field_verified() from public, anon, authenticated;

drop trigger if exists trg_check_apiary_field_verified on public.apiaries;
create trigger trg_check_apiary_field_verified
  before insert or update on public.apiaries
  for each row execute function private.check_apiary_field_verified();

-- Явный доступ к таблицам через Data API (защита обеспечивается RLS ниже)
grant select on public.fields, public.apiaries, public.treatments, public.contracts to anon;
grant select, insert, update, delete on public.fields, public.apiaries, public.treatments, public.contracts to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update on public.land_documents to authenticated;

-- Включение RLS на всех таблицах public
alter table public.profiles enable row level security;
alter table public.fields enable row level security;
alter table public.land_documents enable row level security;
alter table public.apiaries enable row level security;
alter table public.treatments enable row level security;
alter table public.contracts enable row level security;

-- profiles
drop policy if exists "profiles_select_self_or_mod" on public.profiles;
create policy "profiles_select_self_or_mod" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id or (select private.is_moderator()));

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and role = (select private.current_user_role())
  );

-- fields
drop policy if exists "fields_select_all" on public.fields;
create policy "fields_select_all" on public.fields
  for select to anon, authenticated
  using (true);

drop policy if exists "fields_insert_auth" on public.fields;
create policy "fields_insert_auth" on public.fields
  for insert to authenticated
  with check (
    (select auth.uid()) = owner_id
    and verification_status in ('unverified', 'pending')
  );

drop policy if exists "fields_update_owner_or_mod" on public.fields;
create policy "fields_update_owner_or_mod" on public.fields
  for update to authenticated
  using (
    (select private.is_moderator())
    or (select auth.uid()) = owner_id
    or owner_id is null
  )
  with check (
    (select private.is_moderator())
    or (
      ((select auth.uid()) = owner_id or owner_id is null)
      and verification_status in ('unverified', 'pending')
    )
  );

drop policy if exists "fields_delete_owner_or_mod" on public.fields;
create policy "fields_delete_owner_or_mod" on public.fields
  for delete to authenticated
  using ((select auth.uid()) = owner_id or (select private.is_moderator()));

-- land_documents
drop policy if exists "docs_select_owner_or_mod" on public.land_documents;
create policy "docs_select_owner_or_mod" on public.land_documents
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    or user_id is null
    or (select private.is_moderator())
  );

drop policy if exists "docs_insert_auth" on public.land_documents;
create policy "docs_insert_auth" on public.land_documents
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'pending'
  );

drop policy if exists "docs_update_mod_only" on public.land_documents;
create policy "docs_update_mod_only" on public.land_documents
  for update to authenticated
  using ((select private.is_moderator()))
  with check ((select private.is_moderator()));

-- apiaries
drop policy if exists "apiaries_select_all" on public.apiaries;
create policy "apiaries_select_all" on public.apiaries
  for select to anon, authenticated
  using (true);

drop policy if exists "apiaries_insert_auth" on public.apiaries;
create policy "apiaries_insert_auth" on public.apiaries
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists "apiaries_update_owner_or_mod" on public.apiaries;
create policy "apiaries_update_owner_or_mod" on public.apiaries
  for update to authenticated
  using ((select auth.uid()) = owner_id or (select private.is_moderator()))
  with check ((select auth.uid()) = owner_id or (select private.is_moderator()));

drop policy if exists "apiaries_delete_owner_or_mod" on public.apiaries;
create policy "apiaries_delete_owner_or_mod" on public.apiaries
  for delete to authenticated
  using ((select auth.uid()) = owner_id or (select private.is_moderator()));

-- treatments
drop policy if exists "treatments_select_all" on public.treatments;
create policy "treatments_select_all" on public.treatments
  for select to anon, authenticated
  using (true);

drop policy if exists "treatments_insert_auth" on public.treatments;
create policy "treatments_insert_auth" on public.treatments
  for insert to authenticated
  with check ((select auth.uid()) = created_by);

drop policy if exists "treatments_delete_owner_or_mod" on public.treatments;
create policy "treatments_delete_owner_or_mod" on public.treatments
  for delete to authenticated
  using ((select auth.uid()) = created_by or (select private.is_moderator()));

-- contracts
drop policy if exists "contracts_select_all" on public.contracts;
create policy "contracts_select_all" on public.contracts
  for select to anon, authenticated
  using (true);

drop policy if exists "contracts_insert_auth" on public.contracts;
create policy "contracts_insert_auth" on public.contracts
  for insert to authenticated
  with check ((select auth.uid()) = signed_by);

-- Приватное хранилище документов ЕГРН (INSERT + SELECT + UPDATE для upsert)
insert into storage.buckets (id, name, public)
values ('land-documents', 'land-documents', false)
on conflict (id) do nothing;

drop policy if exists "land_docs_upload_auth" on storage.objects;
create policy "land_docs_upload_auth" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'land-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "land_docs_read_owner_or_mod" on storage.objects;
create policy "land_docs_read_owner_or_mod" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'land-documents'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.is_moderator())
    )
  );

drop policy if exists "land_docs_update_owner" on storage.objects;
create policy "land_docs_update_owner" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'land-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'land-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
