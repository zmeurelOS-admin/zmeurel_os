# Planul promptului 39 — fișele pe forma tabelară, carcasa compactă, „Încasează” doar la proprietar și pe server

Branch `redesign/39`, din `origin/main` (`38f3c52`, promptul 39 peste 38). Acest commit conține **doar planul**. După
aprobare: implementez pe același branch, commit + push pe secțiuni, **fără merge în `main`**, apoi raportul
`docs/redesign/raport-39.md` cu capturile.

**Telefonul (sub 1024 px) nu se schimbă.** Variantele de desktop se pun în DOM doar cu `useEsteDesktop()` (regula din
35); fișierele noi de desktop au „Desktop” în nume (regulile `d-only` / `d-fara-telefon` din `check:kit`). Testul de
densitate rămâne la 0.

Ce am citit: `CLAUDE.md`, `tokens.md` („Desktop”), `raport-37.md`, `raport-38.md` §6, prototipul, codul celor cinci
fișe, carcasa (`DemoBanner`, `Sidebar`, `UserProfileMenu`, `LegalDocsPersistentBanner`), testul de densitate și, pentru
§3, **definițiile din baza de producție** (doar citire: `pg_get_functiondef`, `pg_policies`, `pg_trigger`, drepturile
`EXECUTE`), nu doar migrațiile din repo.

Ordinea commit-urilor: **§3** (migrarea + aplicația; cea mai importantă și independentă) → **§2** (carcasa + testul
extins) → **§1** (câte un commit pe fișă) → **§4** → raportul.

---

## §1 Fișele pe forma din prototip

Forma comună, pentru toate cinci: `AntetFisa` (nume, `PastilaStare`, context, acțiunile principale + „⋯” prin
`ActiuniFisa`) → `GrilaDetalii` (3 coloane; 2 sub 1280 px) → casete `CasetaFisa` cu `TabelMic` / `IstoricMic` / notă.
De la 1280 px casetele stau pe două coloane (`xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]`, ca la parcelă azi), sub
1280 pe una. Tabelele lungi arată ultimele N rânduri, cu „Toate (n)” în capul casetei (ca „Tot jurnalul” azi), ca o
înregistrare obișnuită să încapă la 1440 × 900.

Fiecare fișă devine un fișier de desktop separat (scos din clientul de azi, care rămâne pentru telefon):

| Fișa | Fișier nou | Logica pură nouă (testată) |
|---|---|---|
| Aplicarea de tratament | `src/components/tratamente/FisaAplicareDesktop.tsx` | `src/lib/tratamente/fisa-aplicare.ts` |
| Grupul de capcane | `src/components/capcane/FisaGrupCapcaneDesktop.tsx` | `src/lib/capcane/fisa-grup.ts` |
| Produsul din magazie | `src/components/magazie/FisaProdusMagazieDesktop.tsx` | `src/lib/magazie/fisa-produs.ts` |
| Analiza | `src/components/analize/FisaAnalizaDesktop.tsx` | `src/lib/analize/fisa-analiza.ts` |
| Parcela | `src/components/parcele/FisaParcelaDesktop.tsx` | `src/lib/parcele/fisa-parcela.ts` |

Funcțiile din `lib` primesc datele pe care pagina le are deja și întorc elementele grilei și rândurile tabelelor
(text, ton, ascuns). Componentele doar le așază. Telefonul folosește în continuare `SummaryList` / `ListRow` / foile de
azi, neatinse.

### 1.1 Aplicarea de tratament (`/tratamente`, fila Aplicări, fișa din dreapta)

- **Antet:** „Stropire · marți, 3 iun.”, pastila stării (făcut / planificat / anulat / importat), contextul
  („din planul Zmeură 2026” dacă e cazul); acțiunile de azi (`Marchează făcut` + ⋯ `Anulează planificarea`, sau
  `Repetă tratamentul`).
- **Grila:** Data · Tipul · Metoda · Parcelele (lat 2 dacă sunt multe) · Stadiul · Apa la ha · Pauza până la cules ·
  Cine.
- **Caseta „Produse”** (`TabelMic`): Produs · Doza · Cantitatea folosită · Din magazie / rămas. Ultima coloană vine
  din ieșirile magaziei pe lot (`iesiriPeLot`, deja citit) și din stocul magaziei (`magazieStoc`, deja citit pentru
  rândul „Magazia: N produse”); „—” fără magazie.
- **Caseta „Pauza și maximul pe sezon”:** pauza (zile, produsul care o dă, până când) și, pe produs, „a N-a aplicare
  din M pe sezon” + intervalul minim, din catalog (`nr_max_aplicari_per_sezon`, `interval_min_aplicari_zile`, deja
  citit) și din aplicările sezonului (deja citite). Aceleași reguli ca avertizările din formular, nu altele.
- **Caseta „Din plan”** (doar dacă `plan_linie_id`): linia planului (stadiu, scop, repetarea), din datele planului
  deja încărcate (`usePlan`).
