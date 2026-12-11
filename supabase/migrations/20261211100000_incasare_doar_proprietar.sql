-- Promptul 39, §3: banii (încasarea după livrare) doar proprietarul fermei.
--
-- NEAPLICATĂ la scriere. O aplică Andrei, o singură dată, în editorul SQL Supabase.
--
-- Regula (decizia lui Andrei, varianta A „la ușă”):
--   - la livrare, cine livrează (proprietarul sau operatorul cu „Scrie” pe Comenzi) notează în continuare ce a primit
--     de la client: Cash / Transfer = încasat, Nu a plătit, sau avansul. `set_comanda_delivered`,
--     `deliver_and_clone_comanda`, `livreaza_si_copiaza_comanda`, `set_shop_order_delivered` rămân neatinse;
--   - după livrare, banii îi atinge doar proprietarul: `mark_comanda_incasata`, `adauga_plata_vanzare` și
--     redeschiderea unei comenzi care are bani notați (`reopen_comanda_atomic` șterge vânzarea, cu plata ei);
--   - avansul de la ușă trece prin funcția nouă `livreaza_comanda_cu_plata` (livrarea și avansul într-o tranzacție),
--     fiindcă `adauga_plata_vanzare` devine doar a proprietarului;
--   - `deliver_order_atomic` (nefolosită de aplicație și de magazin; o cheamă doar alte funcții SECURITY DEFINER,
--     care rulează ca `postgres`) nu mai poate fi chemată direct de `authenticated`.
--
-- Corpurile funcțiilor schimbate sunt textul din producție (`pg_get_functiondef`, citit pe 11.12.2026), identic, în
-- afara liniilor marcate „-- 39:”. `create or replace` păstrează proprietarul, `SECURITY DEFINER`, `search_path` și
-- drepturile `EXECUTE` existente.
--
-- Ce rămâne neschimbat: politicile RLS (pe `vanzari` sunt deja doar proprietar: select / insert / update / delete),
-- Material săditor (`adauga_plata_butasi` e deja doar proprietar), livratorul cu token (nu atinge bani).
--
-- Anulare: se rulează din nou corpurile de dinainte (fără liniile „-- 39:”, cu verificarea de drepturi veche),
-- `drop function public.livreaza_comanda_cu_plata(uuid, numeric, numeric, uuid);` și
-- `grant execute on function public.deliver_order_atomic(uuid, numeric, text, date) to authenticated;`.

begin;

-- 1) „Încasează” tot restul (Comenzi): doar proprietarul.
CREATE OR REPLACE FUNCTION public.mark_comanda_incasata(p_comanda_id uuid)
 RETURNS vanzari
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_order public.comenzi;
  v_sale public.vanzari;
begin
  if v_user_id is null then
    raise exception 'Neautorizat';
  end if;

  select public.current_tenant_id()
  into v_tenant_id;

  if v_tenant_id is null then
    raise exception 'Tenant invalid pentru utilizatorul curent.';
  end if;

  if not public.is_tenant_owner(v_tenant_id) then -- 39: înainte și operatorul cu „Scrie” pe Comenzi
    raise exception 'Doar proprietarul fermei încasează.' -- 39:
      using errcode = '42501', detail = 'INCASARE_DOAR_PROPRIETAR'; -- 39:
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

  if v_order.status <> 'livrata' or v_order.linked_vanzare_id is null then
    raise exception 'Comanda nu este livrată.';
  end if;

  select *
  into v_sale
  from public.vanzari
  where id = v_order.linked_vanzare_id
    and tenant_id = v_tenant_id
  for update;

  if not found then
    raise exception 'Vânzarea legată nu a fost găsită.';
  end if;

  if v_sale.status_plata = 'platit' then
    return v_sale;
  end if;

  update public.vanzari
  set status_plata = 'platit',
      data_incasare = coalesce(data_incasare, public.bucharest_today()),
      updated_at = now()
  where id = v_order.linked_vanzare_id
    and tenant_id = v_tenant_id
  returning *
  into v_sale;

  return v_sale;
end;
$function$;

