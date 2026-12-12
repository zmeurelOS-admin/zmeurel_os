-- Promptul 41, §1: „Pune prețul” întreabă „Ai primit banii?”, iar prețul și plata se scriu într-o singură tranzacție.
--
-- NEAPLICATĂ: o rulează Andrei. Aplicația merge și fără ea: la PGRST202 / 42883 cheamă varianta veche, apoi trece
-- separat vânzarea la neîncasate (Nu) sau la încasate (Da).
--
-- Corpul e cel din producție la 12.12.2026 (md5(prosrc) = 4a42fb1f9571782a88bcfaff1fc6b259); liniile noi sunt marcate
-- cu `-- 41:` (testul: `src/lib/security/__tests__/migrare-pune-pretul.test.ts`).
--
-- Varianta veche, (uuid, numeric), se scoate în aceeași tranzacție. Nimeni nu o pierde: aplicația de azi trimite
-- doar `p_vanzare_id` și `p_pret`, iar apelul acela ajunge la funcția nouă, cu `p_primit` = null (plata neschimbată).
-- Lăsate amândouă, apelul cu doi parametri ar fi ambiguu (42725 / PGRST203) și „Pune prețul” ar pica în producție.
-- Nicio altă funcție din bază nu o cheamă.

begin;

drop function if exists public.corecteaza_pret_vanzare(uuid, numeric);

create or replace function public.corecteaza_pret_vanzare(p_vanzare_id uuid, p_pret numeric, p_primit boolean default null)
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
      , status_plata = case when p_primit then 'platit' when not p_primit then 'neplatit' else status_plata end -- 41: „Ai primit banii?”; null = plata rămâne cum e
      , data_incasare = case -- 41:
          when p_primit then coalesce(data_incasare, case when lower(btrim(coalesce(status_plata, ''))) in ('platit', 'incasat') then data else public.bucharest_today() end) -- 41: Da: ziua notată rămâne; altfel azi (cea deja încasată fără zi: ziua vânzării, unde e numărată și acum)
          when not p_primit then null -- 41: Nu: trece la „Neîncasate”
          else data_incasare -- 41:
        end -- 41: suma_incasata_partial_lei, data_incasare_partiala și plati_aplicate (avansul) nu se ating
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

revoke execute on function public.corecteaza_pret_vanzare(uuid, numeric, boolean) from public, anon;
grant execute on function public.corecteaza_pret_vanzare(uuid, numeric, boolean) to authenticated, service_role;

notify pgrst, 'reload schema';

commit;
