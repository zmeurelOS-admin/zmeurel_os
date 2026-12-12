# Planul promptului 38-financiar — bani corecți

> **Notă (promptul 40):** migrările au primit versiuni noi, după `20261211100000`: `20261212100000_pret_obligatoriu`,
> `20261212110000_manopera_automata`, `20261212120000_cheltuieli_recurente`. Mai jos, planul le citează cu versiunile vechi
> (`20261202…`); `20261202100000_revoke_vanzari_butasi_plati` e altă migrare, deja aplicată.

Promptul: `docs/redesign/prompts/38-financiar.md`. Planul e scris pe 2.12.2026, **fără cod**. După aprobare: branch
`redesign/38-financiar` din `origin/main` (`4c0afe8`), commit + push după fiecare secțiune, fără merge în `main`.

Ordinea secțiunilor la implementare: §5 (categoriile, de care depind §3, §4, §6) → §1 → §2 → §3 → §4 → §6 → raport.

---

## 0. Ce am găsit în date (doar `SELECT`, ferma Zmeurel, nicio scriere)

Ca să explic cauzele, am rulat interogări **doar de citire** pe ferma `99485d6b-…`. Nicio scriere, nicio funcție
apelată. Rezultatele schimbă două lucruri din prompt, deci le pun primele.

### 0.1 Vânzările „fără preț” nu sunt un defect al livrării

Toate cele **395,75 kg** cu `pret_lei_kg = 0` vin din comenzi marcate în aplicație **Cadou** (165,50 kg, 20 de
comenzi) sau **Consum propriu** (230,25 kg, 12 comenzi). `set_comanda_delivered` copiază corect prețul comenzii (0,
cum cere felul comenzii). Nu există nicio comandă de vânzare (`order_kind = 'manual'`) cu preț 0, pe nicio fermă.

| Când au fost create | kg | Felul |
|---|---|---|
| iunie–octombrie, în aplicație, câte una (27.06, 30.06, 08.07, 12.07 …) | 118,81 | Cadou / Consum propriu |
| 21.11.2026: cinci comenzi din 24.09, trecute pe Cadou și livrate | 23,00 | Cadou |
| 22.11.2026: opt comenzi noi, datate 31.07–26.10 („agregat”) | 253,94 | Cadou / Consum propriu |

Cauza reală: în formularul de comandă, „Cadou” și „Consum propriu” sunt două plăci la fel de mari ca „Vânzare”, iar
„Consum propriu” scade stocul și închide comanda pe loc, fără livrare și fără preț. A fost drumul cel mai scurt pentru
a nota kilograme vândute fără să scrii prețul. Rapoartele le-au socotit apoi ca vânzări la 0 lei (kg vândute,
preț mediu), nu separat.

Cele două prețuri greșite (27.07, 10 kg la 3 lei; 24.11, 11,5 kg la 5 lei) sunt pe comenzi de vânzare și n-au avut
niciun avertisment.

Un singur rând din cele 395,75 kg e „neplătit” (Cadou, 2,5 kg): după corectură devine 75 lei de încasat (întrebarea 1).

### 0.2 De ce lipsesc zilele de manoperă

Mecanismul de azi: după ce RPC-ul recoltării reușește, **codul din browser** (`src/lib/supabase/queries/recoltari.ts`
→ `upsertManoperaCheltuiala`, `manopera-auto.ts`) caută rândul `[AUTO_MANOPERA]` al zilei și îl creează / actualizează /
șterge. Nu e trigger, nu e job. Patru cauze, toate verificate pe date:

| Cauza | Zilele |
|---|---|
| **a. Tarif 0.** Toate recoltările zilei sunt ale lui Alex / Andrei (tarif 0) sau rândul Paulei cu tarif 0 → suma 0 → codul nu creează nimic (sau șterge rândul) | tot iunie (16, 17, 20, 22, 23, 25, 26, 30), 2, 5, 12, 15, 16 iulie, 20 și 24 august, 2 septembrie, 1, 6, 16 octombrie |
| **b. Recoltări scrise direct în baza de date pe 22.11.2026**, nu prin aplicație (`created_at` = 22.11). Codul din browser n-a rulat | 15, 28, 31 iulie; 4, 7, 11, 14, 17, 20, 21, 24, 26 august; 7, 9 septembrie; 6, 9, 16, 26 octombrie |
| **c. Recoltări modificate direct pe 22.11.2026** (create în sezon, `updated_at` = 22.11). Fără resincronizare: zile fără rând (8, 14, 17 iulie, 31 august) și zile cu rândul rămas la suma veche (ex. 14.09: cheltuiala 365 lei, munca 264,90; 21.07: 242,50 față de 191) | vezi stânga |
| **d. Data schimbată fără resincronizare.** Recoltările din 13.10 au fost salvate pe 14.10 cu data 14.10 (atunci s-a creat cheltuiala de 185 lei = 37 kg × 5), apoi mutate pe 13.10 pe 22.11, direct în bază | 13.10 fără rând, 14.10 cu un rând orfan de 185 lei |

Defectul de fond: sincronizarea e un pas separat, după tranzacție, făcut de browser. Orice scriere pe altă cale
(script, import, editor SQL, chatul AI, seed-ul demo, o pană de rețea între RPC și sincronizare) lasă cheltuiala
greșită, iar eșecul e doar un avertisment. Pe 7.07 nu există nicio recoltare în bază (lista din prompt avea 7–8 iulie).

### 0.3 Controalele din §6 ies, cu o excepție

Am refăcut aritmetica pe datele de azi: venituri 61.822,50 + 11.872,50 + 270 + 287,50 = **74.252,50** ✓; recoltări
2.473,43 kg × 5 = **12.367,15** ✓ (toate celelalte recoltări au deja tarif 5); Tratamente 4.322,99 ✓, Fertilizanți
3.533,00 ✓ (Biliciuc rămâne la Fertilizanți), Ambalaje 2.736,21 ✓, Combustibil 15.400 ✓ (cu „Curent” separat);
investiții 2.245 + 846,70 = **3.091,70** ✓.

