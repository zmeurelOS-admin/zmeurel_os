-- =====================================================================================================================
-- Promptul 38-financiar, §6: corecturile datelor fermei Zmeurel, sezonul 2026.
--
-- NU A FOST RULAT NICIODATĂ, PE NICIO BAZĂ. Îl citește și îl rulează Andrei, manual, în editorul SQL Supabase.
--
-- Actualizat în promptul 40 (12.12.2026): versiunile noi ale migrărilor (20261212…), scriptul citit peste funcțiile din
-- producție de după promptul 39. Instrucțiunile, sumele și cele 14 controale au rămas cele din promptul 38.
-- Recitit pe producție la 12.12.2026, doar cu SELECT: valorile de plecare sunt cele din 2.12.2026 (304 vânzări,
-- 61.822,50 lei, 2.390,25 kg; 50 de cheltuieli, 16.568,25 lei; investiții 2.245 lei; munca din recoltări 7.900,30 lei;
-- 67 de recoltări cu tarif 0). Verificat doar cu parserul Postgres, nu pe o bază.
--
-- Ferma: 99485d6b-f186-49db-a379-bb9a12d34968 (o singură constantă, în tabelul temporar `_c38`). Nicio instrucțiune
-- nu atinge rânduri din altă fermă: fiecare UPDATE / DELETE / INSERT e filtrat pe tenant_id.
--
-- ÎNAINTE DE RULARE
--   1. Migrarea `supabase/migrations/20261212100000_pret_obligatoriu.sql` trebuie aplicată. Garda comenzilor livrate
--      (`guard_comenzi_livrata_si_stoc`) rămâne pornită pentru toată lumea; doar tranzacția acestui script o trece,
--      cu `set local zmeurel.permite_corectura_pret = 'on'` (decizia 11). Fără migrare, scriptul se oprește la început
--      cu „Rulează întâi migrarea 20261212100000_pret_obligatoriu”.
--   2. Migrarea §2 (`20261212110000_manopera_automata.sql`) e opțională: dacă e aplicată, blocul B folosește funcția
--      ei (`manopera_sincronizeaza_zi`); dacă nu, face același calcul aici, fără coloana `auto_cheie`.
--   3. Previzualizarea: editorul SQL arată doar rezultatul ultimei instrucțiuni. Pentru a vedea ce se schimbă, selectează
--      și rulează separat fiecare SELECT marcat „PREVIZUALIZARE” (sunt doar citiri). Lista completă, cu valorile din
--      2.12.2026, e și în comentariile fiecărui bloc.
--
--   4. Ordinea în producție: cele trei migrări 20261212…, apoi aplicația nouă, apoi scriptul. Dacă între timp s-a
--      notat ceva în fermă (vânzări, recoltări, cheltuieli cu data în 2026), controalele nu mai ies și scriptul se
--      anulează singur: întâi se recalculează valorile așteptate, nu se scot controalele.
--
-- CE S-A SCHIMBAT DUPĂ PROMPTUL 39
--   Încasarea, plățile și redeschiderea sunt acum doar ale proprietarului, în RPC-uri. Scriptul nu cheamă niciun RPC
--   de bani: modifică direct rândurile, din editorul SQL (rolul `postgres`), deci regulile acelea nu îl opresc și nici
--   nu le ocolește pentru altcineva. `status_plata` și sumele încasate nu se ating.
--
-- CUM SE OPREȘTE
--   Totul e într-un singur BEGIN … COMMIT. La final, un bloc DO calculează controalele; dacă unul nu iese, aruncă o
--   excepție cu tabelul „așteptat / obținut / diferență”, iar Postgres anulează toată tranzacția (nimic nu rămâne
--   scris). La fel la orice eroare pe parcurs.
--
-- IDEMPOTENT
--   Rândurile existente se ating după id ȘI după valoarea veche (data, suma, categoria, prețul): a doua rulare nu mai
--   găsește nimic de schimbat. Inserările au client_sync_id fix, md5('38-corecturi:<bloc>:<rând>')::uuid, și nu se
--   repetă (`on conflict do nothing` / `where not exists`). Controalele finale ies la fel și la a doua rulare.
--
-- CE FACE (sezonul 2026)
--   A. Venituri: 32 de vânzări la 0 lei (395,75 kg, comenzi Cadou / Consum propriu) + vânzarea din 27.07 (10 kg, 3 lei)
--      + cea din 24.11 (11,5 kg, 5 lei) → 30 lei/kg; comenzile lor → 30 lei/kg, felul „Vânzare” (order_kind manual),
--      totalul îl recalculează triggerul comenzii. Rândul neplătit (Cadou, 2,5 kg) rămâne neplătit: 75 lei de încasat.
--   B. Alex și Andrei → 5 lei/kg; 67 de recoltări cu tarif 0 (893,37 kg) → 5 lei/kg; rândul „Manoperă cules” de 185 lei
--      din 14.10 (fără recoltări în ziua aceea) se mută pe 13.10, la suma zilei, 252,50 lei, fără ștergere (decizia 2);
--      apoi manopera pe fiecare zi cu recoltări: rândurile existente actualizate, cele lipsă inserate.
--   C. Combustibil: cele 6 rânduri vechi (3.100 lei) se șterg (singurele ștergeri din script) și se înlocuiesc cu câte
--      o cheltuială pe lună (total 14.400 lei) + „Benzină utilaje (sezon)” 1.000 lei.
--   D. Ambalaje: 13.07 1.000 → 912,07 lei; plus 19.08 și 23.09, câte 912,07 lei.
--   E. Inputuri lipsă: 8 cheltuieli, plasa de umbrire la investiții, Biliciuc 1.305 → 1.530 lei.
--   F. Estimări (descrierea începe cu „estimare”): tratamente cash, curent, muncă suplimentară, desființarea Delniwa.
--   G. Reclasificări: Fusilade / Chorus și Cupru → Tratamente fitosanitare.
--
-- Numele categoriilor sunt cele din baza fermei (aplicația le afișează sub numele noi din §5): „Combustibil și energie”
-- → Combustibil, „Forță de muncă” → Manoperă, „Fertilizanți” → Îngrășăminte, „Tratamente fitosanitare” → Tratamente,
-- „Consumabile” → Reparații și consumabile; „Curent” și „Lucrări mecanizate” sunt categoriile noi din §5.
-- =====================================================================================================================