- **Nota** (`observatii`), dacă există. Notice-ul „Importat din Activități” rămâne.

**Câmpuri care lipsesc azi** (nu interogări noi, doar coloane în plus în același `select`, coloanele există în
tabel): `stadiu_la_aplicare`, `cohort_la_aplicare`, `created_by`, `scop` în `APLICARE_COLS`
(`src/lib/supabase/queries/tratamente.ts`) și în `AplicareRow`.

- **Stadiul:** `stadiu_la_aplicare` (pe lăstar, dacă e notat); altfel stadiul parcelei din ziua aplicării, cu aceeași
  regulă ca „Plan nou din anul trecut” (`grupeazaAnTrecut`), din stadiile deja citite; altfel „—”.
- **Apa la ha:** volumul soluției nu se salvează pe aplicare. Îl deduc doar când doza e în ml/hl:
  `cantitatea totală (ml) / doza (ml/hl) × 100` = litri, împărțit la suprafața parcelelor. Altfel „—”. (Întrebarea 8.)
- **Cine:** `created_by` = tu → „Tu”; proprietarul vede numele din Echipa (interogarea existentă a Echipei, refolosită,
  doar la proprietar); operatorul vede „Proprietarul” / „Un coleg”. (Întrebarea 4.)

### 1.2 Grupul de capcane (`/tratamente?tab=capcane&id=…`)

- **Antet:** „Drosophila · Maravilla”, pastila (activă / scoasă / peste prag), context „4 capcane”; acțiuni
  `Verifică acum` + ⋯ `Fă un tratament pe …`, `Scoate capcanele`.
- **Grila:** Parcela · Tipul · Bucăți · Montat pe · Următoarea verificare · Schimbul atractantului · Pragul (+ poza, ca
  legătură, dacă există).
- **Caseta „Pe săptămâni”:** `GraficCapcane` rămâne, cu linia pragului.
- **Caseta „Verificări”** (`TabelMic`): Data · Capturi · Pe capcană · Peste prag (pastilă), cele mai noi întâi, ultimele
  6 + „Toate (n)”.
- **Caseta „Tratamente pe parcelă”** (`TabelMic`): Data · Tipul · Produse, din perioada grupului (memo-ul `tratamente`
  de azi). Fără date noi.

### 1.3 Produsul din magazie (`/tratamente/magazie?id=…`)

- **Antet:** numele produsului, pastila „pe terminate” (dacă e), context tipul produsului; acțiuni `Am cumpărat` +
  `Corecție` (formularul „Am numărat”) + ⋯ `Schimbă pragul`.
- **Grila:** Stocul · Unitatea · Pragul „pe terminate” · Ultima intrare · Ultima ieșire · Aplicări rămase
  (`textAplicariRamase`) · Valoarea și prețul mediu (**ascunse** la operator, ca azi). „Ultima intrare / ieșire” se
  calculează din mișcările deja citite (`getMiscariProdus`).
- **Caseta „Mișcări”** (`TabelMic`): Data · Tip (Intrare / Ieșire / Corecție / Nescăzut) · Cantitate (± , dreapta) ·
  Legat de (parcela + metoda → deschide aplicarea; furnizorul, „la cheltuieli”, prețul doar la proprietar). Rândul cu
  aplicare se deschide ca azi.
- Câmpul pragului: `CampDesktop` în panoul de desktop, nu `BigInput`.

### 1.4 Analiza (`/tratamente?tab=analize&id=…`)

- **Antet:** „Maravilla · 12 iun.”, pastila verdictului, context laboratorul; acțiunile de azi (`actiuni(analiza)`).
- **Grila:** Data prelevării (PV nr., de cine, poza PV) · Laboratorul · Predată · Parcelele · Verdictul · Buletinul
  (nr., data, fișierul) · Raportul public (activ / inactiv) · Ce s-a analizat (lat 3).
- **Caseta „Substanțe”** (`TabelMic`): Substanța · Găsit (mg/kg) · LMR · Stare (sub limită / peste limită, cu
  `depasesteLimita`; „nedetectat” la valoare lipsă), plus rândul „restul nedetectate” când `rest_nedetectate`.
- **Caseta „Istoric”** (`IstoricMic`): prelevată → predată → rezultat (aceleași trei etape de azi).
- **Caseta „Tratamente în cele 30 de zile dinainte”** (`TabelMic`): Produs · Data · Pauza respectată (pastilă), din
  `tratamenteInaintePrelevare`.
- **Caseta „Raportul public”** (doar la conform): starea, legătura, „Deschide raportul” (fereastra de azi,
  `RaportSheet`).
- Fără date noi: `AnalizaRow` are deja substanțele.

### 1.5 Parcela (`/parcele?selected=…` și `/parcele/[id]` pe desktop)

- **Antet:** neschimbat (acțiunile de azi).
- **Grila:** Cultura · Soiul · Plante · Suprafața · Stadiul acum (pe lăstari: „Floricane: Înflorit · Primocane:
  Creștere”, din `stadiu.peLastari`) · Modul lăstarilor · Data culesului · Recoltat anul acesta · Kg / plantă ·
  Profitul estimat (**doar proprietarul**, cifra „Rezultat direct” din calculul de azi, cu detaliul în `title`).
  `Actualizează` stadiul rămâne buton `d` sub grilă.