-- 2) O plată (parte sau rest) pe o vânzare: doar proprietarul.
CREATE OR REPLACE FUNCTION public.adauga_plata_vanzare(p_vanzare_id uuid, p_suma_lei numeric, p_data date, p_plata_id uuid)
 RETURNS vanzari
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_sale public.vanzari;
  v_suma numeric;
  v_total numeric;
  v_primit numeric;
  v_rest numeric;
  v_nou numeric;
  v_data date;
begin
  if v_user_id is null then
    raise exception 'Neautorizat';
  end if;
  select public.current_tenant_id()
  into v_tenant_id;
  if v_tenant_id is null then
    raise exception 'Tenant invalid pentru utilizatorul curent.';
  end if;
  if not public.is_tenant_owner(v_tenant_id) then -- 39: înainte și operatorul cu „Scrie” pe Comenzi sau Livrări; avansul de la ușă: livreaza_comanda_cu_plata
    raise exception 'Doar proprietarul fermei încasează.' -- 39:
      using errcode = '42501', detail = 'INCASARE_DOAR_PROPRIETAR'; -- 39:
  end if;
  if p_plata_id is null then
    raise exception 'Plata nu are cheie. Reîncarcă pagina și încearcă din nou.';
  end if;
  select *
  into v_sale
  from public.vanzari
  where id = p_vanzare_id
    and tenant_id = v_tenant_id
  for update;
  if not found then
    raise exception 'Vânzarea nu a fost găsită.';
  end if;
  if p_plata_id = any(coalesce(v_sale.plati_aplicate, '{}'::uuid[])) then
    return v_sale;
  end if;
  if lower(btrim(coalesce(v_sale.status_plata, ''))) in ('platit', 'platita', 'incasat', 'incasata', 'achitat', 'achitata') then
    raise exception 'Vânzarea e deja încasată.'
      using errcode = 'P0001', detail = 'VANZARE_DEJA_INCASATA';
  end if;
  v_suma := round(coalesce(p_suma_lei, 0)::numeric, 2);
  if v_suma <= 0 then
    raise exception 'Suma primită trebuie să fie mai mare decât 0.';
  end if;
  v_data := coalesce(p_data, public.bucharest_today());
  v_total := round((coalesce(v_sale.cantitate_kg, 0) * coalesce(v_sale.pret_lei_kg, 0))::numeric, 2);
  v_primit := least(greatest(round(coalesce(v_sale.suma_incasata_partial_lei, 0)::numeric, 2), 0), v_total);
  v_rest := round((v_total - v_primit)::numeric, 2);
  if v_suma > v_rest then
    raise exception 'Plata depășește restul de plată (rest %s lei).', trim(to_char(v_rest, 'FM999999990.00'))
      using errcode = 'P0001', detail = format('PLATA_PESTE_REST;rest=%s', v_rest);
  end if;
  v_nou := round((v_primit + v_suma)::numeric, 2);
  if v_nou >= v_total then
    update public.vanzari
    set suma_incasata_partial_lei = v_nou,
        data_incasare_partiala = v_data,
        status_plata = 'platit',
        data_incasare = v_data,
        plati_aplicate = array_append(coalesce(plati_aplicate, '{}'::uuid[]), p_plata_id),
        updated_at = now(),
        updated_by = v_user_id
    where id = v_sale.id
      and tenant_id = v_tenant_id
    returning *
    into v_sale;
  else
    update public.vanzari
    set suma_incasata_partial_lei = v_nou,
        data_incasare_partiala = v_data,
        plati_aplicate = array_append(coalesce(plati_aplicate, '{}'::uuid[]), p_plata_id),
        updated_at = now(),
        updated_by = v_user_id
    where id = v_sale.id
      and tenant_id = v_tenant_id
    returning *
    into v_sale;
  end if;
  return v_sale;
end;
$function$;

-- 3) „Redeschide”: o comandă care are bani notați (încasată sau cu o parte primită) o redeschide doar proprietarul,
--    fiindcă redeschiderea șterge vânzarea, cu plata ei.
CREATE OR REPLACE FUNCTION public.reopen_comanda_atomic(p_comanda_id uuid, p_tenant_id uuid DEFAULT NULL::uuid)
 RETURNS comenzi
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_current_tenant_id uuid;
  v_tenant_id uuid;
  v_order public.comenzi;
  v_reopened public.comenzi;
  v_reopen_status public.comanda_status;
  v_blocking_children integer := 0;