begin;

create temp table _c38 on commit drop as
select '99485d6b-f186-49db-a379-bb9a12d34968'::uuid as tenant_id,
       date '2026-01-01' as de,
       date '2026-12-31' as pana;

-- 0. Garda comenzilor livrate trebuie să cunoască flagul local (migrarea §1).
do $$
begin
  if to_regprocedure('public.guard_comenzi_livrata_si_stoc()') is null
     or position('permite_corectura_pret' in pg_get_functiondef('public.guard_comenzi_livrata_si_stoc()'::regprocedure)) = 0
  then
    raise exception 'Rulează întâi migrarea 20261212100000_pret_obligatoriu.sql: garda comenzilor livrate nu cunoaște încă zmeurel.permite_corectura_pret. Nimic nu s-a schimbat.';
  end if;
end;
$$;

-- Flagul e valabil doar în tranzacția aceasta; garda rămâne activă pentru toți ceilalți.
set local zmeurel.permite_corectura_pret = 'on';


-- =====================================================================================================================
-- A. VENITURI
-- 2.12.2026: 32 de vânzări la 0 lei (Cadou 20 / 165,50 kg, dintre care una neplătită de 2,5 kg; Consum propriu 12 /
-- 230,25 kg), 43fd6866-… (27.07, 10 kg, 3 lei, Client Veresti Centru), 91826b1b-… (24.11, 11,5 kg, 5 lei, „La poartă”).
-- Total vânzări azi: 61.822,50 lei, 2.390,25 kg. După: 61.822,50 + 11.872,50 + 270 + 287,50 = 74.252,50 lei.
-- =====================================================================================================================

create temp table _c38_vanzari on commit drop as
select v.id, v.comanda_id, v.data, v.cantitate_kg, v.pret_lei_kg as pret_vechi, c.order_kind as fel_vechi, v.status_plata
from public.vanzari v
join public.comenzi c on c.id = v.comanda_id and c.tenant_id = v.tenant_id
where v.tenant_id = (select tenant_id from _c38)
  and c.status = 'livrata'
  and (
    (v.pret_lei_kg = 0 and c.order_kind in ('cadou', 'consum_propriu') and c.pret_per_kg = 0)
    or (v.id = '43fd6866-822c-4296-b375-ee4bfb3c6c21' and v.data = '2026-07-27' and v.cantitate_kg = 10 and v.pret_lei_kg = 3
        and c.id = 'fd2b9e70-9726-48fb-ac44-2e8fc30f2501' and c.pret_per_kg = 3)
    or (v.id = '91826b1b-f353-436c-8c24-af06623126c2' and v.data = '2026-11-24' and v.cantitate_kg = 11.5 and v.pret_lei_kg = 5
        and c.id = '86d64009-65e7-4799-b6ad-b0dfb8858b00' and c.pret_per_kg = 5)
  );

-- PREVIZUALIZARE A: ce vânzări trec la 30 lei/kg (prima rulare: 34 de rânduri, 417,25 kg; a doua: niciunul).
-- Rândul cu status_plata „neplatit” rămâne neplătit: după corectură apare la „de încasat” (75 lei).
select x.data, x.cantitate_kg as kg, x.pret_vechi as pret_inainte, 30 as pret_dupa, x.fel_vechi as fel_inainte,
       'manual' as fel_dupa, x.status_plata,
       round(x.cantitate_kg * (30 - x.pret_vechi), 2) as lei_in_plus,
       case when x.status_plata ilike 'ne%' then 'rămâne neplătit: de încasat' end as nota
