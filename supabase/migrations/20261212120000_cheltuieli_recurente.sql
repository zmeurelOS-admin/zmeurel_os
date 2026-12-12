-- Prompt 38-financiar §3: cheltuieli recurente (combustibil pe luni, curent pe an împărțit pe luni).
--
-- NEAPLICATĂ: o rulează Andrei. Aditivă: un tabel nou, o coloană nouă (`cheltuieli_diverse.regula_recurenta_id`), politici pe tabelul nou.
-- Fără migrare, butonul „Cheltuială recurentă” nu apare.

-- Promptul 40: pe 12.12.2026 nimic de aici nu există în producție (totul e nou). Nicio funcție nouă.

begin;

create table if not exists public.cheltuieli_recurente (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  categorie text not null check (btrim(categorie) <> ''),
  descriere text not null check (btrim(descriere) <> ''),
  furnizor text,
  an integer not null check (an between 2000 and 2100),
  mod text not null check (mod in ('lunar', 'anual')),
  valori_luni numeric(12, 2)[] not null
    check (array_length(valori_luni, 1) = 12 and 0 <= all (valori_luni)),
  suma_anuala numeric(12, 2) check (suma_anuala is null or suma_anuala >= 0),
  client_sync_id uuid,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists cheltuieli_recurente_tenant_client_sync_id_uq
  on public.cheltuieli_recurente (tenant_id, client_sync_id)
  where client_sync_id is not null;
create index if not exists cheltuieli_recurente_tenant_an_idx
  on public.cheltuieli_recurente (tenant_id, an);

drop trigger if exists update_cheltuieli_recurente_updated_at on public.cheltuieli_recurente;
create trigger update_cheltuieli_recurente_updated_at
  before update on public.cheltuieli_recurente
  for each row execute function public.update_updated_at_column();

alter table public.cheltuieli_recurente enable row level security;

-- Doar proprietarul (ca citirea cheltuielilor, 20261122100000).
drop policy if exists cheltuieli_recurente_select on public.cheltuieli_recurente;
create policy cheltuieli_recurente_select on public.cheltuieli_recurente for select to authenticated
  using (tenant_id = public.current_tenant_id() and public.is_tenant_owner(tenant_id));
drop policy if exists cheltuieli_recurente_insert on public.cheltuieli_recurente;
create policy cheltuieli_recurente_insert on public.cheltuieli_recurente for insert to authenticated
  with check (tenant_id = public.current_tenant_id() and public.is_tenant_owner(tenant_id));
drop policy if exists cheltuieli_recurente_update on public.cheltuieli_recurente;
create policy cheltuieli_recurente_update on public.cheltuieli_recurente for update to authenticated
  using (tenant_id = public.current_tenant_id() and public.is_tenant_owner(tenant_id))
  with check (tenant_id = public.current_tenant_id() and public.is_tenant_owner(tenant_id));
drop policy if exists cheltuieli_recurente_delete on public.cheltuieli_recurente;
create policy cheltuieli_recurente_delete on public.cheltuieli_recurente for delete to authenticated
  using (tenant_id = public.current_tenant_id() and public.is_tenant_owner(tenant_id));

revoke all on public.cheltuieli_recurente from public, anon;
grant select, insert, update, delete on public.cheltuieli_recurente to authenticated;

-- Legătura lunii generate cu regula. Lunile generate au `client_sync_id` derivat din regulă și lună
-- (calculat în aplicație), deci indexul unic existent pe `client_sync_id` împiedică dublarea. Fără `auto_cheie`
-- aici: coloana aceea e semnul că manopera automată (20261212110000) e aplicată.
alter table public.cheltuieli_diverse
  add column if not exists regula_recurenta_id uuid
    references public.cheltuieli_recurente(id) on delete set null;
create index if not exists cheltuieli_diverse_regula_recurenta_idx
  on public.cheltuieli_diverse (regula_recurenta_id)
  where regula_recurenta_id is not null;

commit;
