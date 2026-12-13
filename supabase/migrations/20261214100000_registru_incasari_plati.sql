-- Promptul 43: registrul-jurnal de încasări și plăți (cod 14-1-1/b).
--
-- NEAPLICATĂ la scriere. O aplică Andrei, în editorul SQL Supabase. Anularea: docs/redesign/registru/anulare-43.sql.
--
-- Ce aduce:
--   - `vanzari_incasari`: jurnalul banilor primiți pe o vânzare, câte un rând pe plată, cu ziua și metoda ei. Îl ține
--     un trigger pe `vanzari`, deci toate drumurile (livrare, avans, „Încasează”, „Pune prețul”, la poartă, magazin)
--     intră fără ca funcțiile lor să se schimbe;
--   - aceeași evidență la materialul săditor: avansul scris direct pe comandă primește rând în `vanzari_butasi_plati`;
--   - documentul (fel, număr) pe cheltuieli, investiții și încasări; metoda de plată pe investiții;
--   - antetul registrului (denumirea, adresa) în Actele fermei.
--
-- Nu atinge niciun rând existent: istoricul unei vânzări se scrie în jurnal abia când vânzarea se schimbă din nou
-- (înainte să se piardă ziua veche) sau când proprietarul îi notează metoda ori documentul.
--
-- Metoda vine din antetul HTTP `x-caiet-metoda` al cererii care notează banii. Fără antet sau cu altă valoare decât
-- cash / transfer / card, metoda rămâne goală, iar livrarea merge ca înainte.
--
-- Triggerele nu opresc niciodată o livrare sau o încasare: o eroare a jurnalului devine avertisment, iar aplicația
-- compară la citire jurnalul cu suma de pe vânzare.
--
-- Drepturi: banii doar proprietarul. Jurnalul se citește doar de el; metoda și documentul le scrie doar prin
-- `noteaza_incasare`. Operatorul nu citește și nu scrie jurnalul.

begin;

alter table public.cheltuieli_diverse
  add column if not exists document_tip text check (document_tip in ('bon','factura','chitanta','extras','altul')),
  add column if not exists document_nr text;

alter table public.investitii
  add column if not exists metoda_plata text,
  add column if not exists document_tip text check (document_tip in ('bon','factura','chitanta','extras','altul')),
  add column if not exists document_nr text;

alter table public.vanzari_butasi_plati
  add column if not exists metoda text check (metoda in ('cash','transfer','card')),
  add column if not exists document_tip text check (document_tip in ('bon','factura','chitanta','extras','altul')),
  add column if not exists document_nr text,
  add column if not exists origine text not null default 'plata' check (origine in ('plata','avans','istoric'));

alter table public.farmer_legal_docs
  add column if not exists registru_denumire text,
  add column if not exists adresa_sediu text;

create table if not exists public.vanzari_incasari (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  vanzare_id uuid not null references public.vanzari(id) on delete cascade,
  suma_lei numeric(12,2) not null check (suma_lei > 0),
  data date not null,
  metoda text check (metoda in ('cash','transfer','card')),
  document_tip text check (document_tip in ('bon','factura','chitanta','extras','altul')),
  document_nr text,
  origine text not null default 'incasare' check (origine in ('incasare','istoric')),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
create index if not exists vanzari_incasari_tenant_data_idx on public.vanzari_incasari (tenant_id, data);
create index if not exists vanzari_incasari_vanzare_idx on public.vanzari_incasari (vanzare_id);

-- Doar proprietarul citește. Nu există politici de scriere: rândurile le scriu triggerele, documentul `noteaza_incasare`.
alter table public.vanzari_incasari enable row level security;
drop policy if exists vanzari_incasari_owner_select on public.vanzari_incasari;
create policy vanzari_incasari_owner_select on public.vanzari_incasari for select to authenticated
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));
revoke all on table public.vanzari_incasari from anon, authenticated;
grant select on table public.vanzari_incasari to authenticated;
grant all on table public.vanzari_incasari to service_role;

-- Plățile de la butași se scriu doar prin `adauga_plata_butasi` și triggere, documentul prin `noteaza_incasare`.
revoke insert, update, delete on table public.vanzari_butasi_plati from authenticated;