from _c38_vanzari x
order by x.data;

update public.comenzi c
set pret_per_kg = 30,
    order_kind = 'manual'
from _c38_vanzari x
where c.id = x.comanda_id
  and c.tenant_id = (select tenant_id from _c38)
  and c.status = 'livrata'
  and c.pret_per_kg = x.pret_vechi;

update public.vanzari v
set pret_lei_kg = 30
from _c38_vanzari x
where v.id = x.id
  and v.tenant_id = (select tenant_id from _c38)
  and v.pret_lei_kg = x.pret_vechi;


-- =====================================================================================================================
-- B. CULEGĂTORI ȘI MANOPERĂ
-- 2.12.2026: Alex (5488ab43-…, 47 de recoltări, 691,91 kg) și Andrei (4bbca17e-…, 19, 185,10 kg) au tarif 0; Paula are
-- o recoltare cu tarif 0 (16,36 kg). Total 67 de recoltări, 893,37 kg → 4.466,85 lei de manoperă în plus.
-- Munca din recoltări: 7.900,30 → 12.367,15 lei. Rândurile „Manoperă cules”: 22, 5.868,25 lei → 12.367,15 lei.
-- =====================================================================================================================

-- PREVIZUALIZARE B1: culegătorii fără tarif și recoltările lor cu tarif 0.
select cu.nume_prenume, cu.tarif_lei_kg as tarif_inainte, 5 as tarif_dupa,
       count(r.id) filter (where coalesce(r.pret_lei_pe_kg_snapshot, 0) = 0) as recoltari_tarif_0,
       sum(coalesce(r.kg_cal1, 0) + coalesce(r.kg_cal2, 0)) filter (where coalesce(r.pret_lei_pe_kg_snapshot, 0) = 0) as kg_tarif_0
from public.culegatori cu
left join public.recoltari r on r.culegator_id = cu.id and r.tenant_id = cu.tenant_id
where cu.tenant_id = (select tenant_id from _c38)
group by cu.id, cu.nume_prenume, cu.tarif_lei_kg
having coalesce(cu.tarif_lei_kg, 0) = 0
    or count(r.id) filter (where coalesce(r.pret_lei_pe_kg_snapshot, 0) = 0) > 0
order by cu.nume_prenume;

-- PREVIZUALIZARE B2: rândul de 185 lei din 14.10 (de verificat de Andrei). Recoltările din 13.10 au fost salvate pe
-- 14.10 (atunci s-a creat rândul: 37 kg × 5), apoi mutate pe 13.10 direct în bază. Rândul se mută pe 13.10, la suma
-- zilei (50,5 kg × 5 = 252,50 lei). Nu se șterge nimic.
select c.id, c.data as data_inainte, date '2026-10-13' as data_dupa, c.suma_lei as suma_inainte, 252.50 as suma_dupa,
       c.descriere, 'de verificat de Andrei' as nota,
       (select count(*) from public.recoltari r where r.tenant_id = c.tenant_id and r.data = c.data) as recoltari_in_14_10
from public.cheltuieli_diverse c
where c.tenant_id = (select tenant_id from _c38)
  and c.id = '1122c24f-5fee-4a05-9aef-dfeb0b657a02';

update public.culegatori
set tarif_lei_kg = 5
where tenant_id = (select tenant_id from _c38)
  and id in ('5488ab43-e7d8-46d0-bb36-3aa2c857bfa9', '4bbca17e-cdb1-4999-9a89-1a66eae8f451')
  and coalesce(tarif_lei_kg, 0) = 0;

-- Rândul de 185 lei se mută ÎNAINTEA recoltărilor: dacă triggerul §2 e aplicat, sincronizarea zilei 13.10 îl găsește
-- și îl folosește, în loc să creeze un al doilea rând.
update public.cheltuieli_diverse
set data = date '2026-10-13',
    suma_lei = 252.50
where tenant_id = (select tenant_id from _c38)
  and id = '1122c24f-5fee-4a05-9aef-dfeb0b657a02'
  and data = date '2026-10-14'
  and suma_lei = 185
  and categorie = 'Manoperă cules'
  and descriere like '[AUTO_MANOPERA]%'
  and not exists (
    select 1 from public.recoltari r
    where r.tenant_id = (select tenant_id from _c38) and r.data = date '2026-10-14'
  );

update public.recoltari
set pret_lei_pe_kg_snapshot = 5,
    valoare_munca_lei = round(((coalesce(kg_cal1, 0) + coalesce(kg_cal2, 0)) * 5)::numeric, 2)
where tenant_id = (select tenant_id from _c38)
  and data between (select de from _c38) and (select pana from _c38)
  and coalesce(pret_lei_pe_kg_snapshot, 0) = 0;

-- PREVIZUALIZARE B3: manopera pe zi, după tarife (rândul existent → suma nouă; fără rând = se inserează).
select z.data, z.munca as suma_dupa, c.suma as suma_inainte, c.n as randuri_existente,
       case when c.n is null then 'se inserează' when c.suma <> z.munca then 'se actualizează' else 'neschimbat' end as ce