- **Caseta „Sezonul pe lăstari”** (`TabelMic`): Lăstarul · Stadiul · Din ziua · Ciclul (din `stadiu.peLastari` /
  `stadiu.ciclu`, deja calculate). Doar la zmeură / mur cu lăstari.
- **Caseta „Jurnal”** (`TabelMic`: Data · Ce · Detalii; în loc de `IstoricMic`), ultimele 6 + „Tot jurnalul (n)”.
- **Caseta „Recolta pe săptămâni”:** `GraficBare` de azi.
- **Caseta „Analiza sezonului”:** data culesului, mementoul, ultima analiză și „Analiză nouă”, din
  `CulesSiAnalizaParcela` (îi fac o variantă de desktop în același fișier nou, cu aceeași logică:
  `estimeazaCules`, `calculeazaMemento`, `stareAnalizaParcela`).
- „A început …?”, pauza (`Notice`) și solarul (culturi, microclimat) rămân, sub grilă. Solarul nu intră în bugetul
  „fără derulare” (demo-ul de test e cel de fructe de pădure); îl spun în raport.

### Teste §1

- Unitare (`vitest`, adăugate în `vitest.critical.config.ts`): cele cinci funcții din `lib` (ce apare în grilă, ce e
  ascuns la operator, apa la ha, stadiul din ziua aplicării, ultima intrare / ieșire, starea substanței, profitul doar
  la proprietar) + randarea fiecărei fișe cu date de test (`GrilaDetalii` + `TabelMic` prezente, niciun
  `data-kit="telefon"`).
- e2e nou `e2e/smoke/fise-39.spec.ts` (în `test:e2e:smoke`), 1440 × 900, demo nou: prima aplicare, primul grup de
  capcane, primul produs din magazie, prima parcelă (și prima analiză, dacă demo-ul are): panoul fișei nu derulează
  (`scrollHeight <= clientHeight`), are grila și cel puțin un tabel. Doar citire.
- Densitatea la 1280 / 1440 rămâne 0 (fișele sunt deja pe traseul testului).

**Riscuri:** `TratamentePageClient.tsx` are 1 200 de rânduri: scot fișa în fișierul nou, fără să schimb fluxul
telefonului. La 1280 px fișa e mai îngustă: grila trece pe 2 coloane, casetele pe una; testul „fără derulare” îl
rulez doar la 1440 (cum cere promptul), la 1280 verific doar densitatea.

---

## §2 Carcasa de desktop compactă

Ce am găsit:

- `DemoBanner`: `py-3`, text 14 px, butonul `h-8` → ~56 px; bara laterală își calculează poziția cu o constantă fixă
  `DEMO_BANNER_HEIGHT = 48` (nu se potrivește nici azi).
- Subsolul barei: `UserProfileMenu` are rândul `min-h-touch` (48 px) și avatarul de 36 px; „Scrie-mi o problemă sau o
  sugestie” se rupe pe două rânduri în lățimea barei (rândul trece de 32 px). Rândurile din `meniu.jos` folosesc deja
  `SidebarLink` (32 px).
- `LegalDocsPersistentBanner` (proprietar fără acte): `py-3`, text 15 px, buton `touch` → ~56 px pe desktop.
- `PushPermissionBanner` (slotul de sus): îl verific cu aceeași regulă.
- `BandaInstalare` e `md:hidden` (nu apare pe desktop). Clopoțelul și căutarea sunt deja măsurate de test (ferestrele);
  butonul clopoțelului și logo-ul din capul barei le verific în zona nouă a testului.

Ce fac (toate doar de la 1024 px, prin `lg:`; sub 1024 nimic nu se schimbă):

- **Bannerul demo:** bandă de 32 px (`lg:h-8 lg:py-0`), text 13 px pe un rând (cu `truncate` și textul întreg în
  `title`), butonul „Creează-ți ferma” mărimea `d`, „×” `d-icon`. Atributul `data-banner="demo"` pentru test.
- **Poziția barei:** constanta de 48 devine `--inaltime-banner` (48 px; 32 px de la 1024), pusă de banner pe `:root`
  când e vizibil, citită de `Sidebar` (`top`, `height`). `AppShell` își măsoară deja singur înălțimea rămasă.
- **Subsolul barei:** trăgaciul contului `lg:min-h-d-control`, avatar `lg:size-6`, text `lg:text-d-baza`, `p-2` →
  `lg:p-1.5`. „Scrie-mi o problemă sau o sugestie” pe desktop: „Scrie-mi o problemă” (textul întreg în `title`), pe un
  rând (întrebarea 6). „Cont demo” la fel, un rând.
- **Bannerul actelor:** pe desktop bandă de 36 px, text 13 px, butonul `d`; `data-banner="acte"`.
- **Bannerul notificărilor push**, dacă apare pe desktop: aceeași regulă, `data-banner="push"`.

