# Planul 43: Registrul-jurnal de încasări și plăți (cod 14-1-1/b)

## Context

Azi `registruCasa` (promptul 35) face o listă lunară fără document, fără numerar / bancă și cu toată suma unei vânzări
la ziua ultimei încasări. Vrem registrul ca în modelul oficial, pe care un PFA / II / IF în partidă simplă să-l dea
contabilului sau să-l tipărească. Doar proprietarul îl vede.

Branch: `redesign/43`, din `origin/main` (`5a58ba0`).

## Ce am găsit în cod și în bază (schimbă planul față de prompt)

1. **Metoda de plată a unei vânzări nu se salvează nicăieri.** Butoanele Cash / Transfer din Livrări hotărăsc doar
   „plătit / neplătit”. `metoda_plata` există doar pe `cheltuieli_diverse`, și o completează doar „Din mesaj”.
2. **Istoricul plăților unei vânzări nu există.** Sunt doar suma adunată, ziua ultimei părți, `data_incasare` și
   cheile (`plati_aplicate`), fără sume și zile. Trebuie un jurnal nou al încasărilor.
3. Butașii au jurnal (`vanzari_butasi_plati`), dar avansul de la creare și cel de dinainte de jurnal stau doar în
   `avans_suma` / `avans_data`, iar o plată nouă suprascrie `avans_data`.
4. Antetul: numele, forma, CUI și localitatea există în Actele fermei (`farmer_legal_docs`, citibil doar de
   proprietar). Lipsește adresa. `tenant_settings` e citibil și de operator, deci nu e bun pentru antet.
5. Lunile recurente se generează și în viitor: în registru intră doar ce are data până azi.
6. Supabase acceptă un antet HTTP propriu (preflight verificat: `200`, `x-caiet-metoda` permis), deci metoda poate
   pleca pe același apel, fără să modific funcțiile SQL existente.

Ferma Zmeurel, 2026 (doar SELECT): nicio metodă notată; nicio plată parțială; 14 vânzări încasate fără zi de
încasare; 58 de rânduri automate de manoperă (12.367,15 lei); 17 estimări (3.150 lei); 7 comenzi de butași cu avans
(5.409 lei). Orientativ: încasări ≈ 79.586,50 lei, plăți ≈ 43.752,98 lei (din care manopera 12.367,15). Cifrele
exacte, pe ziua încasării și până azi, intră în raport.

## Modelul oficial (OMFP 170/2015)