**Excepția:** dacă rândul de 185 lei din 14.10 rămâne „Manoperă cules”, `cheltuieli_diverse` = 43.996,28 (nu
43.811,28) și controlul face `ROLLBACK`. Propunerea mea e la întrebarea 2.

---

## §5 Categorii de cheltuieli (prima, pentru că de ea depind §3, §4, §6)

Azi (din 20.11.2026) sunt 8 categorii (`src/lib/financial/categories.ts`): Îngrășăminte, Tratamente, Manoperă,
Ambalaje, Motorină și curent, Reparații și consumabile, Taxe și servicii, Altele. Numele vechi rămân în bază și se
afișează prin `CHELTUIELI_LEGACY_MAP`. Nu există constrângere SQL pe `categorie`.

**Propunerea** (întrebarea 8):

- **„Motorină și curent” se împarte** în **„Combustibil”** (motorină, benzină pentru mașină și utilaje) și
  **„Curent”** (energie electrică, pompa de apă). Datele nu se ating: `Motorină și curent`, `Combustibil și energie`,
  `Motorina Transport`, `Transport`, `Transport și livrare` se afișează la „Combustibil”; `Electricitate` la „Curent”.
  Raportul anual are nevoie de ele separat (combustibilul pe comandă, pragul de rentabilitate).
- **Se adaugă „Lucrări mecanizate”**: arat, discuit, frezat, cosit cu utilajul, prestări cu tractorul.
- **Fără „Desființare plantație”**: e un eveniment rar; se scrie la „Lucrări mecanizate” / „Manoperă” cu descrierea
  „Desființare …”. Raportul îl găsește după descriere dacă vrem un rând separat mai târziu.
- **„Manoperă cules”** (rândul automat) rămâne mapat la „Manoperă” în liste, dar raportul anual îl citește separat
  (e costul variabil).

Fișierele:

- `src/lib/financial/categories.ts`: lista nouă (10 categorii), harta veche, `CATEGORII_CHELTUIELI_ACCEPTATE`
  (chatul AI primește singur numele noi), un helper `esteManoperaCules(categorieBrută)`;
- `src/components/cheltuieli/CategorieIcon.tsx`: iconițe pentru Combustibil, Curent, Lucrări mecanizate;
- `src/lib/ai/…`: doar dacă promptul chatului enumeră categoriile de mână (verific la implementare);
- teste: `src/lib/__tests__/financial-categories.test.ts` (nou sau extins: fiecare nume vechi ajunge unde trebuie,
  nimic nu ajunge la „Altele” din greșeală).

Migrare: niciuna. Risc: rândurile scrise după 20.11 cu „Motorină și curent” care sunt de fapt curent apar la
„Combustibil” (pe ferma Zmeurel nu există niciunul).

---

## §1 Validări de preț (comenzi, vânzare rapidă, „Din mesaj”)

Vânzările se creează **doar** din livrarea unei comenzi (`set_comanda_delivered`, inclusiv vânzarea rapidă), deci
regula se pune pe comandă.

### Ce fac

1. **Felul comenzii explicit.** În pasul „Cu ce preț?” (`ComandaDetaliiStep.tsx`, `PretChoice`): implicit „Vânzare”,
   cu prețul obligatoriu, mai mare ca 0. Plăcile „Cadou” / „Consum” dispar; sub preț rămâne un buton liniștit
   „Fără bani…”, care arată motivele: **„Gratuit / cadou”**, **„Consum propriu”**, **„Pierdere”**, fiecare cu o
   propoziție („Nu intră la venituri. Kilogramele se scad din stoc.”). Pe fișa comenzii și în listă, felul apare ca
   pastilă.
2. **„Pierdere”** e un fel nou de comandă (`order_kind = 'pierdere'`), care se închide pe loc ca „Consum propriu”
   (întrebarea 3).
3. **„Sigur?” la prețuri ciudate.** Sub prag sau peste prag, pasul arată un `Notice` cu „Sigur? 3 lei/kg e mult sub
   prețul standard (30 lei/kg).” și cere confirmarea („Da, e corect”) înainte de „Gratuit”. La fel în vânzarea
   rapidă și în „Din mesaj”. Pragurile: implicit relative la prețul standard al perioadei active (sub 50%, peste
   200%: la 30 lei → sub 15 și peste 60), cu valori fixe opționale în Setări → Preț standard (întrebarea 4). Merge și
   la fermele cu roșii sau castraveți, unde 10 lei/kg e preț normal.
4. **„Din mesaj”** (`ComenziDinMesajSheet.tsx`): prețul pornește din prețul negociat al clientului, altfel din cel
   extras din mesaj, altfel din **prețul standard** (azi pornește gol). E afișat și editabil înainte de „Salvează”,
   cu eticheta sursei („standard”, „din mesaj”, „negociat”) și cu „Sigur?” la prag.
5. **Paza în bază.** O comandă de vânzare nu mai poate avea preț 0, pe nicio cale (script, import, editor SQL):
   constrângere pe `comenzi`, cu excepția comenzilor venite din magazin (au fluxul lor și pot fi gratuite). Am verificat:
   azi nu există niciun rând care să o încalce.
6. **„X kg vândute fără preț”.** Card în Acasă (doar proprietarul, telefon și desktop, ca `NeincasatePeste30Acasa`)
   și rând în Bani și rapoarte: „12,5 kg vândute fără preț · Pune prețul”, care duce la `/vanzari?fara-pret=1`.
   Lista are două grupuri: **„Fără preț”** (vânzări la 0 lei pe comenzi de vânzare, rămase din trecut) și
   **„Gratuite”** (cadou / consum propriu / pierdere, cu motivul). Pe fiecare: **„Pune prețul”**, care trece vânzarea
   și comanda la prețul scris și comanda pe „Vânzare” (RPC nou, doar proprietarul). Așa Andrei își poate corecta
   singur și cele 395,75 kg, dacă nu vrea scriptul.