**Testul de densitate extins** (`e2e/smoke/densitate.ts`, `densitate-desktop.spec.ts`): o zonă nouă, `carcasa` =
`aside[aria-label="Navigare desktop"]` + `[data-banner]`, măsurată pe prima pagină și după fiecare navigare, cu
regulile existente (`control-inalt`, `text-mare`, `kit-telefon`, `clasa-telefon`) și două noi:

| Regula | Pică la |
|---|---|
| `rand-bara` | rând al barei laterale (link, butonul contului, butonul de strâns) mai înalt de **32 px** |
| `banda-inalta` | banner (`[data-banner]`) mai înalt de **36 px** (demo-ul are 32) |

Avatarul cu inițiale (13 px, nu text de interfață) e în afara regulii `text-mare` doar prin mărimea lui reală, fără
excepție nouă.

Teste unitare: `Sidebar` / `UserProfileMenu` / `DemoBanner` au clasele `lg:` (ca `DesktopCompact38.test.tsx`), iar
`--inaltime-banner` se pune și se scoate odată cu bannerul.

**Risc:** bara laterală e `md:flex` (768+); între 768 și 1023 rămâne exact cum e (inclusiv offsetul de 48).

---

## §3 „Încasează” doar la proprietar, și pe server

### 3.1 Harta de azi (citită din baza de producție)

Unde stau banii: **plata e doar pe `vanzari`** (`status_plata`, `data_incasare`, `suma_incasata_partial_lei`,
`data_incasare_partiala`, `plati_aplicate`). `comenzi` n-are câmpuri de plată (o comandă livrată are
`linked_vanzare_id`). La butași: `vanzari_butasi.avans_*` + `vanzari_butasi_plati`.

Politicile RLS:

- `vanzari`: select / insert / update / delete **doar proprietarul** → un `UPDATE` direct pe plată (ex.
  `setVanzareStatusPlata`, „Marchează încasat / neîncasat” din Vânzări) e deja doar al proprietarului. **Nu e nevoie de
  `alter policy` și nici de trigger pe `vanzari`.**
- `comenzi`: update / insert pentru proprietar și operatorul cu „Scrie” pe Comenzi; triggerul
  `guard_comenzi_livrata_si_stoc` nu lasă `status = 'livrata'` fără RPC. Pe `comenzi` nu se poate scrie nicio plată.
- `vanzari_butasi`: update doar proprietarul; `vanzari_butasi_plati`: doar citire, proprietarul.

Funcțiile care scriu bani (toate `SECURITY DEFINER`, `EXECUTE` la `authenticated`):

| Cale | Cine poate azi | Ce face cu banii | Unde în aplicație |
|---|---|---|---|
| `mark_comanda_incasata(p_comanda_id)` | proprietar, operator „Scrie” pe **Comenzi** | vânzarea comenzii → `platit` | Comenzi → „Încasează” tot restul azi |
| `adauga_plata_vanzare(…)` | proprietar, operator „Scrie” pe **Comenzi** sau **Livrări** | o plată (parte sau rest), → `platit` la total | Comenzi / Vânzări → „Încasează” cu sumă sau altă zi; Livrări → „A dat X lei” după livrare |
| `set_comanda_delivered(…, p_status_plata)` | proprietar, operator „Scrie” pe Comenzi | creează vânzarea `platit` sau `neplatit` | Livrări (Cash / Transfer / Nu a plătit), Comenzi → „Livrează”, „Vânzare rapidă” (la poartă) |
| `deliver_and_clone_comanda(…)` | proprietar, operator Comenzi | livrează **încasat tot** + copia | „Livrează și copiază” cu Cash / Transfer |
| `livreaza_si_copiaza_comanda(…, p_status_plata, p_suma_primita_lei, …)` | proprietar, operator Comenzi | livrează neîncasat + avans | „Livrează și copiază” cu avans / Nu a plătit |
| `deliver_order_atomic(…, p_payment_status, …)` | proprietar, operator „Scrie” pe **Livrări** | livrează cu plata dată | nefolosit de aplicație azi (rămas din fluxul vechi) |
| `set_shop_order_delivered(…, p_status_plata)` | proprietar, operator Comenzi | livrează comanda din magazin, cu plata | `PATCH /api/shop/b2c/orders/[id]` (magazinul) |
| `reopen_comanda_atomic(…)` | proprietar, operator Comenzi | **șterge vânzarea** (cu plata ei) și redeschide comanda | Comenzi → „Redeschide” |
| `delete_comanda_atomic` | doar proprietarul | șterge comanda și vânzarea | Comenzi → „Șterge” |
| `adauga_plata_butasi(…)` | **doar proprietarul** (deja) | plata la Material săditor | Material săditor |
| `create_/update_/delete_vanzare_with_stock` | doar `service_role` (nu din aplicație) | — | — |

Cine încasează azi, pe persoane:

