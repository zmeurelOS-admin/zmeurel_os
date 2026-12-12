-- Prompt 38-financiar §2: cheltuiala „Manoperă cules” se ține la zi în bază, printr-un trigger pe recoltări.
--
-- NEAPLICATĂ: o rulează Andrei. Aditivă: o coloană, două indexuri, funcții și triggere. Nu atinge datele existente;
-- rândurile vechi `[AUTO_MANOPERA]` sunt preluate abia când ziua lor primește o recoltare nouă / modificată / ștearsă.
--
-- Regula, pe (fermă, zi):
--   suma valoare_munca_lei > 0  -> exact un rând: categorie 'Manoperă cules', descriere '[AUTO_MANOPERA] …',
--                                  suma_lei = suma, is_auto_generated = true, auto_cheie = 'manopera:AAAA-LL-ZZ';
--   suma 0 / nicio recoltare    -> niciun rând automat în ziua aceea.
-- Categoria și marcajul sunt cele din `src/lib/supabase/queries/manopera-auto.ts` și din politicile RLS
-- (20261122091000, 20261122100000), deci operatorul cu „Scrie” pe Recoltări le vede ca până acum.
--
-- Anulare:
--   drop trigger if exists recoltari_manopera_insert on public.recoltari;
--   drop trigger if exists recoltari_manopera_update on public.recoltari;
--   drop trigger if exists recoltari_manopera_delete on public.recoltari;
--   (coloana, indexul și funcțiile pot rămâne; aplicația revine singură la sincronizarea din browser
--    doar dacă se șterge și coloana auto_cheie.)
--
-- Promptul 40: pe 12.12.2026 nicio funcție, coloană sau index de aici nu există în producție (totul e nou). Schimbat:
-- triggerul nu mai scrie pentru o fermă care tocmai se șterge, iar `aplica_tarif_recoltari_fara_tarif` e doar a
-- proprietarului.

begin;

alter table public.cheltuieli_diverse add column if not exists auto_cheie text;

create unique index if not exists cheltuieli_diverse_auto_cheie_uq
  on public.cheltuieli_diverse (tenant_id, auto_cheie)
  where auto_cheie is not null;

-- Cel mult un rând automat de manoperă pe (fermă, zi), oricine l-ar scrie: triggerul de mai jos sau codul vechi din
-- browser (`upsertManoperaCheltuiala`, încă în `main` până la merge), care caută rândul zilei și îl actualizează, dar
-- îl inserează dacă nu-l găsește (de ex. două salvări în același timp). Cu indexul, a doua inserare pică (23505);
-- codul vechi o arată doar ca avertisment, iar rândul triggerului rămâne. Predicatul e același cu al politicilor RLS
-- și al codului din browser. Pe 12.12.2026 nu există nicio zi cu două rânduri pe nicio fermă; dacă între timp apare
-- una, migrarea se oprește aici cu mesajul de mai jos, fără să schimbe nimic.
do $$
begin
  if exists (
    select 1 from public.cheltuieli_diverse
    where categorie = 'Manoperă cules' and descriere like '[AUTO_MANOPERA]%'
    group by tenant_id, data
    having count(*) > 1
  ) then
    raise exception 'Există zile cu două rânduri [AUTO_MANOPERA] pe aceeași fermă. Lasă unul pe zi (Cheltuieli), apoi rulează din nou migrarea.';
  end if;
end;
$$;

create unique index if not exists cheltuieli_diverse_manopera_zi_uq
  on public.cheltuieli_diverse (tenant_id, data)
  where categorie = 'Manoperă cules' and descriere like '[AUTO_MANOPERA]%';

create or replace function public.manopera_sincronizeaza_zi(p_tenant_id uuid, p_data date)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_cheie text;
  v_suma numeric;
  v_kg numeric;
  v_culegatori integer;
  v_pastrat uuid;
  v_descriere text;
