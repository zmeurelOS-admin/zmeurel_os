-- Promptul 37, §5: încasările unei comenzi de material săditor — istoricul plăților și RPC-ul atomic, idempotent.
--
-- Aditivă. Comenzile vechi rămân cu `avans_suma` / `avans_data` (suma încasată până acum și ziua ultimei plăți);
-- o plată nouă se adaugă la `avans_suma` și se ține, cu ziua ei, în `vanzari_butasi_plati`.
--
-- Semnăturile folosite (verificate în migrările existente):
--   public.current_tenant_id() returns uuid                      (20260621102224)
--   public.is_tenant_owner(p_tenant uuid) returns boolean        (20260619064820)
--   public.is_superadmin(check_user_id uuid default auth.uid())  (20260618045206)
--   public.bucharest_today() returns date                        (2026022602)
--   public.vanzari_butasi.updated_at timestamptz                 (2026022400, baseline)
--
-- Banii doar la proprietar: citirea plăților și RPC-ul cer `is_tenant_owner`. Pe tabelul nou NU există politici de
-- insert / update / delete: scrierea trece doar prin RPC (SECURITY DEFINER).
--
-- Aplicația merge și fără migrare: „Încasează” scrie atunci direct `avans_suma` / `avans_data`, condiționat pe
-- valoarea veche (fără istoric). Migrarea NU se aplică din aplicație; o aplică Andrei după verificare.

create table if not exists public.vanzari_butasi_plati (
  -- Cheia plății, generată de aplicație: aceeași plată trimisă de două ori (reîncercare, dublu-clic) nu se dublează.
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  comanda_id uuid not null references public.vanzari_butasi(id) on delete cascade,
  suma_lei numeric(12, 2) not null check (suma_lei > 0),
  data date not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);

comment on table public.vanzari_butasi_plati is
  'Încasările unei comenzi de material săditor (promptul 37). Scriere doar prin adauga_plata_butasi; citire doar proprietarul fermei.';

create index if not exists vanzari_butasi_plati_comanda_idx on public.vanzari_butasi_plati (comanda_id, data);
create index if not exists vanzari_butasi_plati_tenant_idx on public.vanzari_butasi_plati (tenant_id);

alter table public.vanzari_butasi_plati enable row level security;

drop policy if exists vanzari_butasi_plati_owner_select on public.vanzari_butasi_plati;
create policy vanzari_butasi_plati_owner_select on public.vanzari_butasi_plati
  for select to authenticated
  using (public.is_tenant_owner(tenant_id) or public.is_superadmin());

revoke all on table public.vanzari_butasi_plati from anon;
grant select on table public.vanzari_butasi_plati to authenticated;
grant all on table public.vanzari_butasi_plati to service_role;

create or replace function public.adauga_plata_butasi(
  p_comanda_id uuid,
  p_suma_lei numeric,
  p_data date,
  p_plata_id uuid
)
returns public.vanzari_butasi
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_comanda public.vanzari_butasi;
  v_suma numeric;
  v_total numeric;
  v_primit numeric;
  v_rest numeric;
  v_data date;
begin
  if v_user_id is null then
    raise exception 'Neautorizat';
  end if;

  select public.current_tenant_id() into v_tenant_id;

  if v_tenant_id is null then
    raise exception 'Tenant invalid pentru utilizatorul curent.';
  end if;

  -- Banii doar la proprietar (operatorii nu au modulul Material săditor).
  if not public.is_tenant_owner(v_tenant_id) then
    raise exception 'forbidden_read_only';
  end if;

  if p_plata_id is null then
    raise exception 'Plata nu are cheie. Reîncarcă pagina și încearcă din nou.';
  end if;

  select *
  into v_comanda
  from public.vanzari_butasi
  where id = p_comanda_id
    and tenant_id = v_tenant_id
  for update;

  if not found then
    raise exception 'Comanda nu a fost găsită.';
  end if;

  -- Aceeași plată trimisă a doua oară: comanda neschimbată.
  if exists (select 1 from public.vanzari_butasi_plati where id = p_plata_id) then
    return v_comanda;
  end if;

  if v_comanda.status = 'anulata' then
    raise exception 'Comanda e anulată.'
      using errcode = 'P0001', detail = 'COMANDA_ANULATA';
  end if;

  v_suma := round(coalesce(p_suma_lei, 0)::numeric, 2);
  if v_suma <= 0 then
    raise exception 'Suma primită trebuie să fie mai mare decât 0.';
  end if;

  v_data := coalesce(p_data, public.bucharest_today());
  v_total := round(coalesce(v_comanda.total_lei, 0)::numeric, 2);
  v_primit := least(greatest(round(coalesce(v_comanda.avans_suma, 0)::numeric, 2), 0), v_total);
  v_rest := round((v_total - v_primit)::numeric, 2);

  if v_suma > v_rest then
    raise exception 'Plata depășește restul de plată (rest %s lei).', trim(to_char(v_rest, 'FM999999990.00'))
      using errcode = 'P0001', detail = format('PLATA_PESTE_REST;rest=%s', v_rest);
  end if;

  insert into public.vanzari_butasi_plati (id, tenant_id, comanda_id, suma_lei, data)
  values (p_plata_id, v_tenant_id, v_comanda.id, v_suma, v_data);

  update public.vanzari_butasi
  set avans_suma = round((v_primit + v_suma)::numeric, 2),
      avans_data = v_data,
      updated_at = now()
  where id = v_comanda.id
    and tenant_id = v_tenant_id
  returning * into v_comanda;

  return v_comanda;
end;
$function$;

comment on function public.adauga_plata_butasi(uuid, numeric, date, uuid) is
  'Încasează (tot sau o parte) o comandă de material săditor: o plată nouă în vanzari_butasi_plati + avans_suma. Idempotent pe p_plata_id. Doar proprietarul.';

revoke execute on function public.adauga_plata_butasi(uuid, numeric, date, uuid) from public, anon;
grant execute on function public.adauga_plata_butasi(uuid, numeric, date, uuid) to authenticated, service_role;
