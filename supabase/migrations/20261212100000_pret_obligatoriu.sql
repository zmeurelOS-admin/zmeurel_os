-- Prompt 38-financiar §1: prețul comenzii de vânzare e obligatoriu, „Pierdere” ca fel de comandă,
-- pragurile „Sigur?”, corectura prețului unei vânzări livrate.
--
-- NEAPLICATĂ: o rulează Andrei. Aditivă pentru date: nu modifică niciun rând.
-- Aplicația merge și fără ea: fără coloanele de prag, pragurile sunt cele relative; fără RPC, „Pune prețul”
-- nu apare; fără constrângere, regula rămâne doar în formulare.
--
-- Promptul 40: verificată față de producția de după 20261211100000 (12.12.2026). Funcțiile care există deja
-- (`guard_comenzi_livrata_si_stoc`, `livreaza_si_copiaza_comanda`, `deliver_and_clone_comanda`) au corpul de azi din
-- bază, literă cu literă; fiecare linie adăugată poartă `-- 40:`, iar linia înlocuită rămâne ca `-- 40: înainte: …`.
-- Scoțând marcajele se obține exact definiția din producție (md5 verificat de
-- `src/lib/security/__tests__/migrari-financiare.test.ts`).

begin;

-- 1. Felul comenzii primește „pierdere” (se închide pe loc, ca „consum_propriu”, cu preț 0).
alter table public.comenzi drop constraint if exists comenzi_order_kind_check;
alter table public.comenzi
  add constraint comenzi_order_kind_check
  check (order_kind in ('manual', 'cadou', 'consum_propriu', 'pierdere'));

-- 2. O comandă de vânzare are preț > 0. Comenzile din magazin rămân în afara regulii (pot fi gratuite,
--    `promote_shop_order_to_comanda` acceptă total 0). Pe 12.12.2026 nu există niciun rând care o încalcă.
--    40: rămâne NOT VALID (se aplică oricum la orice rând nou sau modificat) și se validează singură doar la 0 abateri;
--    altfel migrarea trece, cu un avertisment care spune câte rânduri sunt. Starea se vede oricând cu:
--      select convalidated from pg_constraint where conname = 'comenzi_vanzare_cu_pret_check';
alter table public.comenzi drop constraint if exists comenzi_vanzare_cu_pret_check;
alter table public.comenzi
  add constraint comenzi_vanzare_cu_pret_check
  check (
    order_kind <> 'manual'
    or pret_per_kg > 0
    or coalesce(data_origin, '') in ('shop_order_bridge', 'magazin_public', 'magazin_asociatie')
  ) not valid;
do $$
declare
  v_abateri integer;
begin
  select count(*)
  into v_abateri
  from public.comenzi
  where order_kind = 'manual'
    and not (pret_per_kg > 0)
    and coalesce(data_origin, '') not in ('shop_order_bridge', 'magazin_public', 'magazin_asociatie');

  if v_abateri = 0 then
    alter table public.comenzi validate constraint comenzi_vanzare_cu_pret_check;
  else
    raise warning 'comenzi_vanzare_cu_pret_check rămâne nevalidată: % comenzi de vânzare fără preț. Pune-le prețul, apoi rulează: alter table public.comenzi validate constraint comenzi_vanzare_cu_pret_check;', v_abateri;
  end if;
end;
$$;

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
--    Corpul e cel din producție, cu o variabilă și o condiție în plus.
CREATE OR REPLACE FUNCTION public.guard_comenzi_livrata_si_stoc()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_permite_client boolean := coalesce(current_setting('zmeurel.permite_schimbare_client_livrata', true), '') = 'on';
  v_permite_pret boolean := coalesce(current_setting('zmeurel.permite_corectura_pret', true), '') = 'on'; -- 40: corectura prețului, doar în tranzacția care o cere
  v_summary record;
  v_available numeric;
  v_delta numeric;