begin
  if p_tenant_id is null or p_data is null then
    return;
  end if;

  -- 40: la ștergerea unei ferme, recoltările pleacă în cascadă după rândul din `tenants`: nu mai e cui să-i scriem.
  if not exists (select 1 from public.tenants t where t.id = p_tenant_id) then
    return;
  end if;

  v_cheie := 'manopera:' || to_char(p_data, 'YYYY-MM-DD');
  perform pg_advisory_xact_lock(hashtext('manopera-zi'), hashtext(p_tenant_id::text || ':' || p_data::text));

  select
    coalesce(round(sum(coalesce(r.valoare_munca_lei, 0))::numeric, 2), 0),
    coalesce(round(sum(coalesce(r.kg_cal1, 0) + coalesce(r.kg_cal2, 0))::numeric, 2), 0),
    count(distinct r.culegator_id)
  into v_suma, v_kg, v_culegatori
  from public.recoltari r
  where r.tenant_id = p_tenant_id and r.data = p_data;

  -- Rândul automat al zilei: cel cu cheia, altfel cel mai vechi rând vechi cu marcaj.
  select c.id into v_pastrat
  from public.cheltuieli_diverse c
  where c.tenant_id = p_tenant_id
    and c.data = p_data
    and (
      c.auto_cheie = v_cheie
      or (c.auto_cheie is null and c.categorie = 'Manoperă cules' and c.descriere like '[AUTO_MANOPERA]%')
    )
  order by (c.auto_cheie is null), c.created_at
  limit 1;

  -- Celelalte rânduri automate ale zilei pleacă (dublurile); la suma 0 pleacă toate.
  delete from public.cheltuieli_diverse c
  where c.tenant_id = p_tenant_id
    and c.data = p_data
    and (
      c.auto_cheie = v_cheie
      or (c.auto_cheie is null and c.categorie = 'Manoperă cules' and c.descriere like '[AUTO_MANOPERA]%')
    )
    and (v_suma <= 0 or c.id is distinct from v_pastrat);

  if v_suma <= 0 then
    return;
  end if;

  v_descriere := format(
    '[AUTO_MANOPERA] Manoperă cules %s - %s culegători, %s kg total',
    to_char(p_data, 'DD.MM.YYYY'),
    v_culegatori,
    to_char(v_kg, 'FM999999990.00')
  );

  if v_pastrat is not null then
    update public.cheltuieli_diverse
    set auto_cheie = v_cheie,
        categorie = 'Manoperă cules',
        descriere = v_descriere,
        suma_lei = v_suma,
        is_auto_generated = true,
        updated_at = now()
    where id = v_pastrat;
  else
    begin
      insert into public.cheltuieli_diverse (
        tenant_id, id_cheltuiala, data, categorie, descriere, suma_lei,
        client_sync_id, sync_status, is_auto_generated, auto_cheie
      )
      values (
        p_tenant_id,
        public.generate_business_id('CH'),
        p_data,
        'Manoperă cules',
        v_descriere,
        v_suma,
        md5(p_tenant_id::text || ':' || v_cheie)::uuid,
        'synced',
        true,
        v_cheie
      )
      on conflict (tenant_id, auto_cheie) where auto_cheie is not null
      do update set suma_lei = excluded.suma_lei, descriere = excluded.descriere, updated_at = now();
    exception when unique_violation then
      -- Între căutarea de mai sus și inserare, codul vechi din browser a scris rândul zilei (indexul
      -- cheltuieli_diverse_manopera_zi_uq): îl preluăm, în loc să pice salvarea recoltării.
      update public.cheltuieli_diverse c
      set auto_cheie = v_cheie,
          categorie = 'Manoperă cules',
          descriere = v_descriere,
          suma_lei = v_suma,
          is_auto_generated = true,
          updated_at = now()
      where c.tenant_id = p_tenant_id
        and c.data = p_data
        and (
          c.auto_cheie = v_cheie
          or (c.categorie = 'Manoperă cules' and c.descriere like '[AUTO_MANOPERA]%')
        );
    end;
  end if;
end;
$function$;

create or replace function public.recoltari_manopera_dupa_insert()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  z record;
begin
  for z in select distinct n.tenant_id, n.data from new_rows n where n.tenant_id is not null and n.data is not null loop
    perform public.manopera_sincronizeaza_zi(z.tenant_id, z.data);
  end loop;
  return null;
end;
$function$;

create or replace function public.recoltari_manopera_dupa_update()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  z record;
begin
  for z in
    with schimbate as (
      select o.tenant_id as t_vechi, o.data as d_vechi, n.tenant_id as t_nou, n.data as d_nou
      from old_rows o
      join new_rows n on n.id = o.id
      where o.data is distinct from n.data
         or o.tenant_id is distinct from n.tenant_id
         or o.valoare_munca_lei is distinct from n.valoare_munca_lei
         or o.kg_cal1 is distinct from n.kg_cal1
         or o.kg_cal2 is distinct from n.kg_cal2
         or o.culegator_id is distinct from n.culegator_id
    )
    select t_vechi as tenant_id, d_vechi as data from schimbate
    union
    select t_nou, d_nou from schimbate
  loop
    perform public.manopera_sincronizeaza_zi(z.tenant_id, z.data);
  end loop;
  return null;