from (
  select r.data, round(sum(coalesce(r.valoare_munca_lei, 0))::numeric, 2) as munca
  from public.recoltari r
  where r.tenant_id = (select tenant_id from _c38) and r.data between (select de from _c38) and (select pana from _c38)
  group by r.data
) z
left join (
  select data, count(*) as n, sum(suma_lei) as suma
  from public.cheltuieli_diverse
  where tenant_id = (select tenant_id from _c38) and categorie = 'Manoperă cules' and descriere like '[AUTO_MANOPERA]%'
  group by data
) c on c.data = z.data
order by z.data;

-- Manopera pe zi, cu regula din §2: o zi cu muncă > 0 are exact un rând „Manoperă cules” cu suma muncii.
-- Scriptul nu șterge rânduri de manoperă: dacă o zi are două rânduri automate sau un rând automat fără recoltări,
-- se oprește (2.12.2026: niciun caz, după mutarea rândului din 14.10).
do $$
declare
  v_t uuid := (select tenant_id from _c38);
  v_de date := (select de from _c38);
  v_pana date := (select pana from _c38);
  v_are_functia boolean := to_regprocedure('public.manopera_sincronizeaza_zi(uuid,date)') is not null;
  z record;
  v_suma numeric;
  v_kg numeric;
  v_culegatori integer;
  v_pastrat uuid;
  v_descriere text;
begin
  if exists (
    select 1 from public.cheltuieli_diverse c
    where c.tenant_id = v_t and c.data between v_de and v_pana
      and c.categorie = 'Manoperă cules' and c.descriere like '[AUTO_MANOPERA]%'
    group by c.data having count(*) > 1
  ) then
    raise exception 'Blocul B: o zi are mai multe rânduri [AUTO_MANOPERA]. Scriptul nu le șterge; verifică-le întâi. Nimic nu s-a schimbat.';
  end if;

  if exists (
    select 1 from public.cheltuieli_diverse c
    where c.tenant_id = v_t and c.data between v_de and v_pana
      and c.categorie = 'Manoperă cules' and c.descriere like '[AUTO_MANOPERA]%'
      and not exists (select 1 from public.recoltari r where r.tenant_id = v_t and r.data = c.data)
  ) then
    raise exception 'Blocul B: un rând [AUTO_MANOPERA] e pe o zi fără recoltări. Scriptul nu îl șterge; verifică-l întâi. Nimic nu s-a schimbat.';
  end if;

  for z in
    select distinct r.data from public.recoltari r
    where r.tenant_id = v_t and r.data between v_de and v_pana
    order by r.data
  loop
    if v_are_functia then
      perform public.manopera_sincronizeaza_zi(v_t, z.data);
      continue;
    end if;

    select coalesce(round(sum(coalesce(r.valoare_munca_lei, 0))::numeric, 2), 0),
           coalesce(round(sum(coalesce(r.kg_cal1, 0) + coalesce(r.kg_cal2, 0))::numeric, 2), 0),
           count(distinct r.culegator_id)
    into v_suma, v_kg, v_culegatori
    from public.recoltari r
    where r.tenant_id = v_t and r.data = z.data;

    if v_suma <= 0 then
      continue;
    end if;

    v_descriere := format(
      '[AUTO_MANOPERA] Manoperă cules %s - %s culegători, %s kg total',
      to_char(z.data, 'DD.MM.YYYY'), v_culegatori, to_char(v_kg, 'FM999999990.00')
    );

    select c.id into v_pastrat
    from public.cheltuieli_diverse c
    where c.tenant_id = v_t and c.data = z.data
      and c.categorie = 'Manoperă cules' and c.descriere like '[AUTO_MANOPERA]%'
    order by c.created_at
    limit 1;

    if v_pastrat is not null then
      update public.cheltuieli_diverse
      set suma_lei = v_suma, descriere = v_descriere, is_auto_generated = true
      where id = v_pastrat and tenant_id = v_t
        and (suma_lei is distinct from v_suma or descriere is distinct from v_descriere or is_auto_generated is not true);
    else
      insert into public.cheltuieli_diverse (
        tenant_id, id_cheltuiala, data, categorie, descriere, suma_lei, client_sync_id, sync_status, is_auto_generated
      )
      values (
        v_t, public.generate_business_id('CH'), z.data, 'Manoperă cules', v_descriere, v_suma,
        md5('38-corecturi:B:manopera:' || to_char(z.data, 'YYYY-MM-DD'))::uuid, 'synced', true
      )
      on conflict (client_sync_id) do nothing;
    end if;
  end loop;
end;
$$;