-- Metoda vine din antetul `x-caiet-metoda` al cererii care notează banii (lipsă sau altceva = null).
create or replace function public.metoda_din_antet() returns text
language plpgsql stable set search_path to 'public' as $$
declare v text;
begin
  v := nullif(current_setting('request.headers', true), '')::json ->> 'x-caiet-metoda';
  return case when v in ('cash','transfer','card') then v end;
exception when others then
  return null;
end $$;

-- Aceleași reguli ca `isVanzareIncasata` și `vanzarePrimit` din aplicație.
create or replace function public.vanzare_incasata(p_status text) returns boolean
language sql immutable as $$
  select translate(lower(btrim(coalesce(p_status, ''))), 'ăâîșşțţ', 'aaisstt')
    in ('platit','platita','incasat','incasata','achitat','achitata')
$$;

create or replace function public.vanzare_suma_primita(v public.vanzari) returns numeric
language sql stable set search_path to 'public' as $$
  select case
    when public.vanzare_incasata(v.status_plata)
      then round((coalesce(v.cantitate_kg,0) * coalesce(v.pret_lei_kg,0))::numeric, 2)
    else least(
      greatest(round(coalesce(v.suma_incasata_partial_lei,0)::numeric, 2), 0),
      round((coalesce(v.cantitate_kg,0) * coalesce(v.pret_lei_kg,0))::numeric, 2))
  end
$$;

-- Istoricul unei vânzări fără jurnal, scris din coloanele ei (o singură dată).
create or replace function public.jurnal_istoric_vanzare(v public.vanzari) returns void
language plpgsql security definer set search_path to 'public' as $$
declare
  v_primit numeric := public.vanzare_suma_primita(v);
  v_parte numeric := round(coalesce(v.suma_incasata_partial_lei,0)::numeric, 2);
  v_incasata boolean := public.vanzare_incasata(v.status_plata);
begin
  if v_primit <= 0 or exists (select 1 from public.vanzari_incasari where vanzare_id = v.id) then
    return;
  end if;
  if v_incasata and v_parte > 0 and v_parte < v_primit and v.data_incasare_partiala is not null
     and v.data_incasare_partiala is distinct from v.data_incasare then
    insert into public.vanzari_incasari (tenant_id, vanzare_id, suma_lei, data, origine, created_at, created_by)
    values (v.tenant_id, v.id, v_parte, v.data_incasare_partiala, 'istoric', v.created_at, v.created_by),
           (v.tenant_id, v.id, v_primit - v_parte, coalesce(v.data_incasare, v.data), 'istoric', v.created_at, v.created_by);
  else
    insert into public.vanzari_incasari (tenant_id, vanzare_id, suma_lei, data, origine, created_at, created_by)
    values (v.tenant_id, v.id, v_primit,
      case when v_incasata then coalesce(v.data_incasare, v.data) else coalesce(v.data_incasare_partiala, v.data) end,
      'istoric', v.created_at, v.created_by);
  end if;
end $$;

create or replace function public.vanzari_jurnal_incasari() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare
  v_nou numeric;
  v_delta numeric;
  v_cheie uuid := new.plati_aplicate[cardinality(new.plati_aplicate)];
  r record;
begin
  v_nou := public.vanzare_suma_primita(new);
  if tg_op = 'UPDATE' then
    if v_nou = public.vanzare_suma_primita(old) then return null; end if;
    perform public.jurnal_istoric_vanzare(old);
    if v_cheie = any(old.plati_aplicate) then v_cheie := null; end if;
  end if;
  select v_nou - coalesce(sum(suma_lei), 0) into v_delta
  from public.vanzari_incasari where vanzare_id = new.id;

  if v_delta > 0 then
    -- Cheia plății (când cererea are una) e și id-ul rândului: aplicația îi poate nota apoi documentul.
    insert into public.vanzari_incasari (id, tenant_id, vanzare_id, suma_lei, data, metoda, created_by)
    values (coalesce(v_cheie, gen_random_uuid()), new.tenant_id, new.id, v_delta,
      case when public.vanzare_incasata(new.status_plata) then coalesce(new.data_incasare, new.data)
           else coalesce(new.data_incasare_partiala, public.bucharest_today()) end,
      public.metoda_din_antet(), auth.uid());
  elsif v_delta < 0 then
    -- O corectură (marcată neîncasată, preț mai mic): se scade de la cel mai nou rând.
    for r in select id, suma_lei from public.vanzari_incasari
             where vanzare_id = new.id order by data desc, created_at desc, id loop
      exit when v_delta >= 0;
      if r.suma_lei <= -v_delta then
        delete from public.vanzari_incasari where id = r.id;
        v_delta := v_delta + r.suma_lei;
      else
        update public.vanzari_incasari set suma_lei = suma_lei + v_delta where id = r.id;
        v_delta := 0;
      end if;
    end loop;
  end if;
  return null;