end;
$function$;

create or replace function public.recoltari_manopera_dupa_delete()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  z record;
begin
  for z in select distinct o.tenant_id, o.data from old_rows o where o.tenant_id is not null and o.data is not null loop
    perform public.manopera_sincronizeaza_zi(z.tenant_id, z.data);
  end loop;
  return null;
end;
$function$;

drop trigger if exists recoltari_manopera_insert on public.recoltari;
create trigger recoltari_manopera_insert
  after insert on public.recoltari
  referencing new table as new_rows
  for each statement execute function public.recoltari_manopera_dupa_insert();

drop trigger if exists recoltari_manopera_update on public.recoltari;
create trigger recoltari_manopera_update
  after update on public.recoltari
  referencing old table as old_rows new table as new_rows
  for each statement execute function public.recoltari_manopera_dupa_update();

drop trigger if exists recoltari_manopera_delete on public.recoltari;
create trigger recoltari_manopera_delete
  after delete on public.recoltari
  referencing old table as old_rows
  for each statement execute function public.recoltari_manopera_dupa_delete();

-- Funcții interne (trigger), nu RPC.
revoke execute on function public.manopera_sincronizeaza_zi(uuid, date) from public, anon, authenticated;
revoke execute on function public.recoltari_manopera_dupa_insert() from public, anon, authenticated;
revoke execute on function public.recoltari_manopera_dupa_update() from public, anon, authenticated;
revoke execute on function public.recoltari_manopera_dupa_delete() from public, anon, authenticated;
grant execute on function public.manopera_sincronizeaza_zi(uuid, date) to service_role;

-- „Aplic tariful nou și la recoltările vechi cu tarif 0?”: doar rândurile cu tarif 0 / gol ale culegătorului.
-- Triggerul de mai sus reface manopera zilelor atinse.
-- 40: doar proprietarul, fiindcă schimbă cheltuielile unor zile trecute (operatorul cu „Scrie” pe Recoltări era permis).
create or replace function public.aplica_tarif_recoltari_fara_tarif(p_culegator_id uuid)
returns table (recoltari_actualizate integer, kg numeric, lei numeric)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_tenant uuid := public.current_tenant_id();
  v_tarif numeric;
begin
  if auth.uid() is null or v_tenant is null then
    raise exception 'Neautorizat' using errcode = '42501';
  end if;
  if not public.is_tenant_owner(v_tenant) then
    raise exception 'Doar proprietarul fermei aplică tariful la recoltările vechi.'
      using errcode = '42501', detail = 'TARIF_DOAR_PROPRIETAR';
  end if;

  select c.tarif_lei_kg into v_tarif
  from public.culegatori c
  where c.id = p_culegator_id and c.tenant_id = v_tenant;
  if not found then
    raise exception 'Culegătorul nu există în ferma ta.' using errcode = 'P0002';
  end if;
  if coalesce(v_tarif, 0) <= 0 then
    raise exception 'Culegătorul nu are tarif.' using errcode = '22023';
  end if;

  return query
  with actualizate as (
    update public.recoltari r
    set pret_lei_pe_kg_snapshot = round(v_tarif::numeric, 2),
        valoare_munca_lei = round(((coalesce(r.kg_cal1, 0) + coalesce(r.kg_cal2, 0)) * v_tarif)::numeric, 2),
        updated_at = now()
    where r.tenant_id = v_tenant
      and r.culegator_id = p_culegator_id
      and coalesce(r.pret_lei_pe_kg_snapshot, 0) = 0
    returning coalesce(r.kg_cal1, 0) + coalesce(r.kg_cal2, 0) as kg_rand, r.valoare_munca_lei
  )
  select count(*)::integer, coalesce(sum(a.kg_rand), 0), coalesce(sum(a.valoare_munca_lei), 0)
  from actualizate a;
end;
$function$;
revoke execute on function public.aplica_tarif_recoltari_fara_tarif(uuid) from public, anon;
grant execute on function public.aplica_tarif_recoltari_fara_tarif(uuid) to authenticated, service_role;

commit;