- **Proprietarul:** tot (Comenzi, Vânzări, Livrări, Material săditor, magazinul).
- **Operatorul cu „Scrie” pe Comenzi:** în interfață, din 38, **nu** vede „Încasează” la Comenzi; pe server poate
  `mark_comanda_incasata` și `adauga_plata_vanzare`. Poate livra cu plata (Livrări, „Livrează”, „Livrează și
  copiază”) și poate **redeschide** o comandă încasată (ceea ce șterge plata).
- **Operatorul doar cu „Scrie” pe Livrări:** pe server poate `adauga_plata_vanzare` și `deliver_order_atomic`. (Livrarea
  din aplicație trece prin `set_comanda_delivered`, care cere Comenzi.)
- **Livratorul cu token** (`/livrator/<token>`, `POST /api/livrator/deliver`): **nu atinge bani.** Ruta pune doar
  `shop_orders.status = 'livrata'` (service role, comenzile fermei lui, de azi, „în livrare”); triggerele pe
  `shop_orders` nu creează vânzări. Pagina lui n-are „Încasat”. Presupunerea din prompt („livratorul marchează
  Încasat”) nu se confirmă pentru livratorul cu token; se confirmă pentru **operatorul care livrează** din Livrări.
- **„La poartă” = „Vânzare rapidă”** (Vânzări): `set_comanda_delivered(…, 'platit')`. Modulul Vânzări nu e al
  operatorului (și RLS pe `vanzari` e doar proprietar), deci azi o face doar proprietarul.
- **Pasul de livrare cu „Încasat / Neîncasat”** (Livrări → oprirea → Cash / Transfer / Nu a plătit, plus suma; Comenzi
  → „Livrează”): proprietarul și operatorul cu Comenzi.

### 3.2 Decizia pentru livrare (recomandare)

**Recomand varianta A, „la ușă”:** în momentul livrării, cine livrează (proprietar sau operator cu „Scrie”) notează ce
a primit de la client — Cash / Transfer = încasat, Nu a plătit, sau avansul. E un fapt al livrării (banii sunt în mâna
lui), iar fluxul din Livrări rămâne exact cum e. **După livrare, banii îi atinge doar proprietarul:** „Încasează”
(tot sau o parte), „Marchează încasat / neîncasat” și redeschiderea unei comenzi care are bani notați.

Varianta B (strictă): la livrare operatorul notează doar „Livrat”; vânzarea pleacă mereu neîncasată, iar proprietarul
confirmă fiecare încasare. Mai sigur, dar dublează munca lui Andrei la fiecare livrare și schimbă fluxul livrării. Dacă
alegi B, schimbarea SQL e în plus: `set_comanda_delivered`, `deliver_and_clone_comanda`,
`livreaza_si_copiaza_comanda`, `set_shop_order_delivered`, `deliver_order_atomic` primesc `create or replace` cu
`p_status_plata := 'neplatit'` și avansul 0 pentru cine nu e proprietar, iar pasul din Livrări ascunde alegerea plății
la operator. (Întrebarea 1.)

Ce se schimbă cu A, pe persoane:

| Cine | Azi | După |
|---|---|---|
| Proprietarul | tot | tot (neschimbat) |
| Operator Comenzi / Livrări, la livrare | Cash / Transfer / Nu a plătit + avans | la fel; avansul se notează **în același apel** cu livrarea (RPC nou, atomic) |
| Operator, după livrare | server: `mark_comanda_incasata`, `adauga_plata_vanzare` (UI ascuns) | **refuzat pe server** (`INCASARE_DOAR_PROPRIETAR`) |
| Operator, „Redeschide” o comandă cu bani notați | permis (plata se șterge) | **refuzat** (`REDESCHIDERE_DOAR_PROPRIETAR`); fără bani notați rămâne permis |
| Livratorul cu token | doar „Livrat” la magazin | neschimbat |
| Material săditor | doar proprietarul | neschimbat |

De ce un RPC nou pentru avans: azi, în Livrări, „A dat 50 din 120 lei” înseamnă două apeluri: `set_comanda_delivered`
(neîncasat), apoi `adauga_plata_vanzare`. Dacă al doilea devine doar al proprietarului, operatorul nu mai poate nota
avansul la ușă. Varianta cu „fereastră de timp” în `adauga_plata_vanzare` (aceeași persoană, aceeași zi, prima plată)
e fragilă. Un RPC `livreaza_comanda_cu_plata` face livrarea și avansul într-o singură tranzacție (și repară, în
trecere, cazul de azi „Suma primită nu s-a putut nota”). (Întrebarea 2.)

### 3.3 Migrarea (scrisă, **neaplicată**; o aplică Andrei)

`supabase/migrations/20261211100000_incasare_doar_proprietar.sql`. Aditivă: `create or replace` cu aceeași semnătură
și același `SECURITY DEFINER` / `search_path`, plus o funcție nouă. Corpurile sunt cele din producție, cu doar
verificarea de drepturi schimbată (diferențele sunt marcate `-- 39:`). `create or replace` păstrează drepturile
`EXECUTE` existente; funcția nouă primește `revoke` / `grant`.