-- =====================================================================================================================
-- C. COMBUSTIBIL
-- 2.12.2026: 6 rânduri „Combustibil și energie”, 3.100 lei (29.03 300, 09.04 700, 13.07 700 și 500, 30.07 700 și
-- 200). Se înlocuiesc cu câte o cheltuială pe lună, pe ziua 1 (ian–mai 700, iun 1.500, iul 2.500, aug 1.500,
-- sep 2.500, oct 1.500, noi 700, dec 700 = 14.400 lei) + „Benzină utilaje (sezon)” 1.000 lei pe 31.07.
-- =====================================================================================================================

create temp table _c38_combustibil_vechi on commit drop as
select * from (values
  ('567e72db-945d-415e-98f6-607ee8c3e5e1'::uuid, date '2026-03-29', 300.00),
  ('1436aa85-4b33-4e22-8f54-9bcab78c5975'::uuid, date '2026-04-09', 700.00),
  ('e96008d1-b480-482f-a07b-03cbbe11c75a'::uuid, date '2026-07-13', 700.00),
  ('1f1c9def-a4b8-409e-9a9a-b5f8a9bddbc8'::uuid, date '2026-07-13', 500.00),
  ('6faf0c16-0e02-4214-b135-4d41d0334ea4'::uuid, date '2026-07-30', 700.00),
  ('64680eb7-7f5b-42e7-82c1-3d6bcc26873c'::uuid, date '2026-07-30', 200.00)
) as t(id, data, suma);

-- PREVIZUALIZARE C: rândurile vechi care se șterg (prima rulare: 6 rânduri, 3.100 lei; a doua: niciunul).
select c.id, c.data, c.categorie, c.suma_lei, c.descriere, 'se șterge, înlocuit de lunile noi' as ce
from public.cheltuieli_diverse c
join _c38_combustibil_vechi v on v.id = c.id and v.data = c.data and v.suma = c.suma_lei
where c.tenant_id = (select tenant_id from _c38) and c.categorie = 'Combustibil și energie'
order by c.data;

delete from public.cheltuieli_diverse c
using _c38_combustibil_vechi v
where c.id = v.id
  and c.data = v.data
  and c.suma_lei = v.suma
  and c.categorie = 'Combustibil și energie'
  and c.tenant_id = (select tenant_id from _c38);


-- =====================================================================================================================
-- Rândurile noi din C, D, E, F (cheltuieli), cu cheia fixă. Inserate o singură dată, mai jos.
-- =====================================================================================================================

create temp table _c38_noi (cheie text primary key, data date, categorie text, furnizor text, descriere text, suma numeric(12, 2)) on commit drop;