begin
  if v_user_id is null then raise exception 'Neautorizat'; end if;
  select public.current_tenant_id() into v_current_tenant_id;
  if v_current_tenant_id is null then raise exception 'Tenant invalid pentru utilizatorul curent.'; end if;
  if p_tenant_id is not null and p_tenant_id <> v_current_tenant_id then raise exception 'Tenant invalid pentru utilizatorul curent.'; end if;
  v_tenant_id := v_current_tenant_id;
  if not (public.is_tenant_owner(v_tenant_id) or public.operator_can_write('comenzi')) then raise exception 'forbidden_read_only'; end if;
  perform pg_advisory_xact_lock(hashtext('stock-mutation'), hashtext(v_tenant_id::text));
  select * into v_order from public.comenzi where id = p_comanda_id and tenant_id = v_tenant_id for update;
  if not found then raise exception 'Comanda este invalida pentru tenantul curent.'; end if;
  if v_order.status <> 'livrata' then raise exception 'Doar comenzile livrate pot fi redeschise.'; end if;
  if v_order.linked_vanzare_id is not null and not public.is_tenant_owner(v_tenant_id) and exists ( -- 39: bani notați = doar proprietarul
    select 1 from public.vanzari v where v.id = v_order.linked_vanzare_id and v.tenant_id = v_tenant_id -- 39:
      and (lower(btrim(coalesce(v.status_plata, ''))) in ('platit', 'platita', 'incasat', 'incasata', 'achitat', 'achitata') -- 39:
        or coalesce(v.suma_incasata_partial_lei, 0) > 0) -- 39:
  ) then -- 39:
    raise exception 'Comanda are bani încasați. Doar proprietarul fermei o poate redeschide.' -- 39:
      using errcode = '42501', detail = 'REDESCHIDERE_DOAR_PROPRIETAR'; -- 39:
  end if; -- 39:
  select count(*) into v_blocking_children from public.comenzi child_order
  where child_order.tenant_id = v_tenant_id and child_order.parent_comanda_id = v_order.id and (child_order.linked_vanzare_id is not null or child_order.status = 'livrata');
  if v_blocking_children > 0 then raise exception 'Comanda are livrari ulterioare si nu poate fi redeschisa.'; end if;
  if v_order.linked_vanzare_id is not null then perform public.delete_vanzare_with_stock(v_order.linked_vanzare_id); end if;
  delete from public.comenzi child_order where child_order.tenant_id = v_tenant_id and child_order.parent_comanda_id = v_order.id and child_order.linked_vanzare_id is null;
  v_reopen_status := case when v_order.data_livrare is not null and v_order.data_livrare > current_date then 'programata'::public.comanda_status else 'confirmata'::public.comanda_status end;
  update public.comenzi set status = v_reopen_status, linked_vanzare_id = null, updated_at = now(), observatii = concat_ws(' | ', nullif(btrim(coalesce(v_order.observatii,'')),''), 'Comanda redeschisa')
  where id = v_order.id and tenant_id = v_tenant_id returning * into v_reopened;
  return v_reopened;
end; $function$;