```sql
-- Promptul 39, §3: banii (încasarea după livrare) doar proprietarul fermei.
-- La livrare, cine livrează (proprietar sau operator cu „Scrie”) notează în continuare ce a primit de la client.
-- NEAPLICATĂ la scriere. Se rulează o singură dată, în editorul SQL Supabase.

begin;

-- 1) „Încasează” tot restul (Comenzi): doar proprietarul.
create or replace function public.mark_comanda_incasata(p_comanda_id uuid)
returns public.vanzari
language plpgsql
security definer
set search_path to 'public'
as $function$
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

  -- 39: înainte și operatorul cu „Scrie” pe Comenzi.
  if not public.is_tenant_owner(v_tenant_id) then
    raise exception 'Doar proprietarul fermei încasează.'
      using errcode = '42501', detail = 'INCASARE_DOAR_PROPRIETAR';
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
create or replace function public.adauga_plata_vanzare(p_vanzare_id uuid, p_suma_lei numeric, p_data date, p_plata_id uuid)
returns public.vanzari
language plpgsql
security definer
set search_path to 'public'
as $function$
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
  -- 39: înainte și operatorul cu „Scrie” pe Comenzi sau Livrări. Avansul de la livrare trece acum prin
  -- `livreaza_comanda_cu_plata`.
  if not public.is_tenant_owner(v_tenant_id) then
    raise exception 'Doar proprietarul fermei încasează.'
      using errcode = '42501', detail = 'INCASARE_DOAR_PROPRIETAR';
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

-- 3) Nou: livrarea cu avansul primit la ușă, într-o singură tranzacție (Livrări → „A dat X lei”).
--    Drepturile sunt cele ale livrării (`set_comanda_delivered`, chemată înăuntru, le verifică).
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

  -- Aceeași ordine a blocărilor ca `set_comanda_delivered` (întâi cea de stoc, apoi rândul).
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

  -- Reîncercarea după un răspuns pierdut: livrarea și plata sunt deja scrise.
  if v_order.status = 'livrata' and v_order.linked_vanzare_id is not null then
    select *
    into v_sale
    from public.vanzari
    where id = v_order.linked_vanzare_id
      and tenant_id = v_tenant_id;
    if found and p_plata_id = any(coalesce(v_sale.plati_aplicate, '{}'::uuid[])) then
      return jsonb_build_object(
        'delivered_order', to_jsonb(v_order),
        'vanzare', to_jsonb(v_sale),
        'remaining_order', null,
        'deducted_stock_kg', 0
      );
    end if;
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

-- 4) „Redeschide”: o comandă care are bani notați o redeschide doar proprietarul (redeschiderea șterge vânzarea).
create or replace function public.reopen_comanda_atomic(p_comanda_id uuid, p_tenant_id uuid default null::uuid)
returns public.comenzi
language plpgsql
security definer
set search_path to 'public'
as $function$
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
  -- 39: vânzarea cu bani notați (încasată sau cu o parte primită) o șterge doar proprietarul.
  if v_order.linked_vanzare_id is not null
     and not public.is_tenant_owner(v_tenant_id)
     and exists (
       select 1
       from public.vanzari v
       where v.id = v_order.linked_vanzare_id
         and v.tenant_id = v_tenant_id
         and (
           lower(btrim(coalesce(v.status_plata, ''))) in ('platit', 'platita', 'incasat', 'incasata', 'achitat', 'achitata')
           or coalesce(v.suma_incasata_partial_lei, 0) > 0
         )
     ) then
    raise exception 'Comanda are bani încasați. Doar proprietarul fermei o poate redeschide.'
      using errcode = '42501', detail = 'REDESCHIDERE_DOAR_PROPRIETAR';
  end if;
  select count(*) into v_blocking_children from public.comenzi child_order
  where child_order.tenant_id = v_tenant_id and child_order.parent_comanda_id = v_order.id and (child_order.linked_vanzare_id is not null or child_order.status = 'livrata');
  if v_blocking_children > 0 then raise exception 'Comanda are livrari ulterioare si nu poate fi redeschisa.'; end if;
  if v_order.linked_vanzare_id is not null then perform public.delete_vanzare_with_stock(v_order.linked_vanzare_id); end if;
  delete from public.comenzi child_order where child_order.tenant_id = v_tenant_id and child_order.parent_comanda_id = v_order.id and child_order.linked_vanzare_id is null;
  v_reopen_status := case when v_order.data_livrare is not null and v_order.data_livrare > current_date then 'programata'::public.comanda_status else 'confirmata'::public.comanda_status end;
  update public.comenzi set status = v_reopen_status, linked_vanzare_id = null, updated_at = now(), observatii = concat_ws(' | ', nullif(btrim(coalesce(v_order.observatii,'')),''), 'Comanda redeschisa')
  where id = v_order.id and tenant_id = v_tenant_id returning * into v_reopened;
  return v_reopened;
end;
$function$;

commit;
```