7. **Rapoartele** (`src/lib/rapoarte/raport.ts`): kilogramele gratuite / consum propriu / pierdere ies din „kg
   vândute” și din prețul mediu, și apar pe un rând separat („Date fără bani: 165,5 kg cadou · 230,25 kg consum
   propriu”).

### Fișierele

- noi: `src/lib/bani/pret-verificare.ts` (pragurile, verdictul `ok` / `sub` / `peste`, textul „Sigur?”),
  `src/lib/vanzari/fara-pret.ts` (ce e „fără preț” și ce e „gratuit”), `src/components/acasa/VanzariFaraPretAcasa.tsx`,
  `src/components/vanzari/PunePretul.tsx` (pasul din fișa vânzării), testele lor în `__tests__`;
- modificate: `src/components/comenzi/ComandaDetaliiStep.tsx`, `ComandaStepForm.tsx` (pierdere ca consum propriu,
  confirmarea la prag), `ComenziDesktop.tsx` și `useComandaFisa.tsx` (pastila felului), `src/lib/comenzi/display.ts`
  (`Pierdere`), `src/lib/supabase/queries/comenzi.ts` (`COMANDA_ORDER_KINDS`), `src/components/vanzari/VanzareRapidaForm.tsx`,
  `src/app/(dashboard)/comenzi/ComenziDinMesajSheet.tsx`, `src/lib/supabase/queries/vanzari.ts`
  (`corecteazaPretVanzare`, `comanda.order_kind` în select), `src/app/(dashboard)/vanzari/VanzariPageClient.tsx`,
  `src/components/vanzari/VanzariDesktop.tsx`, `useVanzareFisa.tsx`, `src/components/acasa/Acasa.tsx`,
  `AcasaDesktop.tsx`, `src/app/(dashboard)/rapoarte/RapoartePageClient.tsx`, `src/components/rapoarte/BaniDesktop.tsx`,
  `src/lib/rapoarte/raport.ts`, `src/lib/farm-settings.ts` + `src/lib/schema-features.ts` (coloanele de prag),
  `src/app/(dashboard)/settings/pret-standard/page.tsx` (sau componenta lui din `components/setari`),
  `src/lib/query-keys.ts`, `src/types/supabase.ts` (tipurile noi, scrise de mână ca până acum).

### Migrarea `supabase/migrations/20261202100000_pret_obligatoriu.sql`

```sql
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
```

`total` pe comandă îl recalculează `set_comenzi_tenant_and_audit` din cantitate × preț (verific la implementare
că o face și la UPDATE; altfel îl scriu în același `update`).

### Teste

- unitare: `pret-verificare` (relativ, fix, fără preț standard, granițele exacte), `fara-pret` (manual 0 = fără preț,
  cadou / consum / pierdere = gratuite, magazinul gratuit = gratuit), `PretChoice` (fără preț nu se poate „Gata”;
  „Fără bani…” arată cele trei motive; „Sigur?” la 3 lei), `ComenziDinMesajSheet` (prețul standard precompletat),
  `raport.ts` (kg gratuite în afara prețului mediu);
- e2e (demo nou din `/start`): comanda cu preț gol nu se salvează; 3 lei cere „Da, e corect”; „Pierdere” se închide
  pe loc; cardul din Acasă apare după o comandă „Cadou” doar în lista „Gratuite”, nu ca „fără preț”.

### Riscuri

- Comenzile de vânzare cu preț 0 făcute de o versiune veche a aplicației deschisă pe un telefon: baza le refuză cu un
  mesaj tehnic. Le traduc în aplicație („Scrie prețul sau alege «Fără bani»”).
- Constrângerea pică la migrare dacă între timp cineva creează o comandă de vânzare la 0 lei. Mesajul o spune; se
  corectează comanda și se rulează din nou.

---

## §2 Culegători și manopera automată

### Ce fac

1. **Tariful obligatoriu, mai mare ca 0**, în `CulegatorStepForm` și în „Culegător nou” din Recoltări
   (`RecoltareCulegatorNou`). Fără „Nu se plătește” (întrebarea 5). Doar în aplicație: o constrângere în bază ar bloca
   orice editare a culegătorilor vechi cu tarif 0 (Alex, Andrei), chiar și „Inactiv”.
2. **Culegătorii vechi cu tarif 0**: placa din Recoltări arată „fără tarif”; la alegere, pasul cere întâi tariful
   („Ce tarif are Alex?”), în pas, nu într-o foaie peste formular (regula kitului). Lista Culegători îi arată cu
   „Fără tarif · pune tariful”.
3. **Tarif schimbat → recoltările vechi.** După ce salvezi un tarif nou, dacă există recoltări ale culegătorului cu
   tarif 0, ecranul de reușită întreabă: „Aplic tariful nou și la cele 47 de recoltări vechi cu tarif 0? (691,91 kg ·
   +3.459,55 lei la manoperă)” → „Da, aplică” / „Nu”. RPC nou, care actualizează doar rândurile cu tarif 0 / gol ale
   acelui culegător. Recoltările cu alt tarif nu se ating (tariful din ziua culesului rămâne, regula din 21.11).
4. **Manopera automată mutată în bază.** Trigger pe `recoltari` (după INSERT / UPDATE / DELETE, pe instrucțiune, cu
   tabelele de tranziție), care cheamă `manopera_sincronizeaza_zi(fermă, zi)` pentru fiecare zi atinsă (ziua veche și
   cea nouă la mutare). Regula: suma `valoare_munca_lei` a zilei > 0 → **exact un** rând „Manoperă cules” cu acea sumă
   (cheia `auto_cheie = 'manopera:AAAA-LL-ZZ'`, index unic pe fermă + cheie); suma 0 sau nicio recoltare → rândul
   pleacă. Duplicatele automate ale zilei se șterg, rămâne unul. Rândurile vechi cu marcajul `[AUTO_MANOPERA]` sunt
   preluate (primesc cheia) prima dată când ziua lor se atinge. Totul în aceeași tranzacție cu recoltarea, deci
   idempotent și indiferent pe ce cale vine scrierea (aplicație, chat, script, import, seed-ul demo).