insert into _c38_noi (cheie, data, categorie, furnizor, descriere, suma) values
  -- C. Combustibil pe luni + benzina utilajelor
  ('C:2026-01', '2026-01-01', 'Combustibil și energie', null, 'Combustibil ianuarie 2026', 700.00),
  ('C:2026-02', '2026-02-01', 'Combustibil și energie', null, 'Combustibil februarie 2026', 700.00),
  ('C:2026-03', '2026-03-01', 'Combustibil și energie', null, 'Combustibil martie 2026', 700.00),
  ('C:2026-04', '2026-04-01', 'Combustibil și energie', null, 'Combustibil aprilie 2026', 700.00),
  ('C:2026-05', '2026-05-01', 'Combustibil și energie', null, 'Combustibil mai 2026', 700.00),
  ('C:2026-06', '2026-06-01', 'Combustibil și energie', null, 'Combustibil iunie 2026', 1500.00),
  ('C:2026-07', '2026-07-01', 'Combustibil și energie', null, 'Combustibil iulie 2026', 2500.00),
  ('C:2026-08', '2026-08-01', 'Combustibil și energie', null, 'Combustibil august 2026', 1500.00),
  ('C:2026-09', '2026-09-01', 'Combustibil și energie', null, 'Combustibil septembrie 2026', 2500.00),
  ('C:2026-10', '2026-10-01', 'Combustibil și energie', null, 'Combustibil octombrie 2026', 1500.00),
  ('C:2026-11', '2026-11-01', 'Combustibil și energie', null, 'Combustibil noiembrie 2026', 700.00),
  ('C:2026-12', '2026-12-01', 'Combustibil și energie', null, 'Combustibil decembrie 2026', 700.00),
  ('C:benzina-utilaje', '2026-07-31', 'Combustibil și energie', null, 'Benzină utilaje (sezon)', 1000.00),
  -- D. Ambalaje (a doua și a treia comandă de caserole)
  ('D:2026-08-19', '2026-08-19', 'Ambalaje', 'PracticOnline', 'Caserole 500 g LarPlast, 3 × 600 buc', 912.07),
  ('D:2026-09-23', '2026-09-23', 'Ambalaje', 'PracticOnline', 'Caserole 500 g LarPlast, 3 × 600 buc', 912.07),
  -- E. Inputuri lipsă
  ('E:2026-03-20:ecoplant-burdujeni', '2026-03-20', 'Tratamente fitosanitare', 'Ecoplant Burdujeni', 'Tratamente fitosanitare', 60.00),
  ('E:2026-05-01:elareducere', '2026-05-01', 'Consumabile', 'elaReducere', 'Dopuri picurare', 42.99),
  ('E:2026-05-08:fitosan-verde', '2026-05-08', 'Tratamente fitosanitare', 'Fitosan Verde Zvoriștea', 'Tratamente fitosanitare', 58.00),
  ('E:2026-07-27:agronor', '2026-07-27', 'Tratamente fitosanitare', 'Agronor', 'Tratamente fitosanitare', 2710.00),
  ('E:2026-08-27:verdon-karate', '2026-08-27', 'Tratamente fitosanitare', 'Verdon', 'Karate Zeon', 45.99),
  ('E:2026-08-27:verdon-guma', '2026-08-27', 'Consumabile', 'Verdon', 'Gumă de legat', 183.95),
  ('E:2026-08-27:verdon-transport', '2026-08-27', 'Consumabile', 'Verdon', 'Transport comandă Verdon', 32.99),
  ('E:2026-09-25:ecoplant-dumbraveni', '2026-09-25', 'Tratamente fitosanitare', 'Ecoplant Dumbrăveni', 'Tratamente fitosanitare', 199.00),
  -- F. Estimări Andrei
  ('F:tratamente-cash', '2026-06-30', 'Tratamente fitosanitare', null, 'estimare: tratamente fitosanitare plătite cash', 1000.00),
  ('F:curent:2026-01', '2026-01-01', 'Curent', null, 'estimare: curent ianuarie 2026 (1.000 lei/an)', 83.33),
  ('F:curent:2026-02', '2026-02-01', 'Curent', null, 'estimare: curent februarie 2026 (1.000 lei/an)', 83.33),
  ('F:curent:2026-03', '2026-03-01', 'Curent', null, 'estimare: curent martie 2026 (1.000 lei/an)', 83.33),
  ('F:curent:2026-04', '2026-04-01', 'Curent', null, 'estimare: curent aprilie 2026 (1.000 lei/an)', 83.33),
  ('F:curent:2026-05', '2026-05-01', 'Curent', null, 'estimare: curent mai 2026 (1.000 lei/an)', 83.33),
  ('F:curent:2026-06', '2026-06-01', 'Curent', null, 'estimare: curent iunie 2026 (1.000 lei/an)', 83.33),
  ('F:curent:2026-07', '2026-07-01', 'Curent', null, 'estimare: curent iulie 2026 (1.000 lei/an)', 83.33),
  ('F:curent:2026-08', '2026-08-01', 'Curent', null, 'estimare: curent august 2026 (1.000 lei/an)', 83.33),
  ('F:curent:2026-09', '2026-09-01', 'Curent', null, 'estimare: curent septembrie 2026 (1.000 lei/an)', 83.33),
  ('F:curent:2026-10', '2026-10-01', 'Curent', null, 'estimare: curent octombrie 2026 (1.000 lei/an)', 83.33),
  ('F:curent:2026-11', '2026-11-01', 'Curent', null, 'estimare: curent noiembrie 2026 (1.000 lei/an)', 83.33),
  ('F:curent:2026-12', '2026-12-01', 'Curent', null, 'estimare: curent decembrie 2026 (1.000 lei/an)', 83.37),
  ('F:munca-suplimentara', '2026-08-31', 'Forță de muncă', null, 'estimare: muncă suplimentară (cosit etc.)', 500.00),
  ('F:delniwa:siminel', '2026-11-30', 'Forță de muncă', 'Siminel', 'estimare: desființare parte Delniwa, lucru manual', 200.00),
  ('F:delniwa:arat', '2026-11-30', 'Lucrări mecanizate', null, 'estimare: desființare parte Delniwa, arat', 250.00),
  ('F:delniwa:discuit', '2026-11-30', 'Lucrări mecanizate', null, 'estimare: desființare parte Delniwa, discuit', 200.00);

-- PREVIZUALIZARE C–F (inserări): ce se adaugă (prima rulare: 40 de rânduri, 23.707,06 lei = combustibil 15.400 + ambalaje
-- 1.824,14 + inputuri 3.332,92 + estimări 3.150; a doua: niciunul).
select n.cheie, n.data, n.categorie, n.furnizor, n.descriere, n.suma
from _c38_noi n
where not exists (
  select 1 from public.cheltuieli_diverse c where c.client_sync_id = md5('38-corecturi:' || n.cheie)::uuid
)
order by n.cheie;


-- =====================================================================================================================
-- D. AMBALAJE (rândul existent): a1ecc4af-… 13.07.2026, 1.000 lei, fără furnizor → 912,07 lei, PracticOnline.
-- E. Biliciuc: b29e9bd3-… 15.03.2026, Fertilizanți, 1.305 lei → 1.530 lei (suma din bancă).
-- G. Reclasificări: fdadf3da-… 15.04 „Fusilade / Chorus” 35 lei și 8f885e10-… 16.03 „Cupru” 50 lei,
--    Fertilizanți → Tratamente fitosanitare.
-- =====================================================================================================================