Ce **nu** schimb (cu A): `set_comanda_delivered`, `deliver_and_clone_comanda`, `livreaza_si_copiaza_comanda`,
`set_shop_order_delivered` (livrarea cu plata, „la ușă”), `deliver_order_atomic` (nefolosit; îl las, întrebarea 10),
politicile RLS (pe `vanzari` sunt deja doar proprietar), butașii (deja doar proprietar). Înainte de commit verific din
nou corpurile din producție, ca migrarea să nu calce o schimbare făcută între timp.

### 3.4 Aplicația

- `src/lib/vanzari/incasari.ts`: regula, într-un singur loc — `poateIncasa` (după livrare, doar proprietarul, rămâne),
  `poateNotaPlataLaLivrare(canWrite)` (proprietar și operator cu „Scrie”), `poateRedeschide({ canWrite, rol,
  areBaniNotati })`; comentariul de acolo („restrângerea pe server e o lucrare separată”) se actualizează.
- `src/lib/supabase/queries/comenzi.ts`: `livreazaCuPlata(…)` → `livreaza_comanda_cu_plata`; fără migrare
  (`PGRST202` / `42883`) cade pe drumul de azi (livrare + `adauga_plata_vanzare`), care atunci încă merge.
- `src/components/livrari/StopSheet.tsx`: „A dat X lei” (mai puțin decât totalul) folosește `livreazaCuPlata`; restul
  pasului de livrare rămâne identic.
- Comenzi (`useComandaFisa`, `actiuniComanda`): „Redeschide” ascuns operatorului când comanda are bani notați
  (`comenzi_stare_plata` îi dă deja starea plății).
- Mesajele: `INCASARE_DOAR_PROPRIETAR` → „Doar proprietarul fermei încasează.”, `REDESCHIDERE_DOAR_PROPRIETAR` →
  „Comanda are bani încasați. O poate redeschide doar proprietarul.”, în `toReadableError`.
- `CLAUDE.md`: paragraful „banii doar proprietarul” (regula, RPC-urile, excepția de la livrare).

### 3.5 Teste

- Unitare: `poateIncasa` / `poateNotaPlataLaLivrare` / `poateRedeschide` pe rol și drepturi; `actiuniComanda` fără
  „Redeschide” la operator cu bani notați; `livreazaCuPlata` cu rpc simulat (apel nou, reîncercare cu aceeași cheie,
  căderea pe drumul vechi la `PGRST202`); mesajele pentru cele două coduri noi.
- **Pe server, după ce aplici migrarea** (scenariile; le rulez eu, într-un demo nou, cu un operator invitat din link în
  acel demo — conturile operatorilor legați doar de demo pleacă la curățare), spec-ul
  `e2e/smoke/incasare-server.spec.ts`, pornit doar cu `INCASARE_SERVER=1`:
  1. proprietarul: `mark_comanda_incasata` și `adauga_plata_vanzare` → **merg**;
  2. operator cu „Scrie” pe Comenzi: `mark_comanda_incasata` → **refuzat** (`INCASARE_DOAR_PROPRIETAR`);
  3. același operator: `adauga_plata_vanzare` pe o vânzare neîncasată → **refuzat**;
  4. același operator, la livrare: `set_comanda_delivered(…, 'platit')` → **merge**; `livreaza_comanda_cu_plata` cu
     50 din 120 lei → **merge**, vânzarea are 50 lei primiți, rest 70; reîncercarea cu aceeași cheie nu dublează;
  5. același operator: „Redeschide” pe comanda încasată → **refuzat**; pe o comandă livrată neîncasată, fără avans →
     **merge**;
  6. operator doar cu „Citește”: toate → refuzat (`forbidden_read_only`), ca azi;
  7. livratorul cu token: `POST /api/livrator/deliver` → neschimbat (nu atinge bani).

**Riscuri:** un operator cu aplicația veche deschisă (PWA în cache), după migrare: avansul la ușă trece prin drumul
vechi și `adauga_plata_vanzare` e refuzat → livrarea rămâne „neîncasată”, cu mesajul de azi „Suma primită nu s-a
putut nota”. Se rezolvă la reîncărcare; proprietarul vede vânzarea neîncasată și o încasează.

---

## §4 Asociația și Admin, verificare vizuală

- `.env.local` **nu** are `E2E_SUPERADMIN_EMAIL` / `E2E_SUPERADMIN_PASSWORD`.
- `e2e/admin-access.spec.ts` creează utilizatori și promovează `is_superadmin` cu service role — scrieri în baza de
  producție în afara unui demo; **nu îl rulez**.
- Asociația nu se deschide superadminului doar pentru că e superadmin: `requireAssociationAccess` cere rol în
  `association_members`. Deci „paginile Asociației vizibile superadminului” = niciuna, dacă nu e membru.
- Un demo de asociație **nu** recomand: ar însemna rânduri în `association_members` pentru un utilizator demo, iar
  curățarea demo-urilor nu atinge niciodată fermele „de asociație” (proprietar în `association_members`) → demo-ul ar
  rămâne pentru totdeauna.