5. **Codul din browser** rămâne doar pentru o bază fără migrare: dacă coloana `auto_cheie` există (`schema-features`,
   grup nou `manoperaAutomata`), `recoltari.ts` nu mai cheamă `upsertManoperaCheltuiala`, iar avertismentul
   „sincronizarea a eșuat” dispare. Rândul automat rămâne nemodificabil din Cheltuieli (ca azi).
6. **Datele vechi**: nimic. Corectura e în scriptul §6.

### Fișierele

- noi: `src/lib/culegatori/tarif.ts` (validarea, textul întrebării, calculul „+X lei”), `src/lib/manopera/zi.ts`
  (regula zilei, aceeași ca SQL-ul, folosită de testul de paritate și de calitatea datelor din §4), testele lor;
- modificate: `src/components/culegatori/CulegatorStepForm.tsx`, `src/components/recoltari/RecoltareCulegatorStep.tsx`,
  `src/components/recoltari/RecoltareStepForm.tsx` (pasul „Ce tarif are …?”),
  `src/app/(dashboard)/culegatori/CulegatorPageClient.tsx` (+ desktopul lui, dacă are listă separată),
  `src/lib/supabase/queries/culegatori.ts` (`recoltariFaraTarif`, `aplicaTarifRecoltariFaraTarif`),
  `src/lib/supabase/queries/recoltari.ts`, `src/lib/supabase/queries/manopera-auto.ts` (doar comentariul: rezervă),
  `src/lib/schema-features.ts`, `src/lib/query-keys.ts` (invalidarea cheltuielilor după recoltare),
  `src/types/supabase.ts`.

### Migrarea `supabase/migrations/20261202110000_manopera_automata.sql`

```sql
-- Prompt 38-financiar §2: cheltuiala „Manoperă cules” se ține la zi în bază, printr-un trigger pe recoltări.
--
-- NEAPLICATĂ: o rulează Andrei. Aditivă: o coloană, un index, funcții și triggere. Nu atinge datele existente;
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

alter table public.cheltuieli_diverse add column if not exists auto_cheie text;

create unique index if not exists cheltuieli_diverse_auto_cheie_uq
  on public.cheltuieli_diverse (tenant_id, auto_cheie)
  where auto_cheie is not null;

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
  if not (public.is_tenant_owner(v_tenant) or public.operator_can_write('recoltari')) then
    raise exception 'forbidden_read_only' using errcode = '42501';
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
```

La implementare verific: că `sync_status = 'synced'` e o valoare permisă; că `set_tenant_id_from_owner` nu rescrie
`tenant_id` (îl lasă când e dat, am văzut deja); că ștergerea fermelor demo (`deleteTenantScopedData`,
`DEMO_ONLY_DELETE_ORDER`) nu se împiedică în trigger (la ștergerea recoltărilor, triggerul doar șterge rânduri
automate). Modulul pentru RPC: `recoltari` (ca politica RLS a cheltuielii automate); dacă tariful îl schimbă și cine
are doar „Culegători”, adaug `operator_can_write('culegatori')`.

### Teste

- unitare: `manopera/zi` (zi cu tarif 0 → nimic; mutarea unei recoltări → ambele zile; dubluri → unul), `tarif`
  (0, gol, negativ, „2,5”), formularul culegătorului (Salvează inactiv la 0), întrebarea după schimbarea tarifului
  (apare doar când există recoltări cu tarif 0), `recoltari.ts` (cu `manoperaAutomata` nu se mai cheamă sincronizarea
  din browser);
- triggerul SQL nu se poate testa local (nu avem bază locală, iar migrarea e neaplicată). După ce Andrei o aplică, îl
  verific în demo, prin interfață: recoltare nouă → rând; editare kg → suma nouă; mutare pe altă zi → rândul se mută;
  ștergere → rândul pleacă; culegător cu tarif 0 → niciun rând. Până atunci rămâne „netestat” în raport.

### Riscuri

- Recoltările scrise în masă într-o singură instrucțiune (seed-ul demo, scriptul §6) fac o sincronizare pe zi, nu pe
  rând (de aceea triggerul e pe instrucțiune).
- Dacă migrarea se aplică înaintea codului: triggerul și codul vechi din browser fac aceeași socoteală; codul vechi
  găsește rândul preluat și îl actualizează la aceeași sumă. Fără dubluri (indexul unic).

---

## §3 Cheltuieli recurente

### Propunerea: tabel nou + rânduri obișnuite în `cheltuieli_diverse`

Regula stă într-un tabel nou, `cheltuieli_recurente` (categoria, descrierea, furnizorul, anul, cele 12 valori). Lunile
generate sunt rânduri obișnuite în `cheltuieli_diverse`, cu `is_auto_generated = true`, `regula_recurenta_id` și
`auto_cheie = 'recurenta:<regula>:AAAA-LL'`. Rapoartele, exporturile și Cheltuielile le văd fără nicio schimbare.
Derivarea doar din tabelul existent (fără regulă salvată) n-ar permite „schimbă combustibilul din iulie în colo”.

### Ce fac

- În Cheltuieli (telefon și desktop), lângă „+ Cheltuială”: **„Cheltuială recurentă”** (`StepForm`, model Recoltări):
  1. categoria (plăci);
  2. descrierea și furnizorul;
  3. cum: **„Sumă pe lună”** (12 câmpuri, cu „La fel în lunile următoare” după ce scrii o lună) sau **„Sumă pe an,
     împărțită pe luni”** (1.000 lei → 83,33 × 11 + 83,37, totalul iese exact);
  4. anul (implicit cel curent) și rezumatul („12 cheltuieli, 14.400 lei în 2026”).