exception when others then
  raise warning 'jurnal incasari (vanzare %): %', new.id, sqlerrm;
  return null;
end $$;

drop trigger if exists vanzari_jurnal_incasari on public.vanzari;
create trigger vanzari_jurnal_incasari
  after insert or update of status_plata, suma_incasata_partial_lei, data_incasare, data_incasare_partiala,
    cantitate_kg, pret_lei_kg
  on public.vanzari for each row execute function public.vanzari_jurnal_incasari();

-- Material săditor: avansul fără rând în jurnal se scrie cu ziua lui, înainte să fie suprascrisă.
create or replace function public.jurnal_istoric_butasi(c public.vanzari_butasi) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v_rest numeric;
begin
  if c.tenant_id is null then return; end if;
  select round(coalesce(c.avans_suma,0)::numeric, 2) - coalesce(sum(suma_lei), 0) into v_rest
  from public.vanzari_butasi_plati where comanda_id = c.id;
  if v_rest > 0 then
    insert into public.vanzari_butasi_plati (id, tenant_id, comanda_id, suma_lei, data, origine, created_at)
    values (gen_random_uuid(), c.tenant_id, c.id, v_rest, coalesce(c.avans_data, c.data_comanda), 'istoric',
            coalesce(c.created_at, now()));
  end if;
end $$;

-- O plată nouă din `adauga_plata_butasi` (inserată înainte ca `avans_suma` să se schimbe).
create or replace function public.vanzari_butasi_plati_inainte() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare c public.vanzari_butasi;
begin
  if new.origine = 'plata' then
    select * into c from public.vanzari_butasi where id = new.comanda_id;
    perform public.jurnal_istoric_butasi(c);
    new.metoda := coalesce(new.metoda, public.metoda_din_antet());
  end if;
  return new;
exception when others then
  raise warning 'jurnal butasi (plata %): %', new.id, sqlerrm;
  return new;
end $$;

drop trigger if exists vanzari_butasi_plati_inainte on public.vanzari_butasi_plati;
create trigger vanzari_butasi_plati_inainte before insert on public.vanzari_butasi_plati
  for each row execute function public.vanzari_butasi_plati_inainte();

-- Avansul scris direct pe comandă (la creare sau la editare).
create or replace function public.vanzari_butasi_jurnal() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare v_delta numeric; r record;
begin
  if new.tenant_id is null then return null; end if;
  if tg_op = 'UPDATE' then
    if new.avans_suma is not distinct from old.avans_suma then return null; end if;
    perform public.jurnal_istoric_butasi(old);
  end if;
  select round(coalesce(new.avans_suma,0)::numeric, 2) - coalesce(sum(suma_lei), 0) into v_delta
  from public.vanzari_butasi_plati where comanda_id = new.id;

  if v_delta > 0 then
    insert into public.vanzari_butasi_plati (id, tenant_id, comanda_id, suma_lei, data, origine, metoda)
    values (gen_random_uuid(), new.tenant_id, new.id, v_delta,
      coalesce(new.avans_data, case when tg_op = 'INSERT' then new.data_comanda else public.bucharest_today() end),
      'avans', public.metoda_din_antet());
  elsif v_delta < 0 then
    for r in select id, suma_lei from public.vanzari_butasi_plati
             where comanda_id = new.id order by data desc, created_at desc, id loop
      exit when v_delta >= 0;
      if r.suma_lei <= -v_delta then
        delete from public.vanzari_butasi_plati where id = r.id;
        v_delta := v_delta + r.suma_lei;
      else
        update public.vanzari_butasi_plati set suma_lei = suma_lei + v_delta where id = r.id;
        v_delta := 0;
      end if;
    end loop;
  end if;
  return null;