Propunerea (întrebarea 7):

1. Andrei pune în `.env.local` un cont de test **al lui**, marcat superadmin (SQL rulat de el), eventual membru
   (rol `moderator`) în asociația reală, dacă vrea capturi și pe Asociație.
2. Eu scriu `e2e/smoke/capturi-39-admin.spec.ts`, pornit doar cu `CAPTURI_39_ADMIN=1` și sărit fără cont: se
   loghează, deschide toate paginile din `meniu.admin` (+ ale Asociației, dacă are rol), face capturi la 1440 × 900 și
   rulează pe ele măsurătoarea de densitate (`masoaraDensitate`), **doar citire**.
3. **Datele reale:** Admin arată fermele, emailurile și cifrele tuturor utilizatorilor. Capturile nu intră în repo
   așa: înainte de captură, testul estompează textul din tabele și liste (`filter: blur` pe celule, prin CSS injectat),
   iar originalele rămân în afara repo-ului (în scratchpad), doar pentru verificarea mea.
4. Ce găsesc se repară cu aceleași reguli (`data-desktop-compact`, regulile din `globals.css`, componentele `d`).

Fără cont: rămâne verificarea de azi (`DesktopCompact38.test.tsx`) și o spun în raport.

---

## Teste la final (cum cere promptul)

- Densitatea la 1280 / 1440: 0 încălcări, acum și pe bara laterală și bannere.
- Desktop 35–38, „text în chenar” la 1280 / 1440 / 1920: trec.
- Telefonul: smoke (19), `inapoi-foi`, `text-in-chenar` la 360: neschimbate; capturile la 360 (spec-ul de capturi
  din 38, rulat pe 39) la fel ca în 38.
- Fișele: `fise-39.spec.ts` la 1440 × 900.
- Înainte de fiecare push: `test:critical:unit`, `lint`, `typecheck`, `check:kit`, `check:brand`, `build`.
  `check:critical` pică și pe `main` (`check:server-supabase-boundaries`); rulez pașii separat și o spun.
- Raportul `raport-39.md`: capturi înainte / după la 1440 × 900 pentru fiecare fișă și pentru carcasă (`capturi-39/`,
  cu index), 360 px ca dovadă pentru telefon. „Înainte” dintr-un build al `38f3c52`, ca în 38.

Reguli respectate: scrieri doar în demo-uri noi; ferma `99485d6b-…` neatinsă; migrarea doar scrisă; fără
`public/sw.js`, fără `git commit -a`, fără pachete noi, fără cronuri, fără chei.

---

## Întrebări (cu recomandarea mea)

1. **Livrarea:** varianta A (la ușă, operatorul notează ce a primit; după livrare doar proprietarul) sau B (operatorul
   doar „Livrat”, proprietarul confirmă fiecare încasare)? **Recomand A.**
2. **Avansul la ușă:** RPC nou, atomic, `livreaza_comanda_cu_plata` (și `adauga_plata_vanzare` strict proprietar)?
   **Recomand da** (alternativa, o fereastră de timp în `adauga_plata_vanzare`, e fragilă).
3. **„Redeschide”** o comandă care are bani notați: doar proprietarul? (Operatorul care a greșit plata la livrare nu
   mai poate corecta singur; îl corectează proprietarul.) **Recomand da.**
4. **„Cine” pe fișa aplicării:** proprietarul vede numele din Echipa, operatorul „Tu / Proprietarul / Un coleg”?
   **Recomand da**; altfel scot câmpul.
5. **Bannerul demo:** exact 32 px, cu butonul `d` (32 px) pe toată înălțimea, cum scrie promptul? **Recomand da**
   (alternativa: 36 px, cu 2 px aer).
6. **„Scrie-mi o problemă sau o sugestie”** pe desktop scurtat la „Scrie-mi o problemă” (textul întreg în `title`), ca
   rândul să aibă 32 px? **Recomand da.**
7. **§4:** pui în `.env.local` un cont de test superadmin (al tău), eventual moderator în asociație, iar capturile din
   Admin intră în repo doar estompate? **Recomand da**; fără cont, §4 rămâne la verificarea din 38.
8. **Apa la ha:** dedusă din doză (ml/hl) și cantitate, „—” altfel, fără coloană nouă? **Recomand da** (o coloană
   `volum_solutie_l` pe aplicare ar cere migrare și schimbarea formularului; nu intră în 39).
9. **Bannerul actelor și cel al notificărilor push** compacte pe desktop, odată cu cel demo? **Recomand da.**
10. **`deliver_order_atomic`** (nefolosit, permite operatorul doar cu Livrări să livreze cu plată): îl las, îl restrâng
    la proprietar, sau îi scot `EXECUTE` pentru `authenticated`? **Recomand să-i scot `EXECUTE`** pentru
    `authenticated` (după ce verific că nimic din aplicație și din magazin nu-l cheamă); se adaugă în aceeași migrare.