begin
  if old.status = 'livrata' then
    if old.cantitate_kg is distinct from new.cantitate_kg
       -- 40: înainte: or old.pret_per_kg is distinct from new.pret_per_kg
       or (old.pret_per_kg is distinct from new.pret_per_kg and not v_permite_pret) -- 40: prețul se corectează doar cu flagul local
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
    select *
    into v_summary
    from public.get_sellable_cal1_stock_summary(new.tenant_id);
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
--    40: blochează întâi comanda, apoi vânzarea (ca livrarea și redeschiderea) și refuză un preț cu care totalul ar
--    ieși sub suma deja primită.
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
  v_comanda_id uuid;
  v_primit numeric;
begin
  if auth.uid() is null or v_tenant is null then
    raise exception 'Neautorizat' using errcode = '42501';
  end if;
  if not public.is_tenant_owner(v_tenant) then
    raise exception 'Doar proprietarul fermei poate corecta prețul.'
      using errcode = '42501', detail = 'PRET_DOAR_PROPRIETAR';
  end if;
  if v_pret <= 0 then
    raise exception 'Prețul trebuie să fie mai mare ca 0.' using errcode = '22023';
  end if;

  select comanda_id into v_comanda_id
  from public.vanzari
  where id = p_vanzare_id and tenant_id = v_tenant;
  if v_comanda_id is not null then
    perform 1 from public.comenzi where id = v_comanda_id and tenant_id = v_tenant for update;
  end if;

  select * into v_vanzare
  from public.vanzari
  where id = p_vanzare_id and tenant_id = v_tenant
  for update;
  if not found then
    raise exception 'Vânzarea nu există în ferma ta.' using errcode = 'P0002';
  end if;

  v_primit := round(coalesce(v_vanzare.suma_incasata_partial_lei, 0)::numeric, 2);
  if round((coalesce(v_vanzare.cantitate_kg, 0) * v_pret)::numeric, 2) < v_primit then
    raise exception 'Clientul a dat deja % lei: la prețul acesta, totalul ar fi mai mic.', trim(to_char(v_primit, 'FM999999990.00'))
      using errcode = 'P0001', detail = format('PRET_SUB_INCASAT;primit=%s', v_primit);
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