exception when others then
  raise warning 'jurnal butasi (comanda %): %', new.id, sqlerrm;
  return null;
end $$;

drop trigger if exists vanzari_butasi_jurnal on public.vanzari_butasi;
create trigger vanzari_butasi_jurnal after insert or update of avans_suma on public.vanzari_butasi
  for each row execute function public.vanzari_butasi_jurnal();

-- Metoda și documentul unei încasări, din registru; scrie întâi istoricul, dacă rândul nu există încă.
create or replace function public.noteaza_incasare(
  p_sursa text, p_sursa_id uuid, p_rand_id uuid, p_data date,
  p_metoda text, p_document_tip text, p_document_nr text
) returns void
language plpgsql security definer set search_path to 'public' as $$
declare
  v_tenant uuid := public.current_tenant_id();
  v_vanzare public.vanzari;
  v_comanda public.vanzari_butasi;
  v_rand uuid := p_rand_id;
begin
  if auth.uid() is null or v_tenant is null or not public.is_tenant_owner(v_tenant) then
    raise exception 'Doar proprietarul fermei.' using errcode = '42501';
  end if;

  if p_sursa = 'vanzare' then
    select * into v_vanzare from public.vanzari where id = p_sursa_id and tenant_id = v_tenant for update;
    if not found then raise exception 'Vânzarea nu există în ferma ta.' using errcode = 'P0002'; end if;
    if v_rand is null then
      perform public.jurnal_istoric_vanzare(v_vanzare);
      select id into v_rand from public.vanzari_incasari
      where vanzare_id = p_sursa_id and data = p_data order by created_at desc, id limit 1;
    end if;
    update public.vanzari_incasari
    set metoda = p_metoda, document_tip = p_document_tip, document_nr = nullif(btrim(p_document_nr), '')
    where id = v_rand and vanzare_id = p_sursa_id and tenant_id = v_tenant;
  elsif p_sursa = 'butasi' then
    select * into v_comanda from public.vanzari_butasi where id = p_sursa_id and tenant_id = v_tenant for update;
    if not found then raise exception 'Comanda nu există în ferma ta.' using errcode = 'P0002'; end if;
    if v_rand is null then
      perform public.jurnal_istoric_butasi(v_comanda);
      select id into v_rand from public.vanzari_butasi_plati
      where comanda_id = p_sursa_id and data = p_data order by created_at desc, id limit 1;
    end if;
    update public.vanzari_butasi_plati
    set metoda = p_metoda, document_tip = p_document_tip, document_nr = nullif(btrim(p_document_nr), '')
    where id = v_rand and comanda_id = p_sursa_id and tenant_id = v_tenant;
  else
    raise exception 'Sursă necunoscută.' using errcode = '22023';
  end if;

  if not found then raise exception 'Încasarea nu mai există. Reîncarcă registrul.' using errcode = 'P0002'; end if;
end $$;

revoke execute on function public.metoda_din_antet() from public, anon, authenticated;
revoke execute on function public.vanzare_incasata(text) from public, anon, authenticated;
revoke execute on function public.vanzare_suma_primita(public.vanzari) from public, anon, authenticated;
revoke execute on function public.jurnal_istoric_vanzare(public.vanzari) from public, anon, authenticated;
revoke execute on function public.jurnal_istoric_butasi(public.vanzari_butasi) from public, anon, authenticated;
revoke execute on function public.vanzari_jurnal_incasari() from public, anon, authenticated;
revoke execute on function public.vanzari_butasi_plati_inainte() from public, anon, authenticated;
revoke execute on function public.vanzari_butasi_jurnal() from public, anon, authenticated;
grant execute on function public.metoda_din_antet() to service_role;
grant execute on function public.vanzare_incasata(text) to service_role;
grant execute on function public.vanzare_suma_primita(public.vanzari) to service_role;
grant execute on function public.jurnal_istoric_vanzare(public.vanzari) to service_role;
grant execute on function public.jurnal_istoric_butasi(public.vanzari_butasi) to service_role;
revoke execute on function public.noteaza_incasare(text, uuid, uuid, date, text, text, text) from public, anon;
grant execute on function public.noteaza_incasare(text, uuid, uuid, date, text, text, text) to authenticated, service_role;

notify pgrst, 'reload schema';
commit;
