-- Baza goală pentru proba locală a migrării 43 (proba-43.mjs): doar tabelele și coloanele atinse,
-- cu funcțiile de identitate simulate prin setări de sesiune. NU se rulează pe Supabase.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth;
grant usage on schema auth, public to anon, authenticated, service_role;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('proba.uid', true), '')::uuid $$;
create function public.current_tenant_id() returns uuid language sql stable as $$ select '00000000-0000-0000-0000-0000000000f1'::uuid where auth.uid() is not null $$;
create function public.is_tenant_owner(p_tenant uuid) returns boolean language sql stable as $$ select auth.uid() = '00000000-0000-0000-0000-0000000000a1' and p_tenant = public.current_tenant_id() $$;
create function public.operator_can_write(p text) returns boolean language sql stable as $$ select auth.uid() = '00000000-0000-0000-0000-0000000000b1' and p in ('comenzi','livrari') $$;
create function public.is_superadmin() returns boolean language sql stable as $$ select false $$;
create function public.bucharest_today() returns date language sql stable as $$ select (now() at time zone 'Europe/Bucharest')::date $$;
create function public.generate_business_id(p text) returns text language sql as $$ select p || '-' || substr(gen_random_uuid()::text, 1, 8) $$;
create function public.get_sellable_cal1_stock_summary(p uuid) returns table (disponibil_cal1_kg numeric) language sql as $$ select 1000::numeric $$;

create table public.tenants (id uuid primary key, nume_ferma text);
create type public.comanda_status as enum ('noua','confirmata','programata','in_livrare','livrata','anulata');
create table public.comenzi (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade, client_id uuid, client_nume_manual text, telefon text,
  locatie_livrare text, data_comanda date default current_date, data_livrare date, cantitate_kg numeric, pret_per_kg numeric, total numeric,
  order_kind text default 'manual', status public.comanda_status default 'in_livrare', observatii text, parent_comanda_id uuid, data_origin text,
  produs_id uuid, linked_vanzare_id uuid, created_at timestamptz default now(), updated_at timestamptz default now());
create table public.vanzari (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade, client_sync_id uuid default gen_random_uuid(), id_vanzare text,
  data date not null default current_date, client_id uuid, comanda_id uuid, cantitate_kg numeric not null, pret_lei_kg numeric not null,
  status_plata varchar, data_incasare date, suma_incasata_partial_lei numeric, data_incasare_partiala date,
  plati_aplicate uuid[] not null default '{}', observatii_ladite text, sync_status text, created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz default now());
create table public.vanzari_butasi (
  id uuid primary key default gen_random_uuid(), tenant_id uuid references public.tenants(id) on delete cascade, status text default 'noua', total_lei numeric default 0,
  avans_suma numeric not null default 0, avans_data date, data_comanda date not null default current_date, created_at timestamptz default now(), updated_at timestamptz);
create table public.cheltuieli_diverse (id uuid primary key default gen_random_uuid(), tenant_id uuid, suma_lei numeric, metoda_plata text);
create table public.investitii (id uuid primary key default gen_random_uuid(), tenant_id uuid, suma_lei numeric);
create table public.farmer_legal_docs (tenant_id uuid primary key, full_name text, cui text, locality text);
alter table public.vanzari enable row level security;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
insert into public.tenants values ('00000000-0000-0000-0000-0000000000f1', 'Proba'), ('00000000-0000-0000-0000-0000000000f2', 'Altă fermă');
