-- Prompt 38-financiar §1: prețul comenzii de vânzare e obligatoriu, „Pierdere” ca fel de comandă,
-- pragurile „Sigur?”, corectura prețului unei vânzări livrate.
--
-- NEAPLICATĂ: o rulează Andrei. Aditivă pentru date: nu modifică niciun rând.
-- Aplicația merge și fără ea: fără coloanele de prag, pragurile sunt cele relative; fără RPC, „Pune prețul”
-- nu apare; fără constrângere, regula rămâne doar în formulare.

-- 1. Felul comenzii primește „pierdere” (se închide pe loc, ca „consum_propriu”, cu preț 0).
alter table public.comenzi drop constraint if exists comenzi_order_kind_check;
alter table public.comenzi
  add constraint comenzi_order_kind_check
  check (order_kind in ('manual', 'cadou', 'consum_propriu', 'pierdere'));

-- 2. O comandă de vânzare are preț > 0. Comenzile din magazin rămân în afara regulii (pot fi gratuite,
--    `promote_shop_order_to_comanda` acceptă total 0). Pe 2.12.2026 nu există niciun rând care o încalcă;
--    dacă între timp apare unul, VALIDATE pică și migrarea se oprește cu mesaj clar.
alter table public.comenzi drop constraint if exists comenzi_vanzare_cu_pret_check;
alter table public.comenzi
  add constraint comenzi_vanzare_cu_pret_check
  check (
    order_kind <> 'manual'
    or pret_per_kg > 0
    or coalesce(data_origin, '') in ('shop_order_bridge', 'magazin_public', 'magazin_asociatie')
  ) not valid;
alter table public.comenzi validate constraint comenzi_vanzare_cu_pret_check;

-- 3. Pragurile „Sigur?”. NULL = pragul relativ la prețul standard (sub 50%, peste 200%).
alter table public.tenant_settings
  add column if not exists pret_prag_minim_lei_kg numeric(10, 2),
  add column if not exists pret_prag_maxim_lei_kg numeric(10, 2);
alter table public.tenant_settings drop constraint if exists tenant_settings_pret_praguri_check;
alter table public.tenant_settings
  add constraint tenant_settings_pret_praguri_check
  check (
    (pret_prag_minim_lei_kg is null or pret_prag_minim_lei_kg > 0)
    and (pret_prag_maxim_lei_kg is null or pret_prag_maxim_lei_kg > 0)
    and (pret_prag_minim_lei_kg is null or pret_prag_maxim_lei_kg is null
         or pret_prag_minim_lei_kg < pret_prag_maxim_lei_kg)
  );

-- 4. Garda comenzilor livrate: prețul se poate corecta doar cu setarea locală de tranzacție
--    `zmeurel.permite_corectura_pret = on`, pusă de `corecteaza_pret_vanzare` (mai jos).
--    Corpul e cel din 20261121110000, cu o variabilă și o condiție în plus.
create or replace function public.guard_comenzi_livrata_si_stoc()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
declare
  v_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_permite_client boolean := coalesce(current_setting('zmeurel.permite_schimbare_client_livrata', true), '') = 'on';
  v_permite_pret boolean := coalesce(current_setting('zmeurel.permite_corectura_pret', true), '') = 'on';
  v_summary record;
  v_available numeric;
  v_delta numeric;
begin
  if old.status = 'livrata' then
    if old.cantitate_kg is distinct from new.cantitate_kg
       or (old.pret_per_kg is distinct from new.pret_per_kg and not v_permite_pret)
       or (old.produs_id is distinct from new.produs_id and new.produs_id is not null)
       or (
         old.client_id is distinct from new.client_id
         and old.client_id is not null
         and new.client_id is not null
         and not v_permite_client
       )
       or (old.client_nume_manual is distinct from new.client_nume_manual and not v_permite_client)
    then
      raise exception 'Comanda e livrată: cantitatea, prețul, clientul și produsul nu se mai pot schimba. Dacă trebuie corectată, redeschide comanda întâi.'
        using
          errcode = 'P0001',
          detail = 'COMANDA_LIVRATA_BLOCATA',
          hint = 'Redeschide comanda din foaia ei, apoi editeaz-o.';
    end if;
    return new;
  end if;

  if old.status = 'in_livrare'
     and new.status = 'in_livrare'
     and round(coalesce(new.cantitate_kg, 0)::numeric, 2) > round(coalesce(old.cantitate_kg, 0)::numeric, 2)
     and coalesce(old.data_origin, '') <> 'magazin_asociatie'
  then
    if auth.uid() is null and v_role <> 'service_role' then
      return new;
    end if;
    if v_role <> 'service_role' and public.current_tenant_id() is distinct from new.tenant_id then
      return new;
    end if;
    perform pg_advisory_xact_lock(hashtext('stock-mutation'), hashtext(new.tenant_id::text));
    select * into v_summary from public.get_sellable_cal1_stock_summary(new.tenant_id);
    v_available := round(coalesce(v_summary.disponibil_cal1_kg, 0)::numeric, 2);
    v_delta := round((coalesce(new.cantitate_kg, 0) - coalesce(old.cantitate_kg, 0))::numeric, 2);
    if v_delta > v_available then
      raise exception 'STOC_INSUFICIENT'
        using
          errcode = 'P0001',
          detail = format('necesar=%s;disponibil=%s', v_delta, v_available),
          hint = 'Nu ajunge stocul pentru kilogramele în plus. Scoate comanda din livrare sau notează recoltarea.';
    end if;
  end if;
  return new;
end;
$function$;
revoke execute on function public.guard_comenzi_livrata_si_stoc() from public, anon, authenticated;

-- 5. „Pune prețul”: vânzarea și comanda ei trec la prețul dat, comanda devine „Vânzare”.
--    Doar proprietarul fermei. Cantitatea, clientul, stocul și plata nu se ating.
create or replace function public.corecteaza_pret_vanzare(p_vanzare_id uuid, p_pret numeric)
returns public.vanzari
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_tenant uuid := public.current_tenant_id();
  v_pret numeric := round(coalesce(p_pret, 0)::numeric, 2);
  v_vanzare public.vanzari;
begin
  if auth.uid() is null or v_tenant is null then
    raise exception 'Neautorizat' using errcode = '42501';
  end if;
  if not public.is_tenant_owner(v_tenant) then
    raise exception 'Doar proprietarul fermei poate corecta prețul.' using errcode = '42501';
  end if;
  if v_pret <= 0 then
    raise exception 'Prețul trebuie să fie mai mare ca 0.' using errcode = '22023';
  end if;

  select * into v_vanzare
  from public.vanzari
  where id = p_vanzare_id and tenant_id = v_tenant
  for update;
  if not found then
    raise exception 'Vânzarea nu există în ferma ta.' using errcode = 'P0002';
  end if;

  update public.vanzari
  set pret_lei_kg = v_pret, updated_at = now()
  where id = v_vanzare.id
  returning * into v_vanzare;

  if v_vanzare.comanda_id is not null then
    perform set_config('zmeurel.permite_corectura_pret', 'on', true);
    update public.comenzi
    set pret_per_kg = v_pret, order_kind = 'manual', updated_at = now()
    where id = v_vanzare.comanda_id and tenant_id = v_tenant;
    perform set_config('zmeurel.permite_corectura_pret', 'off', true);
  end if;

  return v_vanzare;
end;
$function$;
revoke execute on function public.corecteaza_pret_vanzare(uuid, numeric) from public, anon;
grant execute on function public.corecteaza_pret_vanzare(uuid, numeric) to authenticated, service_role;
