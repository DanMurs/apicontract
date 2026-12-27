-- Схема базы данных «АпиКонтракт» для Supabase (PostgreSQL 15+).
-- Выполните весь файл целиком в разделе SQL Editor вашего проекта Supabase.

create extension if not exists pgcrypto;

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

-- Вспомогательная проверка роли модератора
create or replace function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'moderator'
  );
$$;

-- Автосоздание профиля при регистрации через Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role, organization, inn, phone)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    case
      when new.raw_user_meta_data ->> 'role' in ('farmer', 'beekeeper', 'moderator')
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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Жёсткое правило целостности на уровне БД:
-- нельзя привязать пасеку к участку, если право на землю не подтверждено.
create or replace function public.check_apiary_field_verified()
returns trigger
language plpgsql
set search_path = public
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

drop trigger if exists trg_check_apiary_field_verified on public.apiaries;
create trigger trg_check_apiary_field_verified
  before insert or update on public.apiaries
  for each row execute function public.check_apiary_field_verified();

-- RLS политики
alter table public.profiles enable row level security;
alter table public.fields enable row level security;
alter table public.land_documents enable row level security;
alter table public.apiaries enable row level security;
alter table public.treatments enable row level security;
alter table public.contracts enable row level security;

-- profiles
create policy "profiles_select_self_or_mod" on public.profiles
  for select using (auth.uid() = id or public.is_moderator());
create policy "profiles_update_self" on public.profiles
  for update using (auth.uid() = id);

-- fields (геослой виден всем; добавлять могут авторизованные; статус верификации меняет только модератор)
create policy "fields_select_all" on public.fields
  for select using (true);
create policy "fields_insert_auth" on public.fields
  for insert with check (auth.uid() is not null);
create policy "fields_update_owner_or_mod" on public.fields
  for update using (auth.uid() = owner_id or public.is_moderator());
create policy "fields_delete_owner_or_mod" on public.fields
  for delete using (auth.uid() = owner_id or public.is_moderator());

-- land_documents (видит только владелец и модератор)
create policy "docs_select_owner_or_mod" on public.land_documents
  for select using (auth.uid() = user_id or public.is_moderator());
create policy "docs_insert_auth" on public.land_documents
  for insert with check (auth.uid() = user_id);
create policy "docs_update_mod_only" on public.land_documents
  for update using (public.is_moderator());

-- apiaries
create policy "apiaries_select_all" on public.apiaries
  for select using (true);
create policy "apiaries_insert_auth" on public.apiaries
  for insert with check (auth.uid() is not null);
create policy "apiaries_update_owner_or_mod" on public.apiaries
  for update using (auth.uid() = owner_id or public.is_moderator());
create policy "apiaries_delete_owner_or_mod" on public.apiaries
  for delete using (auth.uid() = owner_id or public.is_moderator());

-- treatments
create policy "treatments_select_all" on public.treatments
  for select using (true);
create policy "treatments_insert_auth" on public.treatments
  for insert with check (auth.uid() is not null);
create policy "treatments_delete_owner_or_mod" on public.treatments
  for delete using (auth.uid() = created_by or public.is_moderator());

-- contracts
create policy "contracts_select_all" on public.contracts
  for select using (true);
create policy "contracts_insert_auth" on public.contracts
  for insert with check (auth.uid() is not null);

-- Приватное хранилище документов ЕГРН
insert into storage.buckets (id, name, public)
values ('land-documents', 'land-documents', false)
on conflict (id) do nothing;

create policy "land_docs_upload_auth" on storage.objects
  for insert with check (
    bucket_id = 'land-documents' and auth.uid() is not null
  );

create policy "land_docs_read_owner_or_mod" on storage.objects
  for select using (
    bucket_id = 'land-documents' and (
      owner = auth.uid() or public.is_moderator()
    )
  );