Sursa: [Portalul Legislativ, forma consolidată](https://legislatie.just.ro/Public/DetaliiDocument/165938)
(modificat în 2019 și 2023); [PDF ANAF](https://static.anaf.ro/static/10/Anaf/legislatie/OMFP_170_2015.pdf) (textul
lui nu s-a putut extrage; regulile de mai jos sunt din Portal).

**Coloanele** din prompt sunt cele oficiale, numerotate 0–7: Nr. crt. · Data operațiunii de încasare/plată ·
Documentul (fel, număr) · Explicații · Încasări: Numerar, Bancă · Plăți: Numerar, Bancă.

**Reguli:** un rând pe document și pe încasare / plată; cronologic; sume din document, cu TVA; totalizare **lunară**;
se tipărește anual sau la cererea controlului; păstrare 5 ani (din 2023).

**Ce diferă de cererea din prompt:**
- Modelul are în antet doar „Nr. pagină”. Numele, CIF-ul și adresa le adăugăm noi.
- Cumulul de la 1 ianuarie **nu e cerut** de ordin. Îl punem pe un rând separat, cu nume clar.
- Intră și încasări pe care caietul nu le știe: aporturi, credite, subvenții, restituiri (întrebarea 3).
- Ordinul nu spune nimic despre mutarea banilor între casă și bancă (întrebarea 5).
- La casa de marcat, documentul zilei e raportul Z (se poate scrie la „altul”).
- Registrul e obligatoriu la sistem real. Un fermier cu atestat, pe normă de venit, nu e obligat; îl poate folosi.

## §1 Regulile (`src/lib/rapoarte/registru/`, pur, o singură funcție pentru ecran, PDF și Excel)

| Ce | Data | Coloana | Explicația |
|---|---|---|---|
| Încasare din vânzare (livrare, avans, parte, „Încasează”, „Pune prețul” Da, la poartă, magazin) | ziua în care au intrat banii | după metodă | client · kg · „avans” / „rest” |
| Material săditor: avans și plăți (nu totalul la livrare) | ziua plății | după metodă | Material săditor · client |
| Cheltuială, inclusiv lunile recurente și Magazia | `data` | plăți, după metodă | categorie · furnizor / descriere |
| Manoperă cules (rând automat) | ziua culesului | plăți numerar | Manoperă cules · N culegători, kg |
| Investiție | `data` | plăți, după metodă | Investiție · categorie · furnizor |

- **Metoda:** `cash` → numerar; `transfer`, `transfer bancar`, `card` → bancă; lipsă sau `alta` → numerar, cu
  `faraMetoda` (semn discret în ecran și numărul sus; în PDF și Excel nu apare).
- **Nu intră:** vânzările la 0 lei și cele din comenzi Cadou / Consum propriu / Pierdere; ce nu s-a încasat;
  cheltuielile și investițiile cu descrierea care începe cu „estimare” (fără majuscule și spații; în ecran
  „N estimări neincluse, X lei”); rândurile cu data în viitor („N plăți cu dată viitoare apar la data lor”).
- **Ordinea:** pe zi, apoi după ora înregistrării, apoi id. `Nr. crt.` de la 1 pe an; la vederea pe lună continuă
  numerotarea anului.
- **Totaluri:** pe lună și cumulat de la 1 ianuarie, pe cele 4 coloane, adunate în bani (întregi).
- **Încasările unei vânzări** (`incasariVanzare`): din jurnal când există; altfel din coloane (parte la
  `data_incasare_partiala` + rest la `data_incasare`; altfel tot la `data_incasare`, altfel ziua vânzării;
  neîncasată cu parte: partea). Dacă jurnalul și vânzarea nu se potrivesc, se completează / se taie de la cel mai
  nou rând, ca registrul să nu depășească și să nu piardă banii notați pe vânzare. La butași la fel, cu `avans_suma`.

Vechile `registru-casa.ts`, `documentRegistruCasa` și testul lor se șterg.

## Harta surselor de date

| Sursă | Citit | Metoda / documentul stau în |
|---|---|---|
| `vanzari` + `comenzi` (`order_kind`) + `clienti` | există | **nou** `vanzari_incasari` |
| `vanzari_butasi` + `vanzari_butasi_plati` | există | coloane noi pe `vanzari_butasi_plati` |
| `cheltuieli_diverse` | există | `metoda_plata` există; document nou |
| `investitii` | există | metoda și documentul, noi |
| `farmer_legal_docs` (antet) | `full_name`, `cui`, `locality` | **nou** `registru_denumire`, `adresa_sediu` |

Citirea: `src/lib/supabase/queries/registru.ts`, cu sesiunea utilizatorului (RLS) și pe pagini de 1.000, mutând
`toateRandurile` din `queries/raport-anual.ts` într-un modul comun. Fără `vanzari_incasari` (fără migrare) se sare.

## §2 Migrarea `20261214100000_registru_incasari_plati.sql`

Aditivă, neaplicată de mine, **fără backfill**: nu atinge niciun rând existent. Istoricul unei vânzări se scrie în
jurnal abia când vânzarea se schimbă din nou (înainte să se piardă ziua veche) sau când îi notezi documentul.
Triggerele nu pot bloca o livrare (orice eroare a jurnalului devine avertisment; aplicația reconciliază la citire).

```sql
-- Promptul 43: registrul de încasări și plăți (14-1-1/b). NEAPLICATĂ; o aplică Andrei, în editorul SQL.
-- Anulare: drop trigger-ele de mai jos, funcțiile lor și public.vanzari_incasari; coloanele noi pot rămâne.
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

-- Banii doar proprietarul: citește și schimbă doar metoda și documentul. Rândurile le scriu triggerele.
alter table public.vanzari_incasari enable row level security;
drop policy if exists vanzari_incasari_owner_select on public.vanzari_incasari;
create policy vanzari_incasari_owner_select on public.vanzari_incasari for select to authenticated
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));
drop policy if exists vanzari_incasari_owner_update on public.vanzari_incasari;
create policy vanzari_incasari_owner_update on public.vanzari_incasari for update to authenticated
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id))
  with check (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));
revoke all on table public.vanzari_incasari from anon, authenticated;
grant select on table public.vanzari_incasari to authenticated;
grant update (metoda, document_tip, document_nr) on table public.vanzari_incasari to authenticated;
grant all on table public.vanzari_incasari to service_role;

drop policy if exists vanzari_butasi_plati_owner_update on public.vanzari_butasi_plati;
create policy vanzari_butasi_plati_owner_update on public.vanzari_butasi_plati for update to authenticated
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id))
  with check (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));
revoke insert, update, delete on table public.vanzari_butasi_plati from authenticated;
grant update (metoda, document_tip, document_nr) on table public.vanzari_butasi_plati to authenticated;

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
declare v_nou numeric; v_delta numeric; r record;
begin
  v_nou := public.vanzare_suma_primita(new);
  if tg_op = 'UPDATE' then
    if v_nou = public.vanzare_suma_primita(old) then return null; end if;
    perform public.jurnal_istoric_vanzare(old);
  end if;
  select v_nou - coalesce(sum(suma_lei), 0) into v_delta
  from public.vanzari_incasari where vanzare_id = new.id;

  if v_delta > 0 then
    insert into public.vanzari_incasari (tenant_id, vanzare_id, suma_lei, data, metoda, created_by)
    values (new.tenant_id, new.id, v_delta,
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
      where vanzare_id = p_sursa_id and data = p_data order by created_at, id limit 1;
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
      where comanda_id = p_sursa_id and data = p_data order by created_at, id limit 1;
    end if;
    update public.vanzari_butasi_plati
    set metoda = p_metoda, document_tip = p_document_tip, document_nr = nullif(btrim(p_document_nr), '')
    where id = v_rand and comanda_id = p_sursa_id and tenant_id = v_tenant;
  else
    raise exception 'Sursă necunoscută.' using errcode = '22023';
  end if;

  if not found then raise exception 'Încasarea nu mai există. Reîncarcă registrul.' using errcode = 'P0002'; end if;
end $$;

revoke execute on function public.jurnal_istoric_vanzare(public.vanzari) from public, anon, authenticated;
revoke execute on function public.jurnal_istoric_butasi(public.vanzari_butasi) from public, anon, authenticated;
revoke execute on function public.vanzari_jurnal_incasari() from public, anon, authenticated;
revoke execute on function public.vanzari_butasi_plati_inainte() from public, anon, authenticated;
revoke execute on function public.vanzari_butasi_jurnal() from public, anon, authenticated;
grant execute on function public.jurnal_istoric_vanzare(public.vanzari) to service_role;
grant execute on function public.jurnal_istoric_butasi(public.vanzari_butasi) to service_role;
revoke execute on function public.noteaza_incasare(text, uuid, uuid, date, text, text, text) from public, anon;
grant execute on function public.noteaza_incasare(text, uuid, uuid, date, text, text, text) to authenticated, service_role;

notify pgrst, 'reload schema';
commit;
```

**Fără migrare** (grup nou `registruIncasari` în `schema-features`, sondă `cheltuieli_diverse.document_tip`):
registrul merge din coloanele de azi; „+ Document”, metoda la investiții și adresa din antet sunt ascunse; antetul
`x-caiet-metoda` e ignorat de bază.

## §3 Formularele

Componente mici în `src/components/registru/`: `PlatitCu` (Cash / Card-transfer) și `RandDocument` („+ Document”
restrâns: fel + număr). Ultima metodă se ține pe utilizator (`caiet_metoda_plata_<id>`, `lib/storage/chei.ts`).
Metoda pleacă la încasări cu `.setHeader('x-caiet-metoda', …)` pe apelul existent.

| Loc | Metoda | Document |
|---|---|---|
| Cheltuială și investiție (`CheltuialaStepForm`, și la editare, lângă „+ Poză bon”) | da | da |
| Livrări (`StopSheet`): butoanele existente Cash / Transfer | se trimite, fără UI nou | nu |
| Comenzi: livrarea „Încasat”; „Încasează” | da | la „Încasează” |
| Vânzări: „Marchează încasat”, „A dat o parte”, panoul desktop (`useVanzareFisa`) | da | la „Încasează” |
| Vânzare rapidă; „Pune prețul” cu „Da” | da | nu |
| Butași: „Încasează” și avansul | da | la „Încasează” |

Operatorul vede doar ce vede azi (metoda la livrare). Un loc fără alegere lasă metoda goală; nu o ghicim.

## §4 Ecranul (`/rapoarte/registru`, doar proprietarul)

Intrări: rând în Rapoarte pe telefon, buton în antet pe desktop; caseta veche din `BaniDesktop` devine totalurile
lunii + „Deschide registrul”. Alegi **Luna / Anul** și perioada.

- **Telefon:** sus 4 plăci (încasări numerar / bancă, plăți numerar / bancă) și cumulul de la 1 ianuarie; lista pe
  zile (`ListRow`: explicația, document · numerar / bancă, suma cu semn, punct discret la „fără metodă / fără
  document”). La anul întreg, grupat pe luni cu totalul lor.
- **Desktop:** `AppShell desktop="plin"` + `CorpDesktop`; `TabelMic` cu cele 8 coloane, total pe lună și cumulat;
  `data-d` / densitate la 0 abateri.
- **Rândul** deschide o foaie: Plătit, Document, „Salvează” și „Deschide în Vânzări / Cheltuieli / Material săditor”
  (legături noi `?deschide=<id>`). Metoda și documentul se corectează pe loc; suma și data, în modul.
- **Antetul registrului:** denumire, CUI, adresă, completate din Actele fermei, într-o foaie.
- Sub tabel: „Registrul e întocmit din ce ai notat în caiet. Verifică-l cu contabilul înainte să-l depui.”, plus
  estimările și plățile cu dată viitoare neincluse, și că subvențiile / aporturile / creditele nu sunt în caiet.

## Exportul

- **PDF** (`registru/pdf.ts`, pe drumul Raportului anual: HTML + tipărire): A4 pe orizontală, antetul (denumire,
  CUI, adresă, perioada), capul oficial pe două niveluri cu rândul 0–7, totalul lunii și cumulul după fiecare lună,
  „Întocmit: ____ Data: ____”. Paginile le împărțim noi (buget de rânduri, explicațiile lungi numără dublu), cu
  „Pagina X din Y”, ca să meargă și în Safari. `<title>` = `registru-incasari-plati-2026`, deci și numele fișierului.
- **Excel:** `.xlsx` real, cu `xlsx` (există deja în proiect, import dinamic ca în `lib/clienti/import.ts`), sumele
  ca numere. Niciun pachet nou.

## Fișiere principale

Nou: migrarea; `lib/rapoarte/registru/{tipuri,reguli,pdf,excel,index}.ts`; `lib/supabase/queries/registru.ts`;
`app/(dashboard)/rapoarte/registru/`; `components/registru/`. Modificate: `CheltuialaStepForm`, `StopSheet`,
`useComandaFisa`, `useVanzareFisa`, `VanzareRapidaForm`, ecranele butași, `queries/{comenzi,vanzari,vanzari-butasi,
cheltuieli,investitii}.ts`, `BaniDesktop`, `RapoartePageClient`, `schema-features.ts`, `query-keys.ts`,
`types/supabase.ts`, `CLAUDE.md`.

## Ordinea implementării (commit + push pe fiecare, fără merge)

1. Regulile pure + teste. 2. Migrarea + testele ei + tipurile. 3. Citirea, ecranul telefon și desktop.
4. PDF + Excel. 5. Formularele. 6. Smoke, densitate, capturi, `raport-43.md`.

## Teste și verificare

- **Unit** (`registru/__tests__`, adăugate în `vitest.critical.config.ts`): parte în altă lună decât livrarea; avans +
  rest; butași cu avans vechi + plată; estimare; cadou; metodă lipsă; investiție; recurentă cu dată viitoare;
  jurnal care nu se potrivește; ordine, numerotare, totaluri și cumul; paginarea PDF-ului.
- **Migrarea:** test pe text în `lib/security/__tests__` și rulare de două ori pe un Postgres local gol, cu
  livrare, parte, rest, neîncasat, preț schimbat, butași, operator (metoda se notează, nu poate citi jurnalul).
- `lint`, `typecheck`, `test:critical:unit`, `check:kit`, `check:brand`, `check:critical`, `build`.
- **Smoke** `registru-43.spec.ts`, pe un demo nou: parte cu dată în luna trecută + rest azi (desktop), cheltuială cu
  document, export PDF (HTML-ul prins din fereastra de tipărire, făcut PDF cu `page.pdf`, deschis, numărat paginile)
  și `.xlsx` descărcat și citit. Pașii care cer migrarea se sar fără `REGISTRU_MIGRAT=1`. Ruta nouă în
  `densitate-desktop` și `text-in-chenar`; `test:e2e:smoke` complet.
- **Ferma 99485d6b:** doar SELECT; compar totalurile registrului 2026 cu vânzările, cheltuielile și investițiile ei
  și pun cifrele în raport. Nimic scris acolo.
- **Capturi:** telefon 360, desktop 1440 × 900, PDF-ul.

## Riscuri

1. Triggerul stă pe drumul livrării: de aceea nu aruncă niciodată, iar aplicația reconciliază la citire.
2. Plățile parțiale de dinainte, completate prin „A dat o parte”, și-au pierdut zilele: apar într-un singur rând, la
   ultima zi. Nu se pot reconstitui.
3. `Nr. crt.` se schimbă dacă adaugi ceva cu dată veche; PDF-ul depus poate diferi de cel tipărit mai târziu.
4. O corectură („neîncasat”, preț) rescrie jurnalul; o restituire reală de bani nu are unde fi notată.
5. Metoda prin antet depinde de `request.headers` (standard PostgREST); dacă lipsește, metoda rămâne goală.
6. Rândurile de manoperă sunt calculate: dacă schimbi un tarif sau o recoltare, se schimbă și registrul.
7. Pe iPhone, numele propus al PDF-ului poate fi ignorat de sistem.

## Deciziile lui Andrei (13.12.2026)

Planul e aprobat, cu recomandările de mai jos:

1. Manopera intră ca plăți în numerar, în ziua culesului.
2. Fără metodă = numerar, cu semn discret în ecran; nimic în PDF și Excel.
3. Subvențiile, aporturile și creditele: prompt separat; acum doar textul din ecran.
4. Avansul comenzii de butași anulate intră, marcat „comandă anulată”.
5. Mutările casă ↔ bancă nu se notează.
6. Vânzările la poartă: un rând fiecare.
7. Antetul în Actele fermei (`farmer_legal_docs`), cu cele două coloane noi.

**Condiții:**

- `check:critical` e verde pe main din promptul 42 și rămâne verde aici.
- Rândurile automate de manoperă (deja în `cheltuieli_diverse`) apar o singură dată, ca „Manoperă cules”. Cu test.
- `revoke insert, update, delete` pe `vanzari_butasi_plati`: în raport, confirmarea că aplicația nu inserează direct
  acolo; „Încasează” la butași, verificat în smoke.
- `x-caiet-metoda`: test că o livrare / încasare fără antet sau cu valoare greșită merge și lasă metoda goală; test că
  operatorul nu poate citi `vanzari_incasari`.
- Anularea în `docs/redesign/registru/anulare-43.sql` (triggerele, funcțiile, tabelul nou; coloanele pot rămâne).
- În raport: cifrele registrului 2026 pentru ferma 99485d6b (doar SELECT), comparate cu vânzările încasate,
  cheltuielile (fără estimări) și investițiile ei.
- Migrarea nu se aplică; fără merge în `main`.