- La salvare se generează toate lunile anului cu sumă > 0, pe **ziua 1 a lunii** (întrebarea 7), cu cheie, deci
  „Salvează” apăsat de două ori nu dublează nimic.
- **Fiecare lună rămâne editabilă** în formularul obișnuit de cheltuială. Rândul arată „Recurentă · Combustibil”.
- **Modificarea regulii** (lista „Recurente”, sus în Cheltuieli): lunile încă la suma planificată se actualizează;
  lunile modificate de mână rămân („2 luni modificate de mână rămân cum sunt”). Calculul e o funcție pură, testată.
- **Ștergerea regulii** întreabă „Șterg și cele N luni generate?” (lunile modificate de mână rămân).
- Doar proprietarul (ca restul banilor).

### Fișierele

- noi: `src/lib/cheltuieli/recurente.ts` (planul lunilor, împărțirea anuală, diferența față de ce există),
  `src/lib/supabase/queries/cheltuieli-recurente.ts`, `src/components/cheltuieli/CheltuialaRecurentaForm.tsx`,
  `src/components/cheltuieli/RecurenteLista.tsx`, testele lor;
- modificate: `src/app/(dashboard)/cheltuieli/CheltuieliPageClient.tsx`, `src/components/cheltuieli/CheltuieliDesktop.tsx`,
  `src/components/cheltuieli/CheltuialaStepForm.tsx` (eticheta „Recurentă”), `src/lib/query-keys.ts`,
  `src/lib/schema-features.ts`, `src/lib/tenant/destructive-cleanup.ts` (tabelul nou în ștergerea fermei, dacă nu
  pleacă în cascadă), `scripts/kit-rules.mjs` (nimic, folderele sunt deja verificate), `src/types/supabase.ts`.

### Migrarea `supabase/migrations/20261202120000_cheltuieli_recurente.sql`

```sql
-- Prompt 38-financiar §3: cheltuieli recurente (combustibil pe luni, curent pe an împărțit pe luni).
--
-- NEAPLICATĂ: o rulează Andrei. Aditivă: un tabel nou, două coloane noi, politici pe tabelul nou.
-- Fără migrare, butonul „Cheltuială recurentă” nu apare.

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

grant select, insert, update, delete on public.cheltuieli_recurente to authenticated;

-- Legătura lunii generate cu regula. `auto_cheie` vine din 20261202110000; o adaug și aici,
-- ca migrarea să meargă și singură.
alter table public.cheltuieli_diverse
  add column if not exists regula_recurenta_id uuid
    references public.cheltuieli_recurente(id) on delete set null,
  add column if not exists auto_cheie text;
create unique index if not exists cheltuieli_diverse_auto_cheie_uq
  on public.cheltuieli_diverse (tenant_id, auto_cheie)
  where auto_cheie is not null;
create index if not exists cheltuieli_diverse_regula_recurenta_idx
  on public.cheltuieli_diverse (regula_recurenta_id)
  where regula_recurenta_id is not null;
```

(Politicile sunt pe un tabel nou, deci `create policy`; regula „`alter policy`, nu drop / create” o respect pe
tabelele existente: nu ating nicio politică existentă.)

### Teste

- unitare: `recurente` (700 × 5 + 1.500 + 2.500 …; 1.000/an → total exact; luna 0 nu se generează; modificarea
  regulii nu atinge luna editată de mână; a doua salvare cu aceeași cheie nu dublează), formularul (pașii, rezumatul);
- e2e în demo: regula de combustibil → 12 rânduri, o lună editată, regula schimbată → luna editată rămâne.

### Riscuri

- Lunile viitoare apar deja în Cheltuieli (ca „planificat”); Bani și rapoarte numără oricum doar până azi.
- O regulă pe alt an decât cel curent: permis (pentru corecturi), cu anul afișat clar.

---

## §4 Raportul financiar anual (Bani și rapoarte → Raport anual)

### Unde și ce

- Ruta nouă `/rapoarte/anual?an=2026` sau `?de=2026-03-01&pana=2026-11-30` (sezon). Intrarea: buton „Raport anual” în
  antetul Bani și rapoarte (telefon și desktop). Doar proprietarul (`vedeBanii`).
- Perioada: anul calendaristic (selector de an) sau „Sezon: de la … la …” (`CalendarSheet` pe telefon, câmpurile de
  dată din kitul de desktop).
- Telefon: o coloană cu secțiuni; desktop: `AppShell desktop="panou"`, componentele `--d-*`.

### Definițiile (întrebarea 6)

- **Venituri** = vânzările din perioadă (cantitate × preț), pe ziua vânzării, doar comenzile de vânzare. Încasat /
  de încasat apar dedesubt. Pentru Zmeurel 2026, după corecturi: 74.252,50 lei.
- **Cheltuieli** = `cheltuieli_diverse` din perioadă, pe categoriile din §5. **Investițiile** separat.
- **Profit din exploatare** = venituri − cheltuieli; **profit total** = profit din exploatare − investiții.
- **Kg recoltate** (recoltări), **kg vândute** (vânzări, fără gratuite), **preț mediu** = venituri / kg vândute,
  **cost/kg** = cheltuieli (+ investiții, la profitul total) / kg vândute, **profit/kg**, **marja** = profit / venituri.

### Secțiunile (aceleași în ecran și în PDF, pe 4 pagini)

1. **Indicatorii**: venituri, cheltuieli, profit, marjă, kg recoltate / vândute, preț mediu, cost/kg, profit/kg.
   Bannerul de calitate a datelor stă deasupra lor.