-- 4) Nou: livrarea cu avansul primit la ușă, într-o singură tranzacție (Livrări → „A dat X lei” din Y).
--    Drepturile sunt ale livrării (ca `set_comanda_delivered`, chemată înăuntru): proprietarul sau operatorul cu
--    „Scrie” pe Comenzi. Idempotentă pe cheia plății: aceeași cheie = un singur avans; reîncercarea întoarce rândurile
--    scrise. Pe o comandă deja livrată refuză (avansul de după livrare e o încasare: doar proprietarul, prin
--    `adauga_plata_vanzare`).
create or replace function public.livreaza_comanda_cu_plata(
  p_comanda_id uuid,
  p_delivered_qty numeric,
  p_suma_primita_lei numeric,
  p_plata_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_order public.comenzi;
  v_sale public.vanzari;
  v_remaining_order public.comenzi;
  v_result jsonb;
  v_sale_id uuid;
  v_suma numeric;
  v_total numeric;
  v_azi date := public.bucharest_today();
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

  if p_plata_id is null then
    raise exception 'Plata nu are cheie. Reîncarcă pagina și încearcă din nou.';
  end if;

  v_suma := round(coalesce(p_suma_primita_lei, 0)::numeric, 2);
  if v_suma <= 0 then
    raise exception 'Suma primită trebuie să fie mai mare decât 0.';
  end if;

  -- Aceeași ordine a blocărilor ca `set_comanda_delivered`: întâi cea de stoc, apoi rândul comenzii.
  perform pg_advisory_xact_lock(hashtext('stock-mutation'), hashtext(v_tenant_id::text));

  select *
  into v_order
  from public.comenzi
  where id = p_comanda_id
    and tenant_id = v_tenant_id
  for update;

  if not found then
    raise exception 'Comanda este invalidă pentru tenantul curent.';
  end if;

  if v_order.status = 'livrata' then
    if v_order.linked_vanzare_id is not null then
      select *
      into v_sale
      from public.vanzari
      where id = v_order.linked_vanzare_id
        and tenant_id = v_tenant_id;
    end if;

    -- Reîncercarea după un răspuns pierdut: livrarea și avansul cu această cheie sunt deja scrise.
    if v_sale.id is not null and p_plata_id = any(coalesce(v_sale.plati_aplicate, '{}'::uuid[])) then
      select *
      into v_remaining_order
      from public.comenzi
      where tenant_id = v_tenant_id
        and parent_comanda_id = v_order.id
        and linked_vanzare_id is null
      order by created_at desc
      limit 1;

      return jsonb_build_object(
        'already_delivered', true,
        'delivered_order', to_jsonb(v_order),
        'vanzare', to_jsonb(v_sale),
        'remaining_order', to_jsonb(v_remaining_order),
        'deducted_stock_kg', 0
      );
    end if;

    raise exception 'Comanda e deja livrată. Suma primită după livrare o notează proprietarul.'
      using errcode = 'P0001', detail = 'COMANDA_DEJA_LIVRATA';
  end if;

  v_result := public.set_comanda_delivered(p_comanda_id, p_delivered_qty, 'neplatit');
  v_sale_id := nullif(v_result -> 'vanzare' ->> 'id', '')::uuid;

  if v_sale_id is null then
    raise exception 'Livrarea nu a creat vânzarea.';
  end if;

  select *
  into v_sale
  from public.vanzari
  where id = v_sale_id
    and tenant_id = v_tenant_id
  for update;

  v_total := round((coalesce(v_sale.cantitate_kg, 0) * coalesce(v_sale.pret_lei_kg, 0))::numeric, 2);

  if v_suma > v_total then
    raise exception 'Plata depășește totalul livrării (%s lei).', trim(to_char(v_total, 'FM999999990.00'))
      using errcode = 'P0001', detail = format('PLATA_PESTE_REST;rest=%s', v_total);
  end if;

  update public.vanzari
  set suma_incasata_partial_lei = v_suma,
      data_incasare_partiala = v_azi,
      status_plata = case when v_suma >= v_total then 'platit' else status_plata end,
      data_incasare = case when v_suma >= v_total then v_azi else data_incasare end,
      plati_aplicate = array_append(coalesce(plati_aplicate, '{}'::uuid[]), p_plata_id),
      updated_at = now(),
      updated_by = v_user_id
  where id = v_sale.id
    and tenant_id = v_tenant_id
  returning *
  into v_sale;

  return v_result || jsonb_build_object('vanzare', to_jsonb(v_sale));
end;
$function$;

revoke execute on function public.livreaza_comanda_cu_plata(uuid, numeric, numeric, uuid) from public, anon;
grant execute on function public.livreaza_comanda_cu_plata(uuid, numeric, numeric, uuid) to authenticated, service_role;

-- 5) `deliver_order_atomic`: nefolosită de aplicație și de magazin (verificat în cod, 11.12.2026); o cheamă doar
--    `deliver_shop_order_atomic` / `deliver_shop_order_atomic_partial` (SECURITY DEFINER, rulează ca `postgres`, deci
--    nu au nevoie de dreptul lui `authenticated`). Nu mai poate fi chemată direct.
revoke execute on function public.deliver_order_atomic(uuid, numeric, text, date) from public, anon, authenticated;
grant execute on function public.deliver_order_atomic(uuid, numeric, text, date) to service_role;

commit;