-- PREVIZUALIZARE D / E / G: rândurile existente care se modifică (a doua rulare: niciunul, valoarea veche nu mai e).
select c.id, c.data, c.categorie, c.suma_lei, c.furnizor, c.descriere,
       case c.id
         when 'a1ecc4af-a386-4d2c-bfdf-1d1092760159' then 'D: 912,07 lei, PracticOnline, Caserole 500 g LarPlast, 3 × 600 buc'
         when 'b29e9bd3-2c9e-440c-b2c3-23dd6966539b' then 'E: 1.530 lei (suma din bancă)'
         else 'G: → Tratamente fitosanitare'
       end as dupa
from public.cheltuieli_diverse c
where c.tenant_id = (select tenant_id from _c38)
  and (
    (c.id = 'a1ecc4af-a386-4d2c-bfdf-1d1092760159' and c.data = '2026-07-13' and c.categorie = 'Ambalaje' and c.suma_lei = 1000)
    or (c.id = 'b29e9bd3-2c9e-440c-b2c3-23dd6966539b' and c.data = '2026-03-15' and c.categorie = 'Fertilizanți' and c.suma_lei = 1305)
    or (c.id = 'fdadf3da-240c-4dc2-8811-62b51745a182' and c.data = '2026-04-15' and c.categorie = 'Fertilizanți' and c.suma_lei = 35)
    or (c.id = '8f885e10-983f-48e7-a472-236f452c1624' and c.data = '2026-03-16' and c.categorie = 'Fertilizanți' and c.suma_lei = 50)
  )
order by c.data;

update public.cheltuieli_diverse
set suma_lei = 912.07,
    furnizor = 'PracticOnline',
    descriere = 'Caserole 500 g LarPlast, 3 × 600 buc'
where tenant_id = (select tenant_id from _c38)
  and id = 'a1ecc4af-a386-4d2c-bfdf-1d1092760159'
  and data = date '2026-07-13'
  and categorie = 'Ambalaje'
  and suma_lei = 1000;

update public.cheltuieli_diverse
set suma_lei = 1530
where tenant_id = (select tenant_id from _c38)
  and id = 'b29e9bd3-2c9e-440c-b2c3-23dd6966539b'
  and data = date '2026-03-15'
  and categorie = 'Fertilizanți'
  and suma_lei = 1305;

update public.cheltuieli_diverse
set categorie = 'Tratamente fitosanitare'
where tenant_id = (select tenant_id from _c38)
  and (
    (id = 'fdadf3da-240c-4dc2-8811-62b51745a182' and data = date '2026-04-15' and suma_lei = 35)
    or (id = '8f885e10-983f-48e7-a472-236f452c1624' and data = date '2026-03-16' and suma_lei = 50)
  )
  and categorie = 'Fertilizanți';

-- Inserările C, D, E, F.
insert into public.cheltuieli_diverse (tenant_id, id_cheltuiala, data, categorie, furnizor, descriere, suma_lei, client_sync_id, sync_status)
select (select tenant_id from _c38), public.generate_business_id('CH'), n.data, n.categorie, n.furnizor, n.descriere, n.suma,
       md5('38-corecturi:' || n.cheie)::uuid, 'synced'
from _c38_noi n
where not exists (
  select 1 from public.cheltuieli_diverse c where c.client_sync_id = md5('38-corecturi:' || n.cheie)::uuid
)
order by n.data, n.cheie
on conflict (client_sync_id) do nothing;

-- E. Plasa de umbrire la investiții (23.06.2026, SistemePicurare, 846,70 lei).
-- PREVIZUALIZARE E (investiții): rândul care se adaugă (a doua rulare: niciunul).
select date '2026-06-23' as data, 'Spalier și plase' as categorie, 'SistemePicurare' as furnizor,
       'Plasă de umbrire 5 × 2,5 × 50 m' as descriere, 846.70 as suma_lei
where not exists (
  select 1 from public.investitii i
  where i.tenant_id = (select tenant_id from _c38)
    and i.client_sync_id = md5('38-corecturi:E:2026-06-23:plasa-umbrire')::uuid
);

insert into public.investitii (tenant_id, id_investitie, data, categorie, furnizor, descriere, suma_lei, client_sync_id)
select (select tenant_id from _c38), public.generate_business_id('INV'), date '2026-06-23', 'Spalier și plase', 'SistemePicurare',
       'Plasă de umbrire 5 × 2,5 × 50 m', 846.70, md5('38-corecturi:E:2026-06-23:plasa-umbrire')::uuid
where not exists (
  select 1 from public.investitii i
  where i.tenant_id = (select tenant_id from _c38)
    and i.client_sync_id = md5('38-corecturi:E:2026-06-23:plasa-umbrire')::uuid
);


-- =====================================================================================================================
-- CONTROALE FINALE (sezonul 2026, ferma Zmeurel). Dacă unul nu iese: excepție cu tabelul diferențelor, iar
-- tranzacția se anulează în întregime.
-- =====================================================================================================================