2. **Structura veniturilor „din 100 lei”**: din fiecare 100 lei încasați, cât merge la manoperă, combustibil,
   tratamente, îngrășăminte, ambalaje, celelalte, și cât rămâne profit (bară orizontală + tabel). Venituri pe
   prețuri (cele 3 prețuri cu cele mai multe kg + „alte”, de ex. 40 / 35 / 30 / alte), cu kg, lei și %. Pe tip de
   client (persoană / patiserie / magazin, din `clienti.tip`), doar dacă cel puțin 80% din venituri au clientul
   cu tip; altfel secțiunea spune „Prea puține vânzări au clientul cu tip”.
3. **Evoluția lunară și structura prețului pe kg**: grafic pe luni (venituri / cheltuieli / profit), apoi prețul
   mediu pe kg descompus: manoperă/kg, combustibil/kg, … , profit/kg. Cheltuielile pe categorii: lei, % din
   venituri, lei/kg vândut. **Fixe și variabile**: variabile = Manoperă cules + Ambalaje; contribuția pe kg = preț
   mediu − variabile/kg; **pragul de rentabilitate** = costuri fixe / contribuția pe kg (în kg și ca % din kg
   vândute). **Livrările**: comenzi livrate (de vânzare), zile de livrare, comanda medie în kg, % comenzi ≤ 3 kg,
   combustibil estimat pe comandă = combustibilul din lunile cu livrări / comenzile din acele luni.
4. **Recomandările**, generate din regulile de mai jos, cu impactul estimat în lei, în ordinea impactului.

Ton impersonal, pe limba fermierului: „Din fiecare 100 lei încasați, 17 lei au mers pe manopera de cules.”

### Calitatea datelor (banner, ecran și PDF)

Raportul spune ce lipsește, cu link spre locul unde se corectează:

- kg vândute fără preț (comenzi de vânzare la 0 lei) → `/vanzari?fara-pret=1`;
- kg date gratuit / consum propriu / pierdere peste 5% din kg vândute → aceeași listă, grupul „Gratuite” (poate fi
  corect, dar e semn de date greșite, cum a fost în 2026);
- prețuri sub / peste prag (§1);
- culegători activi fără tarif și recoltări cu tarif 0 → Culegători;
- zile cu recoltări fără rândul de manoperă, sau cu altă sumă decât munca din recoltări → Cheltuieli;
- luni cu livrări și fără combustibil → „Cheltuială recurentă”;
- nicio cheltuială la Curent în tot anul.

Fără probleme: „Datele sunt complete pentru perioada aleasă.” Cu probleme, indicatorii afectați au „date incomplete”.

### Regulile recomandărilor (propunere)

| # | Când | Recomandarea | Impactul estimat |
|---|---|---|---|
| R1 | comenzi ≤ 3 kg > 30% din comenzi | Zile fixe de livrare și taxă de livrare sub 3 kg | comenzi mici × combustibil pe comandă |
| R2 | > 50% din kg la cel mai mic preț din mix | Prețul de bază urcat la prețul următor din mix | jumătate din acele kg × diferența de preț |
| R3 | manopera de cules > 30% din venituri | Tariful pe kg și organizarea culesului revăzute | manopera − 30% din venituri |
| R4 | combustibil > 15% din venituri | Livrări grupate pe zone și zile | 30% din combustibil |
| R5 | marja < 20% sau kg vândute < 1,2 × pragul de rentabilitate | Costurile fixe revăzute înaintea sezonului următor | costurile fixe peste 80% din contribuția totală |
| R6 | de încasat > 5% din venituri | Banii de încasat strânși | suma de încasat |
| R7 | gratuite > 5% din kg vândute | Kilogramele date gratuit verificate | kg gratuite × preț mediu |
| R8 | orice problemă de calitate a datelor | Datele completate (prima recomandare) | kg fără preț × preț mediu + manopera lipsă |

Cel mult 5 recomandări, cele cu impactul cel mai mare; fiecare spune regula care a declanșat-o.

### PDF

Aceeași cale ca exportul de azi din Rapoarte: un document HTML (A4, 4 pagini, `page-break-after`), graficele în SVG,
deschis în fereastra de tipărire a browserului („Salvează ca PDF”). Fără bibliotecă nouă, fără schimbări în
`package.json` (întrebarea 13). Antetul: „Raport financiar · sezonul 2026 · <numele fermei>”.

### Fișierele

- noi:
  - `src/app/(dashboard)/rapoarte/anual/page.tsx`, `RaportAnualPageClient.tsx`, `loading.tsx`;
  - `src/lib/rapoarte/anual/`: `tipuri.ts`, `perioada.ts`, `indicatori.ts`, `venituri.ts` (luni, mix de prețuri, tip
    de client, din 100 lei), `cheltuieli.ts` (categorii, fixe / variabile, prag), `livrari.ts`, `calitate.ts`,
    `recomandari.ts`, `pdf.ts` (HTML-ul de tipărit), `__tests__/` (cu un set de date care reproduce cifrele lui
    Andrei: 74.252,50 / 46.902,98 / 27.349,52);
  - `src/lib/supabase/queries/raport-anual.ts` (vânzări cu felul comenzii și tipul clientului, comenzi livrate,
    recoltări, culegători, cheltuieli, investiții, pe perioadă);
  - `src/components/rapoarte/anual/`: `RaportAnual.tsx` (telefon), `RaportAnualDesktop.tsx`, `IndicatoriAnual.tsx`,
    `Din100Lei.tsx`, `GraficLunar.tsx`, `PretPeKg.tsx`, `CheltuieliCategorii.tsx`, `Livrari.tsx`, `CalitateDate.tsx`,
    `Recomandari.tsx`, `AlegePerioada.tsx`;
- modificate: `RapoartePageClient.tsx` și `BaniDesktop.tsx` (butonul), `src/lib/query-keys.ts`,
  `src/lib/navigatie/meniu.ts` (ruta activă „Bani și rapoarte” pe `/rapoarte/anual`), `scripts/kit-rules.mjs`
  (dacă `components/rapoarte/anual` nu e acoperit de folderul părinte), `e2e/smoke/…` (pagina nouă).