-- 6. „Livrează și copiază”. Corpurile sunt cele din producție pe 12.12.2026; semnăturile și drepturile rămân aceleași.
--    a) Comanda nouă păstrează felul celei livrate (până acum era mereu 'manual'). Fără asta, copia unei comenzi
--       „Cadou” / „Consum propriu” (preț 0) ar ieși „Vânzare” cu preț 0 și ar pica pe constrângerea de la punctul 2.
--    b) 40: avansul se notează prin `livreaza_comanda_cu_plata` (20261211100000), nu prin `adauga_plata_vanzare`, care
--       din 39 e doar a proprietarului: un operator cu „Scrie” pe Comenzi era refuzat și livrarea se anula. După
--       livrare încasează tot doar proprietarul. Reîncercarea cu aceeași cheie a plății întoarce rezultatul deja scris.
CREATE OR REPLACE FUNCTION public.livreaza_si_copiaza_comanda(p_comanda_id uuid, p_new_cantitate_kg numeric, p_new_data_livrare date, p_status_plata text, p_suma_primita_lei numeric DEFAULT NULL::numeric, p_plata_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_order public.comenzi;
  v_delivery_result jsonb;
  v_delivered_order jsonb;
  v_sale_id uuid;
  v_sale public.vanzari;
  v_new_order public.comenzi;
  v_suma numeric := round(coalesce(p_suma_primita_lei, 0)::numeric, 2);
begin
  if v_user_id is null then
    raise exception 'Neautorizat';
  end if;
  select public.current_tenant_id()
  into v_tenant_id;
  if v_tenant_id is null then
    raise exception 'Tenant invalid pentru utilizatorul curent.';
  end if;
  if not (public.is_tenant_owner(v_tenant_id) or public.operator_can_write('comenzi')) then
    raise exception 'forbidden_read_only';
  end if;
  if p_status_plata is null or p_status_plata not in ('platit', 'neplatit') then
    raise exception 'Status plată invalid.';
  end if;
  if v_suma < 0 then
    raise exception 'Suma primită nu poate fi negativă.';
  end if;
  if p_new_cantitate_kg is null or p_new_cantitate_kg <= 0 then
    raise exception 'Cantitatea comenzii noi trebuie să fie mai mare decât 0.';
  end if;
  if p_new_data_livrare is null then
    raise exception 'Data de livrare a comenzii noi este obligatorie.';
  end if;
  select *
  into v_order
  from public.comenzi
  where id = p_comanda_id
    and tenant_id = v_tenant_id
  for update;
  if not found then
    raise exception 'Comanda este invalidă pentru tenantul curent.';
  end if;
  if v_order.status = 'livrata' and v_order.linked_vanzare_id is not null and p_plata_id is not null then -- 40: reîncercarea după un răspuns pierdut
    select * into v_sale from public.vanzari where id = v_order.linked_vanzare_id and tenant_id = v_tenant_id; -- 40:
    if v_sale.id is not null and p_plata_id = any(coalesce(v_sale.plati_aplicate, '{}'::uuid[])) then -- 40: avansul cu această cheie e deja scris
      select * into v_new_order from public.comenzi -- 40: copia făcută atunci, cu aceeași cantitate și zi
      where tenant_id = v_tenant_id and parent_comanda_id = v_order.id -- 40:
        and cantitate_kg = round(p_new_cantitate_kg::numeric, 2) and data_livrare = p_new_data_livrare -- 40:
      order by created_at limit 1; -- 40:
      if v_new_order.id is not null then -- 40: același răspuns, fără altă livrare, plată sau copie
        return jsonb_build_object('delivered_order', to_jsonb(v_order), 'vanzare', to_jsonb(v_sale), 'new_order', to_jsonb(v_new_order)); -- 40:
      end if; -- 40:
    end if; -- 40:
  end if; -- 40:
  if v_order.status <> 'in_livrare' then
    raise exception 'Doar comenzile aflate în livrare pot fi livrate cu clonare pentru livrarea următoare.';
  end if;
  -- 40: înainte: v_delivery_result := public.set_comanda_delivered(p_comanda_id, null, p_status_plata);
  if p_status_plata = 'neplatit' and v_suma > 0 then -- 40: avansul „la ușă” trece prin funcția din 39 (proprietar sau operator cu „Scrie”)
    v_delivery_result := public.livreaza_comanda_cu_plata(p_comanda_id, null, v_suma, coalesce(p_plata_id, gen_random_uuid())); -- 40:
  else -- 40:
    v_delivery_result := public.set_comanda_delivered(p_comanda_id, null, p_status_plata); -- 40:
  end if; -- 40:
  v_delivered_order := v_delivery_result -> 'delivered_order';
  v_sale_id := nullif(v_delivery_result -> 'vanzare' ->> 'id', '')::uuid;
  -- 40: înainte: if p_status_plata = 'neplatit' and v_suma > 0 and v_sale_id is not null then
    -- 40: înainte: v_sale := public.adauga_plata_vanzare(v_sale_id, v_suma, public.bucharest_today(), coalesce(p_plata_id, gen_random_uuid()));
  -- 40: înainte: else
    select * into v_sale from public.vanzari where id = v_sale_id and tenant_id = v_tenant_id;
  -- 40: înainte: end if;
  insert into public.comenzi (
    tenant_id,
    client_id,
    client_nume_manual,
    telefon,
    locatie_livrare,
    data_comanda,
    data_livrare,
    cantitate_kg,
    pret_per_kg,
    total,
    order_kind,
    status,
    parent_comanda_id,
    produs_id
  )
  values (
    v_tenant_id,
    nullif(v_delivered_order ->> 'client_id', '')::uuid,
    v_delivered_order ->> 'client_nume_manual',
    v_delivered_order ->> 'telefon',
    v_delivered_order ->> 'locatie_livrare',
    public.bucharest_today(),
    p_new_data_livrare,
    round(p_new_cantitate_kg::numeric, 2),
    round(coalesce((v_delivered_order ->> 'pret_per_kg')::numeric, 0), 2),
    round((p_new_cantitate_kg * coalesce((v_delivered_order ->> 'pret_per_kg')::numeric, 0))::numeric, 2),
    -- 40: înainte: 'manual',
    coalesce(nullif(v_delivered_order ->> 'order_kind', ''), 'manual'), -- 40: copia păstrează felul comenzii (Cadou, Consum propriu)
    'programata',
    p_comanda_id,
    nullif(v_delivered_order ->> 'produs_id', '')::uuid
  )
  returning *
  into v_new_order;
  return jsonb_build_object(
    'delivered_order', v_delivered_order,
    'vanzare', to_jsonb(v_sale),
    'new_order', to_jsonb(v_new_order)
  );
end;
$function$;
revoke execute on function public.livreaza_si_copiaza_comanda(uuid, numeric, date, text, numeric, uuid) from public, anon;
grant execute on function public.livreaza_si_copiaza_comanda(uuid, numeric, date, text, numeric, uuid) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.deliver_and_clone_comanda(p_comanda_id uuid, p_new_cantitate_kg numeric, p_new_data_livrare date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_order public.comenzi;
  v_delivery_result jsonb;
  v_delivered_order jsonb;
  v_new_order public.comenzi;
begin
  if v_user_id is null then
    raise exception 'Neautorizat';
  end if;

  select public.current_tenant_id()
  into v_tenant_id;

  if v_tenant_id is null then
    raise exception 'Tenant invalid pentru utilizatorul curent.';
  end if;

  if not (public.is_tenant_owner(v_tenant_id) or public.operator_can_write('comenzi')) then
    raise exception 'forbidden_read_only';
  end if;

  if p_new_cantitate_kg is null or p_new_cantitate_kg <= 0 then
    raise exception 'Cantitatea comenzii noi trebuie să fie mai mare decât 0.';
  end if;

  if p_new_data_livrare is null then
    raise exception 'Data de livrare a comenzii noi este obligatorie.';
  end if;

  select *
  into v_order
  from public.comenzi
  where id = p_comanda_id
    and tenant_id = v_tenant_id
  for update;

  if not found then
    raise exception 'Comanda este invalidă pentru tenantul curent.';
  end if;

  if v_order.status <> 'in_livrare' then
    raise exception 'Doar comenzile aflate în livrare pot fi livrate cu clonare pentru livrarea următoare.';
  end if;

  v_delivery_result := public.set_comanda_delivered(p_comanda_id, null, 'platit');
  v_delivered_order := v_delivery_result -> 'delivered_order';

  insert into public.comenzi (
    tenant_id,
    client_id,
    client_nume_manual,
    telefon,
    locatie_livrare,
    data_comanda,
    data_livrare,
    cantitate_kg,
    pret_per_kg,
    total,
    order_kind,
    status,
    parent_comanda_id,
    produs_id
  )
  values (
    v_tenant_id,
    nullif(v_delivered_order ->> 'client_id', '')::uuid,
    v_delivered_order ->> 'client_nume_manual',
    v_delivered_order ->> 'telefon',
    v_delivered_order ->> 'locatie_livrare',
    public.bucharest_today(),
    p_new_data_livrare,
    round(p_new_cantitate_kg::numeric, 2),
    round(coalesce((v_delivered_order ->> 'pret_per_kg')::numeric, 0), 2),
    round((p_new_cantitate_kg * coalesce((v_delivered_order ->> 'pret_per_kg')::numeric, 0))::numeric, 2),
    -- 40: înainte: 'manual',
    coalesce(nullif(v_delivered_order ->> 'order_kind', ''), 'manual'), -- 40: copia păstrează felul comenzii (Cadou, Consum propriu)
    'programata',
    p_comanda_id,
    nullif(v_delivered_order ->> 'produs_id', '')::uuid
  )
  returning *
  into v_new_order;

  return jsonb_build_object(
    'delivered_order', v_delivered_order,
    'vanzare', v_delivery_result -> 'vanzare',
    'new_order', to_jsonb(v_new_order)
  );
end;
$function$;
revoke execute on function public.deliver_and_clone_comanda(uuid, numeric, date) from public, anon;
grant execute on function public.deliver_and_clone_comanda(uuid, numeric, date) to authenticated, service_role;

commit;