create temp table _c38_controale on commit drop as
with
  t as (select tenant_id, de, pana from _c38),
  v as (
    select round(sum(cantitate_kg * pret_lei_kg)::numeric, 2) as lei, round(sum(cantitate_kg)::numeric, 2) as kg
    from public.vanzari where tenant_id = (select tenant_id from t) and data between (select de from t) and (select pana from t)
  ),
  ch as (
    select categorie, suma_lei from public.cheltuieli_diverse
    where tenant_id = (select tenant_id from t) and data between (select de from t) and (select pana from t)
  ),
  inv as (
    select round(coalesce(sum(suma_lei), 0)::numeric, 2) as lei from public.investitii
    where tenant_id = (select tenant_id from t) and data between (select de from t) and (select pana from t)
  ),
  rec as (
    select round(coalesce(sum(valoare_munca_lei), 0)::numeric, 2) as munca,
           count(*) filter (where coalesce(pret_lei_pe_kg_snapshot, 0) = 0) as fara_tarif
    from public.recoltari where tenant_id = (select tenant_id from t) and data between (select de from t) and (select pana from t)
  ),
  totaluri as (
    select
      (select lei from v) as venituri,
      (select kg from v) as kg_vandute,
      (select round(coalesce(sum(suma_lei), 0)::numeric, 2) from ch) as cheltuieli,
      (select lei from inv) as investitii,
      (select round(coalesce(sum(suma_lei), 0)::numeric, 2) from ch where categorie = 'Tratamente fitosanitare') as tratamente,
      (select round(coalesce(sum(suma_lei), 0)::numeric, 2) from ch where categorie = 'Fertilizanți') as fertilizanti,
      (select round(coalesce(sum(suma_lei), 0)::numeric, 2) from ch where categorie = 'Ambalaje') as ambalaje,
      (select round(coalesce(sum(suma_lei), 0)::numeric, 2) from ch where categorie = 'Combustibil și energie') as combustibil,
      (select round(coalesce(sum(suma_lei), 0)::numeric, 2) from ch where categorie = 'Manoperă cules') as manopera,
      (select munca from rec) as munca_recoltari,
      (select fara_tarif from rec) as recoltari_fara_tarif,
      (select count(*) from public.vanzari x join public.comenzi c on c.id = x.comanda_id
        where x.tenant_id = (select tenant_id from t) and x.data between (select de from t) and (select pana from t)
          and x.pret_lei_kg = 0 and c.order_kind in ('cadou', 'consum_propriu')) as vanzari_la_0
  )
select ordine, control, asteptat, obtinut, round((obtinut - asteptat)::numeric, 2) as diferenta
from totaluri,
lateral (values
  (1, 'Venituri (lei)', 74252.50::numeric, venituri),
  (2, 'Kg vândute', 2390.25::numeric, kg_vandute),
  (3, 'cheltuieli_diverse (lei)', 43811.28::numeric, cheltuieli),
  (4, 'investitii (lei)', 3091.70::numeric, investitii),
  (5, 'Total cheltuieli + investiții (lei)', 46902.98::numeric, cheltuieli + investitii),
  (6, 'Profit (lei)', 27349.52::numeric, venituri - cheltuieli - investitii),
  (7, 'Tratamente fitosanitare (lei)', 4322.99::numeric, tratamente),
  (8, 'Fertilizanți (lei)', 3533.00::numeric, fertilizanti),
  (9, 'Ambalaje (lei)', 2736.21::numeric, ambalaje),
  (10, 'Combustibil și energie (lei)', 15400.00::numeric, combustibil),
  (11, 'Manoperă cules (lei)', 12367.15::numeric, manopera),
  (12, 'Munca din recoltări (lei)', 12367.15::numeric, munca_recoltari),
  (13, 'Recoltări cu tarif 0', 0::numeric, recoltari_fara_tarif::numeric),
  (14, 'Vânzări la 0 lei pe Cadou / Consum propriu', 0::numeric, vanzari_la_0::numeric)
) as c(ordine, control, asteptat, obtinut);

do $$
declare
  v_gresite integer;
  v_tabel text;
begin
  select count(*) into v_gresite from _c38_controale where obtinut is distinct from asteptat;
  if v_gresite > 0 then
    select string_agg(format('%s | %s: așteptat %s, obținut %s, diferență %s', ordine, control, asteptat, coalesce(obtinut::text, 'nimic'), coalesce(diferenta::text, '—')), E'\n' order by ordine)
    into v_tabel
    from _c38_controale;
    raise exception E'Controalele nu ies (% din 14). Tranzacția se anulează, nimic nu rămâne scris.\n%', v_gresite, v_tabel;
  end if;
end;
$$;

-- Toate controalele au ieșit: tabelul lor rămâne rezultatul afișat.
select ordine, control, asteptat, obtinut, diferenta from _c38_controale order by ordine;

commit;