### Teste

- unitare pe fiecare fișier din `lib/rapoarte/anual` (inclusiv împărțirea la 0: fără vânzări, fără recoltări, fără
  livrări; luna fără combustibil; mixul cu un singur preț) și pe HTML-ul PDF (textul scăpat, cele 4 pagini);
- e2e smoke: pagina se deschide în demo la 360 și 1440 px, perioada se schimbă, „Descarcă PDF” deschide fereastra de
  tipărire (interceptată).

### Riscuri

- Volumul: e secțiunea cea mai mare. Dacă ajung la limita de utilizare, se oprește aici și raportul spune ce lipsește.
- Datele vechi fără corecturi vor arăta un raport plin de avertismente (intenționat).

---

## §6 Scriptul de corecturi pentru ferma Zmeurel (NU îl rulez)

Fișierul `docs/redesign/38-corecturi-zmeurel.sql`. Nu îl execut niciodată. Ca să-l scriu corect, rulez doar
`SELECT`-uri de citire pe ferma Zmeurel (întrebarea 12).

### Forma

- un singur `BEGIN; … COMMIT;`, totul filtrat pe `tenant_id = '99485d6b-f186-49db-a379-bb9a12d34968'` (o constantă
  într-un tabel temporar `_c38`, folosită peste tot);
- înaintea fiecărui bloc, un `SELECT` de previzualizare (ce se schimbă, înainte → după);
- rândurile existente se identifică după `id` (le am din citire) **și** după valoarea veche (data, suma, categoria),
  deci un rând schimbat între timp nu se atinge, iar a doua rulare nu mai găsește nimic de schimbat;
- inserările au `client_sync_id` fix (`md5('38-corecturi:<bloc>:<rând>')::uuid`) și `on conflict do nothing` /
  `where not exists`, deci a doua rulare nu dublează nimic;
- la final, un bloc `DO` calculează controalele; dacă unul nu iese, `raise exception` cu diferența, iar tranzacția se
  anulează (în editorul SQL, o excepție anulează tot; scriu asta în antet). Înainte de excepție, un `SELECT` cu
  tabelul controalelor (așteptat / obținut / diferență), ca Andrei să vadă exact ce nu iese.

### Blocurile

- **A. Venituri**: cele 32 de vânzări la 0 lei (395,75 kg) și cele două greșite (3 și 5 lei) → 30 lei/kg; comenzile
  legate → `pret_per_kg = 30`, `order_kind = 'manual'` (întrebarea 1), `total` recalculat. Garda comenzilor livrate
  rămâne activă: scriptul pune `set local zmeurel.permite_corectura_pret = 'on'`, flag pe care garda îl respectă
  după migrarea §1 (decizia 11). Scriptul verifică la început că garda cunoaște flagul și se oprește cu „Rulează
  întâi migrarea 20261202100000” dacă nu. Control: 74.252,50 lei, 2.390,25 kg.
- **B. Culegători și manoperă**: Alex și Andrei → 5 lei/kg; recoltările cu tarif 0 / gol (67 de rânduri, 893,37 kg) →
  5, `valoare_munca_lei = kg × 5`. Apoi manopera pe zi, cu aceeași regulă ca triggerul (rândurile automate
  existente actualizate, cele lipsă inserate, cheia `auto_cheie` doar dacă există coloana). Rândul de 185 lei din
  14.10: întrebarea 2. Dacă migrarea §2 e deja aplicată, triggerul face singur partea de manoperă, iar blocul găsește
  totul corect și nu mai schimbă nimic. Control: 12.367,15 = suma „Manoperă cules”.
- **C. Combustibil**: previzualizarea celor 6 rânduri vechi (3.100 lei), apoi ștergerea lor (doar aici, cum cere
  promptul) și inserarea celor 12 luni „Combustibil și energie” (700 / 1.500 / 2.500 …, total 14.400) + „Benzină
  utilaje (sezon)” 1.000 lei.
- **D. Ambalaje**: 13.07, 1.000 → 912,07 lei, furnizor PracticOnline, descrierea „Caserole 500 g LarPlast, 3 × 600
  buc”; plus 19.08 și 23.09 cu aceeași sumă.
- **E. Inputuri lipsă**: cele 8 cheltuieli din prompt + plasa de umbrire la `investitii` (categoria „Spalier și
  plase”) + Biliciuc 1.305 → 1.530 lei.
- **F. Estimări**: tratamente cash 1.000, curent 1.000/an, muncă suplimentară 500, desființarea Delniwa (Siminel 200,
  arat 250, discuit 200), toate cu descrierea „estimare”.
- **G. Reclasificări**: Fusilade / Chorus (15.04, 35 lei) și Cupru (16.03, 50 lei) → „Tratamente fitosanitare”.
- **Controale finale**: venituri 74.252,50; `cheltuieli_diverse` 43.811,28; `investitii` 3.091,70; total 46.902,98;
  profit 27.349,52; Tratamente fitosanitare 4.322,99; Fertilizanți 3.533,00; Ambalaje 2.736,21; Combustibil 15.400,00;
  Manoperă cules 12.367,15.

Numele categoriilor din script și datele estimărilor: întrebările 9 și 10.

---

## Fluxul de lucru și verificări

- Branch `redesign/38-financiar` din `origin/main`. Commit-uri cu fișierele numite (fără `git commit -a`, fără
  `public/sw.js`), push după fiecare secțiune.
- Înainte de fiecare push: `npm run test:critical:unit`, `npm run check:critical`, `npm run build`. Notă: pe `main`,
  `check:critical` pică deja la `check:server-supabase-boundaries` (văzut pe 27.11.2026); dacă e tot așa, rulez restul
  pașilor separat și scriu în raport.
- La final: `npm run test:e2e:smoke` și testele noi, capturi la 360 px și 1440 px (zi), în demo nou.
- Scrierile mele în bază: doar în ferme demo create prin `/start`. Migrările nu le aplic. Scriptul §6 nu îl rulez.
- Branch-ul `redesign/38` (promptul 38 de desktop, testul de densitate) nu e în `main`. Al meu pornește din `main`,
  deci la merge pot apărea conflicte în fișierele de desktop (Cheltuieli, Rapoarte, Acasă). Le notez în raport.
- Fără schimbări în `package.json`.

---

## Întrebări (fiecare cu recomandarea mea)

1. **Cadou / Consum propriu în script.** Toate cele 395,75 kg sunt pe comenzi Cadou / Consum propriu. Le trec și
   pe „Vânzare” (`order_kind = 'manual'`), nu doar la 30 lei? **Recomand: da**, altfel ar fi „cadouri de 30 lei/kg”.
   Rândul „neplătit” (Cadou, 2,5 kg) devine 75 lei de încasat: **recomand să rămână neplătit** și să apară în
   previzualizare, ca Andrei să-l bifeze din aplicație dacă a fost încasat.
2. **Cei 185 lei din 14.10.** Sunt manopera recoltărilor din 13.10 (salvate pe 14.10, mutate pe 22.11 direct în bază).
   Dacă rămân la „Manoperă cules”, controlul pică (43.996,28). **Recomand**: scriptul mută rândul pe 13.10 și îl pune
   la suma zilei (50,5 kg × 5 = 252,50), fără ștergere, cu „de verificat de Andrei” în previzualizare. Alternativa:
   îl las neatins și cobor controlul cu 185 lei.
3. **„Pierdere” la comenzi.** **Recomand** fel nou de comandă, închis pe loc ca „Consum propriu”, separat în
   rapoarte. Alternativa: „Pierdere” trimite la Stocuri → Pierdere (există deja) și nu e comandă.
4. **Pragurile „Sigur?”.** **Recomand** relative la prețul standard al perioadei active (sub 50%, peste 200%), cu valori
   fixe opționale în Setări → Preț standard. Alternativa: fixe 10 / 80 lei/kg (nu merg la roșii sau castraveți).
5. **„Nu se plătește” la culegători.** **Recomand să nu existe**: tariful e obligatoriu, mai mare ca 0, doar în
   aplicație (fără constrângere în bază, care ar bloca editarea culegătorilor vechi).
6. **Veniturile din raportul anual.** **Recomand „vândut”** (livrat, cantitate × preț, pe ziua vânzării; 74.252,50 lei),
   cu încasat / de încasat dedesubt. Bani și rapoarte rămâne pe „încasat”, ca acum.
7. **Recurente.** **Recomand**: toate lunile anului generate odată, pe ziua 1 a lunii; modificarea regulii schimbă doar
   lunile nemodificate de mână.
8. **Categorii (§5).** **Recomand**: „Motorină și curent” împărțită în „Combustibil” + „Curent”, „Lucrări mecanizate”
   nouă, fără „Desființare plantație”.
9. **Categoriile din script.** **Recomand** numele din prompt, cum sunt deja în datele fermei (Tratamente fitosanitare,
   Fertilizanți, Combustibil și energie, Consumabile, Forță de muncă), plus „Curent” și „Lucrări mecanizate” (§5)
   pentru curent și arat / discuit, iar controalele pe numele din bază. Aplicația le afișează sub numele noi.
10. **Datele din script.** **Recomand**: combustibilul pe ziua 1 a fiecărei luni; benzina utilajelor 31.07; tratamentele
    cash 30.06; munca suplimentară 31.08; curentul 12 × 83,33 (decembrie 83,37) pe ziua 1; desființarea 15.11.2026.
11. **Scriptul și migrațiile.** **Recomand** un script care merge oricând (înainte sau după migrații), cu garda
    comenzilor livrate oprită doar în tranzacția lui. Alternativa: întâi migrarea §1, apoi scriptul cu setarea
    `zmeurel.permite_corectura_pret`.
12. **Citirea datelor Zmeurel.** Am rulat doar `SELECT`-uri ca să găsesc cauzele. **Recomand** să continui la fel (doar
    citire) cât scriu scriptul, ca id-urile și sumele să fie exacte.
13. **PDF-ul.** **Recomand** fereastra de tipărire a browserului (ca exportul de azi), fără bibliotecă nouă.

---

## Deciziile lui Andrei (2.12.2026)

Planul e aprobat cu recomandările, cu precizările:

1. Toate comenzile Cadou / Consum propriu din cele 395,75 kg trec pe „Vânzare” la 30 lei/kg (au fost vânzări marcate
   greșit). Rândul neplătit de 2,5 kg rămâne neplătit.
2. Rândul de 185 lei se mută de pe 14.10 pe 13.10, la suma zilei (252,50 lei), fără ștergere.
3. „Pierdere” e fel nou de comandă și se închide pe loc.
4. Pragurile sunt relative la prețul standard, cu valori fixe opționale în Setări.
5. Fără „Nu se plătește”; tariful e obligatoriu în aplicație.
6. Veniturile = ce s-a vândut (74.252,50 lei), cu încasat / de încasat dedesubt.
7. Da. 8. Da (Combustibil și Curent separate, „Lucrări mecanizate”). 9. Da.
10. Da, cu desființarea Delniwa pe **30.11.2026** (nu 15.11).
11. Paza comenzilor livrate **nu** se dezactivează global (fără `ALTER TABLE … DISABLE TRIGGER`): scriptul folosește
    un flag local tranzacției (`SET LOCAL`), respectat de trigger, deci scriptul cere migrarea §1 aplicată înainte.
12. Doar `SELECT` pe ferma Zmeurel, nicio scriere.
13. Raportul are stil de tipar (print CSS) apropiat de PDF-ul de prezentare din 2 decembrie: 4 pagini, ton impersonal.
