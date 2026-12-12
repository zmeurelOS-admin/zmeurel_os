# Planul promptului 46 — operatorul vede și atinge doar ce i s-a dat

Branch `redesign/46`, din `origin/main` (`ec63402`). Acest commit conține **doar planul**. După aprobare implementez pe
același branch, commit + push pe secțiuni, **fără merge în `main`**, apoi raportul `docs/redesign/raport-46.md`.
Migrările le scriu, nu le aplic.

Ce am citit: promptul, `CLAUDE.md`, raportul și migrările din 42, codul care citește tabelele vizate și, din **producție,
doar citire** (13.12.2026), politicile, funcțiile și coloanele. Nimic scris în bază.

SQL-ul din plan e probat local, pe un Postgres 17 gol, în memorie, cu politicile de azi refăcute (amprentele lor sunt
identice cu cele din producție): migrările rulează de două ori la rând, drepturile ies ca în tabelele de mai jos,
anularea aduce înapoi exact politicile de azi, iar garda oprește o politică schimbată între timp. Funcțiile de sesiune
din proba locală sunt rescrise scurt, nu copiate; proba pe sesiuni reale rămâne cea din §5.

## Pe scurt

| Secțiunea | Azi | După | Migrare |
|---|---|---|---|
| §2 Fișiere | operatorul citește, înlocuiește și șterge bonurile și actele fermei | doar proprietarul | `…230000` |
| §2 Pozele produselor | nici proprietarul nu le poate șterge sau înlocui | proprietarul și operatorul cu „Scrie” pe Produse | `…230000` |
| §3 Modulele cu „Nu” | operatorul citește toate tabelele, oricare i-ar fi drepturile | doar modulele lui; celelalte ecrane primesc o listă scurtă | `…200000`, `…210000` |
| §3 Comenzile și magazinul | numele și telefoanele clienților se citesc și de aici | închise la fel (**întrebarea 1**) | `…220000` |
| §4 Asociația | scrierea directă dă eroare de bază la oricine, inclusiv la admin | merge pentru admini și superadmin | `…240000` |

**Trei lucruri pe care nu le spune promptul:**

1. **Închiderea `clienti` singură nu ascunde clienții.** Numele, telefonul și adresa sunt copiate și în `comenzi`,
   `shop_orders` și `vanzari_butasi`, pe care orice operator le citește azi. Propun să intre aici (întrebarea 1).
2. **Trei politici ale Planului pe stadii citesc `parcele`.** După închidere, operatorul cu „Scrie” pe Tratamente și
   „Nu” pe Parcele n-ar mai fi putut folosi „Sar peste”. Le repar în aceeași migrare.
3. **Tratamentele vechi stau în tabelul Lucrărilor.** Fără un drum al lor, Recoltările ar fi pierdut avertizarea de
   pauză după tratament. Azi nu e activă nicio astfel de pauză, dar avertizarea trebuie să rămână.

---

## §1 Harta drepturilor

Azi toate tabelele de mai jos se citesc de orice operator activ al fermei. Scrierile sunt deja pe modul și nu se schimbă.

### 1.1 Tabelele din prompt

| Tabelul | Citesc după, întreg | Cine mai are nevoie | Drumul minim | Nu mai vede |
|---|---|---|---|---|
| `clienti` | Clienți | Comenzi, Livrări | `clienti_pentru_comenzi()`: nume, telefon, adresă, tip, preț negociat, locația | email, observații, legătura Google |
| `culegatori` | Culegători | Recoltări, Lucrări („Cine”) | `culegatori_pentru_module()`: nume, activ, iar tariful doar cu Recoltări | telefon, angajare, observații |
| `parcele` | Parcele | Recoltări, Tratamente, Lucrări | `parcele_pentru_module()`: nume, cultură, soi, suprafață, plante, stadiu, volumul de soluție | observații, coordonate, irigare, distanțe |
| | | Comenzi, Livrări, Culegători | aceeași, doar numele, cultura și starea | și mărimile |
| `activitati_agricole` | Lucrări | Tratamente, Recoltări, Parcele | `tratamente_vechi()`: doar rândurile care sunt tratamente; doza, cine a făcut și nota doar cu Tratamente | lucrările |
| `activitati_extra_season` | Lucrări | nimeni | — | tot |
| `culturi`, `etape_cultura`, `culture_stage_logs`, `solar_climate_logs` | Parcele | nimeni | — | tot |
| `stadii_fenologice_parcela`, `configurari_parcela_sezon` | Parcele **sau Tratamente** | Planul, Capcanele, culesul estimat | citire întreagă | — |

Ultimele două rămân întregi pentru Tratamente fiindcă planul chiar cu ele lucrează (stadiul, data culesului) și nu conțin
bani sau date de persoane.

**Tariful culegătorului** rămâne la cine are Recoltări: se scrie pe fiecare recoltare și apare în „De plată”.
**Prețul negociat** rămâne la Comenzi: formularul îl propune.

### 1.2 Recoltarea cap-coadă, cu „Nu” la Culegători și Parcele

Salvarea merge deja: `create_recoltare_with_stock` verifică singură parcela, culegătorul și tariful, cu drepturile bazei.
Doar listele din formular au nevoie de drumul minim.

### 1.3 Aceeași problemă în alte tabele

| Tabelele | De ce contează | Propunerea |
|---|---|---|
| `comenzi` | nume, telefoane, adrese, prețuri | **intră aici**: Comenzi, Livrări, Clienți (fișa arată istoricul) |
| `shop_orders`, `shop_order_erp_links` | clienții magazinului | **intră aici**: Comenzi, Livrări |
| `vanzari_butasi`, `vanzari_butasi_items` | clienți și bani | **intră aici**: doar proprietarul, ca la scriere |
| `recoltari` | plata culegătorilor | pe listă: o citesc Recoltări, Culegători, Tratamente, Parcele, stocul |
| `aplicari_tratament`, `aplicari_tratament_produse` | puțin | pe listă: pauza o citesc Recoltări și Parcele |
| `tenant_settings` | prețurile standard, locația | pe listă: o citesc mai multe ecrane |
| `produse`, `ajustari_stoc`, `miscari_stoc`, `stock_reservations` | cantități, prețul produselor | pe listă |
| `nomenclatoare`, `meteo_cache`, `produse_fitosanitare`, `crops*`, `shop_campaigns*`, `farmer_weekly_summary_runs` | nimic sensibil | rămân |

Sunt deja închise: vânzările, cheltuielile, investițiile, actele, Magazia, capcanele, analizele, planurile.

### 1.4 Fișierele

| Bucket | Azi | După |
|---|---|---|
| `bonuri` | orice operator: citire, urcare, înlocuire, ștergere | doar proprietarul (**întrebarea 2**) |
| `legal-docs` | la fel | doar proprietarul (**întrebarea 3**, superadminul) |
| `produse-photos` | urcare la proprietar; înlocuirea și ștergerea refuzate la toți | proprietarul și operatorul cu „Scrie” pe Produse |
| `analize`, `capcane` | Citește / Scrie pe Tratamente, ca în `CLAUDE.md` | neschimbate |

Curățarea demo folosește service role și nu e atinsă.

### 1.5 Operatorii vechi, fără drepturi salvate

Aplicația le dă Comenzi și Livrări. `operator_can_write` știe asta, `operator_can_read` nu. De aceea, la comenzi și la
clienți regula e „citește **sau** scrie”. În producție există un singur operator activ așa, într-o fermă reală: păstrează
Comenzile și Livrările și pierde doar restul.

---

## §2 Fișierele

**Bonurile.** Promptul cere ca operatorul cu „Scrie” pe Tratamente să citească și să urce în `<tenant>/magazie/`. În
aplicație el nu urcă niciun bon: câmpul e doar al proprietarului (`AmCumparatStepForm.tsx`), iar Magazia îi ascunde
prețul și bonul. Poza bonului i-ar arăta exact prețul ascuns. Recomand **doar proprietarul** pe toate cele patru operații.
Varianta după litera promptului e la întrebarea 2.

Căile verificate: Cheltuieli, Investiții și Magazia urcă prin același `uploadBon`, cu sesiunea proprietarului. Nimic nu
se schimbă la ele.

**Pozele produselor.** Cauza: lipsește politica de citire, fără care Storage nu poate înlocui și nu poate șterge. În plus,
politicile caută ferma în profilul utilizatorului, unde operatorul nu o are. Aplicația urcă poza cu înlocuire
(`upsert`), deci foarte probabil **nici poza nouă nu se salvează azi**; ultimele fișiere sunt din martie–aprilie 2026.
Proba „înainte” o confirmă. Pozele rămân publice la link, ca acum: magazinul le arată.

---

## §3 Ce se schimbă în aplicație

> **Înlocuit la aprobare (13 decembrie):** drumul se alege după drepturi, nu după lista goală. Vezi `raport-46.md`.

**Regula, într-un singur loc.** `getParcele`, `getClienți`, `getCulegatori`, `getActivitatiAgricole` și `getVolumeParcele`
citesc tabelul ca până acum. Dacă vine gol, cheamă funcția minimă; dacă funcția nu există încă (`PGRST202`), lista rămâne
goală.

- Proprietarul nu observă nimic: tabelul îi răspunde din prima. Doar o fermă fără parcele sau clienți face o cerere în
  plus.
- Aplicația merge la fel înainte și după migrare, deci ordinea publicării nu poate strica nimic.
- Ajutorul comun e `src/lib/supabase/drum-minim.ts`, cu test.

| Fișierul | Schimbarea |
|---|---|
| `queries/parcele.ts`, `clienti.ts`, `culegatori.ts`, `activitati-agricole.ts`, `tratamente.ts` | drumul minim la listă goală |
| `queries/comenzi.ts` | numele clientului vine azi prin legătura `clienti ( nume_client )`, care devine goală: se completează din lista minimă. La fel cultura, citită direct din `parcele` |
| `queries/tratamente.ts`, `salveazaVolumeParcele` | neatinsă: fără „Scrie” pe Parcele, volumul nu se reține, ca azi |
| `components/comenzi/` | „Client nou” se ascunde la operatorul fără „Scrie” pe Clienți (azi îl vede și primește eroare); rămâne „Fără client” |
| `ComenziDinMesajSheet.tsx` | același operator salvează comanda cu numele scris, fără client nou |
| `livrari/StopSheet.tsx` | „Salvează locația” se ascunde fără „Scrie” pe Clienți (azi dă eroare după livrare) |
| `types/supabase.ts` | cele cinci funcții noi |

`/vanzari-butasi`, Acasă, Stocuri, Rapoarte și Setări nu sunt accesibile operatorului, deci nu au nevoie de nimic. Chatul
citește cu sesiunea utilizatorului: se îngustează singur.

---

## §4 Asociația

**Cauza, reprodusă.** Politicile de inserare, modificare și ștergere ale `association_members` întreabă chiar
`association_members`, iar baza se oprește: `42P17`, recursie infinită. Eroarea apare la orice utilizator, inclusiv la
admin; proba din 42 o arată ca proprietar demo, iar proba locală pe toate rolurile.

**Unde se simte.** Ecranul Membri merge, fiindcă ruta lui verifică adminul și scrie cu service role. Pică doar scrierea
directă, cu sesiunea utilizatorului.

**Repararea.** Politicile întreabă `get_association_role(auth.uid())`, funcție care există și răspunde doar despre tine.
Dreptul rămâne același: adminii Asociației și superadminul. Probat local: adminul adaugă, schimbă și șterge;
`viewer`, proprietarii și operatorii sunt refuzați.

De știut: protecția „rămâne cel puțin un admin” e doar în rută, nu în bază. Cu politica reparată, un admin care ar scrie
direct în bază ar putea trece de ea. Nu o adaug aici.

Nu pot face cont de admin fără superadmin, deci pe producție verific doar refuzul; calea bună e probată local.

---

## §5 Proba

Extind `e2e/smoke/rls-proba.spec.ts`:

| Ce adaug | Cum |
|---|---|
| Patru operatori în ferma A | cel de azi; „Scrie” doar pe Recoltări; „Scrie” doar pe Tratamente; „Scrie” doar pe Produse. Împreună acoperă „Nu” pe fiecare modul din §3 |
| Fișierele | fiecare operator pe fiecare bucket: citire, urcare, înlocuire, ștergere; la `bonuri` și în `magazie/`; la `produse-photos` și urcarea cu înlocuire, ca în aplicație |
| Drumurile minime | câte rânduri și ce coloane primește fiecare; vizitatorul și proprietarul B, nimic |
| Recoltarea cap-coadă | operatorul cu „Scrie” pe Recoltări o salvează și apare în listă |
| Planul | „Sar peste” salvat de operatorul cu Tratamente |

Rulez „înainte” pe ferme demo noi, cu versiunea nouă a probei, și salvez `docs/redesign/rls-proba-46-inainte.json`. După
ce aplici, tu rulezi aceeași probă. Testul știe lista diferențelor așteptate și pică la oricare alta:

| Rândurile | Înainte | După |
|---|---|---|
| tabelele din 1.1 și vederile lor, operatorul cu „Nu” | vede tot | nimic |
| `comenzi`, `shop_orders`, butașii, operatorul fără drept (întrebarea 1) | vede tot | nimic |
| `parcele`, modificarea, operatorul cu „Nu” | refuzat | nu vede rândul |
| `bonuri`, `legal-docs`, orice operator | trece | refuzat / nu vede |
| `produse-photos`, proprietarul | urcă; înlocuire și ștergere refuzate | trec toate |
| `produse-photos`, operatorul cu „Scrie” pe Produse | refuzat | trec toate |
| `association_members`, oricine autentificat | eroare `42P17` | refuzat / niciun rând |
| cele cinci funcții noi | nu există | răspund pe module |

Proprietarul A nu are nicio altă schimbare; proprietarul B și vizitatorul, niciuna în afara Asociației.

## Testele

- **Unitare:** `drum-minim` (tabel plin, gol, funcție lipsă, eroare de rețea); migrările 46 (doar `alter policy`, o
  singură politică nouă, fiecare funcție cu `revoke` și `grant`, anularea acoperă fiecare politică);
  `politici-noi` trece deja pe SQL-ul de mai jos.
- **Smoke nou, `e2e/smoke/operator-partial.spec.ts`:** operatorul cu „Scrie” pe Recoltări, Comenzi și Tratamente și „Nu” la
  rest face din aplicație o recoltare, o comandă pentru un client existent și un tratament; nu deschide Clienții și Actele
  și nu citește bonurile cheltuielilor. Rulează înainte de migrare, iar după aplicare îl rulezi și tu.
- **Toate cele cerute:** `test:critical:unit`, `lint`, `typecheck`, `check:kit`, `check:brand`, `check:critical`, `build`,
  `test:e2e:smoke`, `incasare-server`, `rls-proba`.

Fără pachete noi.

## Ordinea aplicării (tu, după verificare)

1. Aplicația pe producție.
2. `20261213200000`: funcțiile noi. Nu schimbă niciun drept.
3. `20261213210000`, apoi `20261213220000`, dacă rămâne la întrebarea 1.
4. `20261213230000`: fișierele. Separat, fiindcă tabelul e al Storage.
5. `20261213240000`: Asociația.
6. `rls-proba` și `operator-partial`.

Aplicația întâi e recomandat, nu obligatoriu pentru proprietar: dacă migrarea 3 ajunge înaintea aplicației, operatorii cu
drepturi parțiale văd liste goale până la publicare.

## Riscuri

| Riscul | Ce îl ține în frâu |
|---|---|
| Un ecran citește un tabel închis și nu l-am găsit | am căutat toate citirile directe; smoke-ul nou și proba pe patru operatori |
| O politică s-a schimbat între timp | garda cu amprente, înainte și după, în aceeași tranzacție |
| Un tabel e ocupat la aplicare | `lock_timeout` de 3 s: se anulează singură, o rulezi din nou |
| Un operator lucra cu un ecran pe care nu-l avea de drept | nu avea: rutele erau deja închise; se închide doar citirea din spate |
| Trebuie dat înapoi | câte un fișier de anulare pentru fiecare; a fișierelor și a Asociației sunt independente |

## Întrebări

1. **Comenzile, magazinul și butașii intră aici?** Recomand **da**. Altfel operatorul cu „Nu” la Clienți citește în
   continuare numele și telefoanele lor din comenzi. Tot aici aș lua de la `authenticated` funcția
   `list_shop_orders_in_delivery_today()`: întoarce comenzile magazinului oricărui operator și nimic nu o cheamă.
2. **Bonurile din Magazie: doar proprietarul?** Recomand **da**, din motivele din §2. Altfel pun varianta din anexă:
   operatorul cu „Scrie” pe Tratamente citește și urcă doar în `magazie/`, fără înlocuire și ștergere.
3. **Superadminul citește fișierele din `legal-docs`?** Recomand **nu**: la tabel are voie, dar niciun ecran nu deschide
   fișierele, iar ele sunt copii de acte. Se adaugă ușor când apare nevoia.
4. **„Client nou” ascuns operatorului fără „Scrie” pe Clienți?** Recomand **da**; rămân „Fără client” și clienții
   existenți. Azi butonul se termină cu eroare.
5. **Tabelele rămase pe listă (1.3)**, mai ales `recoltari` și `tenant_settings`: recomand un prompt separat. Fiecare are
   cititori în patru-cinci module și ar dubla lucrul de aici.

---

# Anexa: SQL-ul complet

Fișierele primesc la implementare și antetul în română, ca în 42. `i` e amprenta politicii de azi, `d` cea de după.

### `20261213200000_operator_drum_minim.sql`: funcțiile noi, citire pe modul

```sql
begin;
set local lock_timeout = '3s';

-- Clienții, cât le trebuie Comenzilor și Livrărilor: fără email, observații, legătura Google, datele de creare.
create or replace function public.clienti_pentru_comenzi()
returns table (
  id uuid, id_client text, nume_client text, telefon text, adresa text, tip text,
  pret_negociat_lei_kg numeric, latitudine double precision, longitudine double precision
)
language sql stable security definer set search_path = ''
as $f$
  select c.id, c.id_client::text, c.nume_client::text, c.telefon::text, c.adresa, c.tip,
         c.pret_negociat_lei_kg, c.latitudine, c.longitudine
  from public.clienti c
  where c.tenant_id = (select public.current_tenant_id())
    and (
      (select public.operator_can_read('clienti'))
      or (select public.operator_can_read('comenzi')) or (select public.operator_can_write('comenzi'))
      or (select public.operator_can_read('livrari')) or (select public.operator_can_write('livrari'))
    )
  order by c.nume_client;
$f$;

-- Culegătorii, cât le trebuie Recoltărilor și Lucrărilor: fără telefon, angajare, observații. Tariful doar cu Recoltări.
create or replace function public.culegatori_pentru_module()
returns table (id uuid, nume_prenume text, status_activ boolean, tarif_lei_kg numeric)
language sql stable security definer set search_path = ''
as $f$
  select c.id, c.nume_prenume::text, c.status_activ,
         case when (select public.operator_can_read('recoltari')) or (select public.operator_can_read('culegatori')) then c.tarif_lei_kg end
  from public.culegatori c
  where c.tenant_id = (select public.current_tenant_id())
    and (
      (select public.operator_can_read('culegatori'))
      or (select public.operator_can_read('recoltari'))
      or (select public.operator_can_read('activitati'))
    )
  order by c.nume_prenume;
$f$;

-- Parcelele, cât le trebuie celorlalte module: fără observații, coordonate, irigare, distanțe. Comenzi, Livrări și
-- Culegători primesc doar numele și cultura; mărimile vin cu Recoltări, Tratamente sau Lucrări.
create or replace function public.parcele_pentru_module()
returns table (
  id uuid, id_parcela text, nume_parcela text, tip_fruct text, soi_plantat text, cultura text, soi text,
  tip_unitate text, status text, status_operational text, rol text, apare_in_dashboard boolean,
  contribuie_la_productie boolean, created_at timestamptz,
  suprafata_m2 numeric, nr_plante integer, an_plantare integer, stadiu text, mod_lastari text, volum_solutie_l numeric
)
language sql stable security definer set search_path = ''
as $f$
  select p.id, p.id_parcela::text, p.nume_parcela::text, p.tip_fruct::text, p.soi_plantat::text, p.cultura, p.soi,
         p.tip_unitate, p.status::text, p.status_operational, p.rol, p.apare_in_dashboard,
         p.contribuie_la_productie, p.created_at,
         case when d.da then p.suprafata_m2 end, case when d.da then p.nr_plante end, case when d.da then p.an_plantare end,
         case when d.da then p.stadiu end, case when d.da then p.mod_lastari end, case when d.da then p.volum_solutie_l end
  from public.parcele p
  cross join (
    select public.operator_can_read('parcele') or public.operator_can_read('recoltari')
        or public.operator_can_read('tratamente') or public.operator_can_read('activitati') as da
  ) d
  where p.tenant_id = (select public.current_tenant_id())
    and (
      d.da
      or (select public.operator_can_read('culegatori'))
      or (select public.operator_can_read('comenzi')) or (select public.operator_can_write('comenzi'))
      or (select public.operator_can_read('livrari')) or (select public.operator_can_write('livrari'))
    )
  order by p.created_at desc;
$f$;

-- Tratamentele scrise cândva în „Activități agricole” (tipurile din tipDinActivitateVeche, src/lib/tratamente/model.ts).
-- Pentru pauza de recoltare le primesc și Recoltările și Parcelele; doza, cine a făcut și nota doar cu Tratamente.
create or replace function public.tratamente_vechi()
returns table (
  id uuid, id_activitate text, data_aplicare timestamptz, parcela_id uuid, tip_activitate text, produs_utilizat text,
  timp_pauza_zile integer, status text, created_at timestamptz, doza text, operator text, observatii text
)
language sql stable security definer set search_path = ''
as $f$
  select a.id, a.id_activitate::text, a.data_aplicare, a.parcela_id, a.tip_activitate::text, a.produs_utilizat::text,
         a.timp_pauza_zile, a.status, a.created_at,
         case when t.da then a.doza::text end, case when t.da then a.operator::text end, case when t.da then a.observatii end
  from public.activitati_agricole a
  cross join (select public.operator_can_read('tratamente') as da) t
  cross join lateral (select translate(lower(btrim(a.tip_activitate)), 'ăâîșşțţ', 'aaisstt') as tip) n
  where a.tenant_id = (select public.current_tenant_id())
    and (t.da or (select public.operator_can_read('recoltari')) or (select public.operator_can_read('parcele')))
    and (
      n.tip in ('fertirigare', 'fertigare', 'fertilizare de baza', 'fertilizare', 'fungicide/pesticide', 'fertilizare foliara', 'stropire')
      or n.tip like 'tratament%'
    )
  order by a.data_aplicare desc;
$f$;

-- Pentru politicile planului pe stadii: parcela e a fermei mele? (Azi întreabă `parcele` direct, adică prin RLS-ul ei.)
create or replace function public.parcela_e_a_fermei(p_parcela_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $f$
  select exists (
    select 1 from public.parcele p
    where p.id = p_parcela_id and p.tenant_id = (select public.current_tenant_id())
  );
$f$;

revoke execute on function public.clienti_pentru_comenzi() from public, anon;
revoke execute on function public.culegatori_pentru_module() from public, anon;
revoke execute on function public.parcele_pentru_module() from public, anon;
revoke execute on function public.tratamente_vechi() from public, anon;
revoke execute on function public.parcela_e_a_fermei(uuid) from public, anon;
grant execute on function public.clienti_pentru_comenzi() to authenticated, service_role;
grant execute on function public.culegatori_pentru_module() to authenticated, service_role;
grant execute on function public.parcele_pentru_module() to authenticated, service_role;
grant execute on function public.tratamente_vechi() to authenticated, service_role;
grant execute on function public.parcela_e_a_fermei(uuid) to authenticated, service_role;

notify pgrst, 'reload schema';
commit;
```

### `20261213210000_operator_citire_pe_module.sql`: tabelele din prompt și Planul

```sql
begin;
set local lock_timeout = '3s';
set local search_path = '';

set local caiet.politici = $lista$[
  {"s":"public","t":"clienti","p":"clienti_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"d8d7ec4bc40024afeded27e93633cb8b"},
  {"s":"public","t":"culegatori","p":"culegatori_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"22c84b19ab276796732e001a26351890"},
  {"s":"public","t":"parcele","p":"parcele_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"3a5ce0cd72606a978727bb6a57ae725e"},
  {"s":"public","t":"activitati_agricole","p":"activitati_agricole_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"d0fe2cc7839a4f4842d2c70f2e41df1e"},
  {"s":"public","t":"activitati_extra_season","p":"activitati_extra_season_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"d0fe2cc7839a4f4842d2c70f2e41df1e"},
  {"s":"public","t":"culture_stage_logs","p":"culture_stage_logs_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"3a5ce0cd72606a978727bb6a57ae725e"},
  {"s":"public","t":"culturi","p":"culturi_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"3a5ce0cd72606a978727bb6a57ae725e"},
  {"s":"public","t":"etape_cultura","p":"etape_cultura_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"3a5ce0cd72606a978727bb6a57ae725e"},
  {"s":"public","t":"solar_climate_logs","p":"solar_climate_logs_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"3a5ce0cd72606a978727bb6a57ae725e"},
  {"s":"public","t":"stadii_fenologice_parcela","p":"stadii_fenologice_parcela_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"cec1068c58206623761431e7b6389751"},
  {"s":"public","t":"configurari_parcela_sezon","p":"configurari_parcela_sezon_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"cec1068c58206623761431e7b6389751"},
  {"s":"public","t":"planuri_linii_sarite","p":"planuri_linii_sarite_insert","i":"de746fada7614d46124108b11c8ede31","d":"0256552573c71ea099682d528d7d4bcf"},
  {"s":"public","t":"planuri_linii_sarite","p":"planuri_linii_sarite_update","i":"909016f4d52d941fb9e8993d07976e63","d":"e58556e345adfa5b68478ffa92139098"},
  {"s":"public","t":"planuri_linii_exceptii","p":"planuri_linii_exceptii_insert","i":"93b388034ec273e5652573ee297038e9","d":"8523b0e2ae6159b5a3f0db7876ffeece"}
]$lista$;

do $garda_inainte$
declare v_rele text; v_nr integer;
begin
  select count(*), string_agg(t || ' / ' || p, ', ') filter (where (a is null and i is not null) or a not in (coalesce(i, d), d)) into v_nr, v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_nr = 0 then raise exception 'Lista politicilor e goală: rulează tot fișierul.'; end if;
  if v_rele is not null then raise exception 'Politici schimbate sau lipsă față de 13.12.2026 (nimic nu s-a modificat): %', v_rele; end if;
end;
$garda_inainte$;

alter policy clienti_select on public.clienti
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('clienti')));

alter policy culegatori_select on public.culegatori
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('culegatori')));

alter policy parcele_select on public.parcele
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('parcele')));

alter policy activitati_agricole_select on public.activitati_agricole
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('activitati')));

alter policy activitati_extra_season_select on public.activitati_extra_season
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('activitati')));

alter policy culture_stage_logs_select on public.culture_stage_logs
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('parcele')));

alter policy culturi_select on public.culturi
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('parcele')));

alter policy etape_cultura_select on public.etape_cultura
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('parcele')));

alter policy solar_climate_logs_select on public.solar_climate_logs
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('parcele')));

alter policy stadii_fenologice_parcela_select on public.stadii_fenologice_parcela
  using (tenant_id = (select public.current_tenant_id()) and ((select public.operator_can_read('parcele')) or (select public.operator_can_read('tratamente'))));

alter policy configurari_parcela_sezon_select on public.configurari_parcela_sezon
  using (tenant_id = (select public.current_tenant_id()) and ((select public.operator_can_read('parcele')) or (select public.operator_can_read('tratamente'))));

alter policy planuri_linii_sarite_insert on public.planuri_linii_sarite
  with check (
    tenant_id = (select public.current_tenant_id())
    and (public.is_tenant_owner(tenant_id) or (select public.operator_can_write('tratamente')))
    and exists (
      select 1 from public.planuri_tratament_linii l
      where l.id = planuri_linii_sarite.plan_linie_id and l.tenant_id = (select public.current_tenant_id())
    )
    and public.parcela_e_a_fermei(parcela_id)
  );

alter policy planuri_linii_sarite_update on public.planuri_linii_sarite
  with check (
    tenant_id = (select public.current_tenant_id())
    and (public.is_tenant_owner(tenant_id) or (select public.operator_can_write('tratamente')))
    and exists (
      select 1 from public.planuri_tratament_linii l
      where l.id = planuri_linii_sarite.plan_linie_id and l.tenant_id = (select public.current_tenant_id())
    )
    and public.parcela_e_a_fermei(parcela_id)
  );

alter policy planuri_linii_exceptii_insert on public.planuri_linii_exceptii
  with check (
    tenant_id = (select public.current_tenant_id())
    and (public.is_tenant_owner(tenant_id) or (select public.operator_can_write('tratamente')))
    and exists (
      select 1 from public.planuri_tratament_linii l
      where l.id = planuri_linii_exceptii.plan_linie_id and l.tenant_id = (select public.current_tenant_id())
    )
    and public.parcela_e_a_fermei(parcela_id)
  );

do $garda_dupa$
declare v_rele text; v_nr integer;
begin
  select count(*), string_agg(t || ' / ' || p, ', ') filter (where a is null or a <> d) into v_nr, v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_nr = 0 then raise exception 'Lista politicilor e goală: rulează tot fișierul.'; end if;
  if v_rele is not null then raise exception 'Politici ieșite altfel decât în plan (nimic nu s-a salvat): %', v_rele; end if;
end;
$garda_dupa$;

commit;
```

### `20261213220000_operator_citire_comenzi.sql`: comenzile, magazinul, butașii (întrebarea 1)

```sql
begin;
set local lock_timeout = '3s';
set local search_path = '';

set local caiet.politici = $lista$[
  {"s":"public","t":"comenzi","p":"comenzi_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"fdd3a1a9c9ebc0ac1d4c5f0d5ee8d08f"},
  {"s":"public","t":"shop_orders","p":"authenticated can select shop_orders","i":"4a038d3458ca540971c6c90756e1ad60","d":"65691dedcd76f49f6fe3fc0ed873939f"},
  {"s":"public","t":"shop_order_erp_links","p":"shop_order_erp_links_tenant_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"65691dedcd76f49f6fe3fc0ed873939f"},
  {"s":"public","t":"vanzari_butasi","p":"vanzari_butasi_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"c5d905458db695262eb8cffc244805e1"},
  {"s":"public","t":"vanzari_butasi_items","p":"vanzari_butasi_items_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"c5d905458db695262eb8cffc244805e1"}
]$lista$;

do $garda_inainte$
declare v_rele text; v_nr integer;
begin
  select count(*), string_agg(t || ' / ' || p, ', ') filter (where (a is null and i is not null) or a not in (coalesce(i, d), d)) into v_nr, v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_nr = 0 then raise exception 'Lista politicilor e goală: rulează tot fișierul.'; end if;
  if v_rele is not null then raise exception 'Politici schimbate sau lipsă față de 13.12.2026 (nimic nu s-a modificat): %', v_rele; end if;
end;
$garda_inainte$;

alter policy comenzi_select on public.comenzi
  using (tenant_id = (select public.current_tenant_id()) and ((select public.operator_can_read('comenzi')) or (select public.operator_can_write('comenzi')) or (select public.operator_can_read('livrari')) or (select public.operator_can_write('livrari')) or (select public.operator_can_read('clienti'))));

alter policy "authenticated can select shop_orders" on public.shop_orders
  using (tenant_id = (select public.current_tenant_id()) and ((select public.operator_can_read('comenzi')) or (select public.operator_can_write('comenzi')) or (select public.operator_can_read('livrari')) or (select public.operator_can_write('livrari'))));

alter policy shop_order_erp_links_tenant_select on public.shop_order_erp_links
  using (tenant_id = (select public.current_tenant_id()) and ((select public.operator_can_read('comenzi')) or (select public.operator_can_write('comenzi')) or (select public.operator_can_read('livrari')) or (select public.operator_can_write('livrari'))));

alter policy vanzari_butasi_select on public.vanzari_butasi
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));

alter policy vanzari_butasi_items_select on public.vanzari_butasi_items
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));

-- Întoarce comenzile magazinului oricărui operator; nu o cheamă nimic.
revoke execute on function public.list_shop_orders_in_delivery_today() from public, anon, authenticated;

do $garda_dupa$
declare v_rele text; v_nr integer;
begin
  select count(*), string_agg(t || ' / ' || p, ', ') filter (where a is null or a <> d) into v_nr, v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_nr = 0 then raise exception 'Lista politicilor e goală: rulează tot fișierul.'; end if;
  if v_rele is not null then raise exception 'Politici ieșite altfel decât în plan (nimic nu s-a salvat): %', v_rele; end if;
end;
$garda_dupa$;

commit;
```

### `20261213230000_operator_fisiere.sql`: fișierele

```sql
begin;
set local lock_timeout = '3s';
set local search_path = '';

set local caiet.politici = $lista$[
  {"s":"storage","t":"objects","p":"Bonuri: tenantul isi citeste bonurile","i":"ec120b4b99dd7b690c5b397bc4420022","d":"d25b9205c4ccec3ea08f86319212825e"},
  {"s":"storage","t":"objects","p":"Bonuri: tenantul isi urca bonurile","i":"ec1b162b230e40e22ff1c7b936132a25","d":"f072174c9918b6bdc9031b7c34f2023e"},
  {"s":"storage","t":"objects","p":"Bonuri: tenantul isi inlocuieste bonurile","i":"3d0d31822cc7c5b4083c5cece683170b","d":"b92e27d5585f5d2b2095a20e2ad05544"},
  {"s":"storage","t":"objects","p":"Bonuri: tenantul isi sterge bonurile","i":"0202c812177149c2ddd29ead0d8b9609","d":"cff3af1a993ed6db35d232563cad68a4"},
  {"s":"storage","t":"objects","p":"Farmers can read own legal docs","i":"89937ec03a1b65c04cf0ec41f759f804","d":"1dfae304696bd942b33b61191f31db15"},
  {"s":"storage","t":"objects","p":"Farmers can upload own legal docs","i":"68053ea616a8cd50a188ba3eff54e12e","d":"637b8f395119de7ce50efff594adfc5f"},
  {"s":"storage","t":"objects","p":"Farmers can update own legal docs","i":"e3b3e013e3d0f4ec77caaa2f12affe97","d":"166f4b0e85286867bd5960c0f7fdb407"},
  {"s":"storage","t":"objects","p":"Farmers can delete own legal docs","i":"782a09927b6b663c4fc2fc1a0c5d8469","d":"658da59de669643d3e7fb234c9fb9af3"},
  {"s":"storage","t":"objects","p":"produse_photos_insert","i":"3770741a0d9511768ca29820283cb094","d":"7fa2c9edfee2590037dc87296a4b5ee5"},
  {"s":"storage","t":"objects","p":"produse_photos_update","i":"8009df8b959e834f34aa2a348ed66560","d":"c92ea705df94469b7231934ff1a292fe"},
  {"s":"storage","t":"objects","p":"produse_photos_delete","i":"f99dff74335d5ceca4b1fee45290c976","d":"94437e6ba59f1c7baf7f7b06ddf16883"},
  {"s":"storage","t":"objects","p":"produse_photos_select","i":null,"d":"10b037c7a16c79c63385d293f9fa1b1f"}
]$lista$;

do $garda_inainte$
declare v_rele text; v_nr integer;
begin
  select count(*), string_agg(t || ' / ' || p, ', ') filter (where (a is null and i is not null) or a not in (coalesce(i, d), d)) into v_nr, v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_nr = 0 then raise exception 'Lista politicilor e goală: rulează tot fișierul.'; end if;
  if v_rele is not null then raise exception 'Politici schimbate sau lipsă față de 13.12.2026 (nimic nu s-a modificat): %', v_rele; end if;
end;
$garda_inainte$;

alter policy "Bonuri: tenantul isi citeste bonurile" on storage.objects
  using (bucket_id = 'bonuri' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy "Bonuri: tenantul isi urca bonurile" on storage.objects
  with check (bucket_id = 'bonuri' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy "Bonuri: tenantul isi inlocuieste bonurile" on storage.objects
  using (bucket_id = 'bonuri' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))))
  with check (bucket_id = 'bonuri' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy "Bonuri: tenantul isi sterge bonurile" on storage.objects
  using (bucket_id = 'bonuri' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy "Farmers can read own legal docs" on storage.objects
  using (bucket_id = 'legal-docs' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy "Farmers can upload own legal docs" on storage.objects
  with check (bucket_id = 'legal-docs' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy "Farmers can update own legal docs" on storage.objects
  using (bucket_id = 'legal-docs' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))))
  with check (bucket_id = 'legal-docs' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy "Farmers can delete own legal docs" on storage.objects
  using (bucket_id = 'legal-docs' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy produse_photos_insert on storage.objects
  with check (bucket_id = 'produse-photos' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.operator_can_write('produse')));

alter policy produse_photos_update on storage.objects
  using (bucket_id = 'produse-photos' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.operator_can_write('produse')));

alter policy produse_photos_delete on storage.objects
  using (bucket_id = 'produse-photos' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.operator_can_write('produse')));

do $poze$
begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'produse_photos_select') then
    create policy produse_photos_select on storage.objects for select to authenticated
      using (bucket_id = 'produse-photos' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.operator_can_read('produse')));
  end if;
end;
$poze$;

do $garda_dupa$
declare v_rele text; v_nr integer;
begin
  select count(*), string_agg(t || ' / ' || p, ', ') filter (where a is null or a <> d) into v_nr, v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_nr = 0 then raise exception 'Lista politicilor e goală: rulează tot fișierul.'; end if;
  if v_rele is not null then raise exception 'Politici ieșite altfel decât în plan (nimic nu s-a salvat): %', v_rele; end if;
end;
$garda_dupa$;

commit;
```

### Varianta pentru întrebarea 2 (în locul primelor două politici din `20261213230000`)

```sql
alter policy "Bonuri: tenantul isi citeste bonurile" on storage.objects
  using (
    bucket_id = 'bonuri' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text
    and (
      (select public.is_tenant_owner((select public.current_tenant_id())))
      or ((storage.foldername(name))[2] = 'magazie' and (select public.operator_can_write('tratamente')))
    )
  );

alter policy "Bonuri: tenantul isi urca bonurile" on storage.objects
  with check (
    bucket_id = 'bonuri' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text
    and (
      (select public.is_tenant_owner((select public.current_tenant_id())))
      or ((storage.foldername(name))[2] = 'magazie' and (select public.operator_can_write('tratamente')))
    )
  );
```

Amprentele `d` ale celor două se recalculează.

### `20261213240000_asociatie_membri_fara_recursie.sql`: Asociația

```sql
begin;
set local lock_timeout = '3s';
set local search_path = '';

set local caiet.politici = $lista$[
  {"s":"public","t":"association_members","p":"association_members_insert_privileged","i":"b97e405095bc875aaeab03359a1471d5","d":"4a4d1e91b7776aba2bbdd9f508ba9aa0"},
  {"s":"public","t":"association_members","p":"association_members_update_privileged","i":"7fcd1efd5d8a39e42d0bac057ac99e88","d":"d2a57226428522f6ae3aadd45636cdd1"},
  {"s":"public","t":"association_members","p":"association_members_delete_privileged","i":"3358b6ba9a6acc694cc2d633a3325eac","d":"37bcab7bc2b0e091493fab4d8591279c"}
]$lista$;

do $garda_inainte$
declare v_rele text; v_nr integer;
begin
  select count(*), string_agg(t || ' / ' || p, ', ') filter (where (a is null and i is not null) or a not in (coalesce(i, d), d)) into v_nr, v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_nr = 0 then raise exception 'Lista politicilor e goală: rulează tot fișierul.'; end if;
  if v_rele is not null then raise exception 'Politici schimbate sau lipsă față de 13.12.2026 (nimic nu s-a modificat): %', v_rele; end if;
end;
$garda_inainte$;

alter policy association_members_insert_privileged on public.association_members
  with check ((select public.is_superadmin()) or (select public.get_association_role((select auth.uid()))) = 'admin');

alter policy association_members_update_privileged on public.association_members
  using ((select public.is_superadmin()) or (select public.get_association_role((select auth.uid()))) = 'admin')
  with check ((select public.is_superadmin()) or (select public.get_association_role((select auth.uid()))) = 'admin');

alter policy association_members_delete_privileged on public.association_members
  using ((select public.is_superadmin()) or (select public.get_association_role((select auth.uid()))) = 'admin');

do $garda_dupa$
declare v_rele text; v_nr integer;
begin
  select count(*), string_agg(t || ' / ' || p, ', ') filter (where a is null or a <> d) into v_nr, v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_nr = 0 then raise exception 'Lista politicilor e goală: rulează tot fișierul.'; end if;
  if v_rele is not null then raise exception 'Politici ieșite altfel decât în plan (nimic nu s-a salvat): %', v_rele; end if;
end;
$garda_dupa$;

commit;
```

## Anulările

Stau în `docs/redesign/rls/`. Prima (funcțiile) se rulează doar după anularea lui `…210000`, fiindcă politicile Planului
folosesc una dintre ele.

### `anulare-46-functii.sql`

```sql
begin;
drop function if exists public.clienti_pentru_comenzi();
drop function if exists public.culegatori_pentru_module();
drop function if exists public.parcele_pentru_module();
drop function if exists public.tratamente_vechi();
drop function if exists public.parcela_e_a_fermei(uuid);
notify pgrst, 'reload schema';
commit;
```

### `anulare-46-citire.sql`

```sql
begin;
set local lock_timeout = '3s';
set local search_path = '';

alter policy activitati_agricole_select on public.activitati_agricole
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy activitati_extra_season_select on public.activitati_extra_season
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy clienti_select on public.clienti
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy configurari_parcela_sezon_select on public.configurari_parcela_sezon
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy culegatori_select on public.culegatori
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy culture_stage_logs_select on public.culture_stage_logs
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy culturi_select on public.culturi
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy etape_cultura_select on public.etape_cultura
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy parcele_select on public.parcele
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy planuri_linii_exceptii_insert on public.planuri_linii_exceptii
  with check (((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)) AND (public.is_tenant_owner(tenant_id) OR ( SELECT public.operator_can_write('tratamente'::text) AS operator_can_write)) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii l
  WHERE ((l.id = planuri_linii_exceptii.plan_linie_id) AND (l.tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id))))) AND (EXISTS ( SELECT 1
   FROM public.parcele p
  WHERE ((p.id = planuri_linii_exceptii.parcela_id) AND (p.tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)))))));

alter policy planuri_linii_sarite_insert on public.planuri_linii_sarite
  with check (((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)) AND (public.is_tenant_owner(tenant_id) OR ( SELECT public.operator_can_write('tratamente'::text) AS operator_can_write)) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii l
  WHERE ((l.id = planuri_linii_sarite.plan_linie_id) AND (l.tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id))))) AND (EXISTS ( SELECT 1
   FROM public.parcele p
  WHERE ((p.id = planuri_linii_sarite.parcela_id) AND (p.tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)))))));

alter policy planuri_linii_sarite_update on public.planuri_linii_sarite
  using (((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)) AND (public.is_tenant_owner(tenant_id) OR ( SELECT public.operator_can_write('tratamente'::text) AS operator_can_write))))
  with check (((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)) AND (public.is_tenant_owner(tenant_id) OR ( SELECT public.operator_can_write('tratamente'::text) AS operator_can_write)) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii l
  WHERE ((l.id = planuri_linii_sarite.plan_linie_id) AND (l.tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id))))) AND (EXISTS ( SELECT 1
   FROM public.parcele p
  WHERE ((p.id = planuri_linii_sarite.parcela_id) AND (p.tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)))))));

alter policy solar_climate_logs_select on public.solar_climate_logs
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy stadii_fenologice_parcela_select on public.stadii_fenologice_parcela
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

commit;
```

### `anulare-46-comenzi.sql`

```sql
begin;
set local lock_timeout = '3s';
set local search_path = '';

alter policy comenzi_select on public.comenzi
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy shop_order_erp_links_tenant_select on public.shop_order_erp_links
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy "authenticated can select shop_orders" on public.shop_orders
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy vanzari_butasi_select on public.vanzari_butasi
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy vanzari_butasi_items_select on public.vanzari_butasi_items
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

grant execute on function public.list_shop_orders_in_delivery_today() to authenticated;

commit;
```

### `anulare-46-fisiere.sql`

```sql
begin;
set local lock_timeout = '3s';
set local search_path = '';

alter policy "Bonuri: tenantul isi citeste bonurile" on storage.objects
  using (((bucket_id = 'bonuri'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy "Bonuri: tenantul isi inlocuieste bonurile" on storage.objects
  using (((bucket_id = 'bonuri'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)))
  with check (((bucket_id = 'bonuri'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy "Bonuri: tenantul isi sterge bonurile" on storage.objects
  using (((bucket_id = 'bonuri'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy "Bonuri: tenantul isi urca bonurile" on storage.objects
  with check (((bucket_id = 'bonuri'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy "Farmers can delete own legal docs" on storage.objects
  using (((bucket_id = 'legal-docs'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy "Farmers can read own legal docs" on storage.objects
  using (((bucket_id = 'legal-docs'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy "Farmers can update own legal docs" on storage.objects
  using (((bucket_id = 'legal-docs'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)))
  with check (((bucket_id = 'legal-docs'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy "Farmers can upload own legal docs" on storage.objects
  with check (((bucket_id = 'legal-docs'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy produse_photos_delete on storage.objects
  using (((bucket_id = 'produse-photos'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = ( SELECT (profiles.tenant_id)::text AS tenant_id
   FROM public.profiles
  WHERE (profiles.id = ( SELECT auth.uid() AS uid))))));

alter policy produse_photos_insert on storage.objects
  with check (((bucket_id = 'produse-photos'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = ( SELECT (profiles.tenant_id)::text AS tenant_id
   FROM public.profiles
  WHERE (profiles.id = ( SELECT auth.uid() AS uid))))));

alter policy produse_photos_update on storage.objects
  using (((bucket_id = 'produse-photos'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = ( SELECT (profiles.tenant_id)::text AS tenant_id
   FROM public.profiles
  WHERE (profiles.id = ( SELECT auth.uid() AS uid))))));

drop policy if exists produse_photos_select on storage.objects;

commit;
```

### `anulare-46-asociatie.sql`

```sql
begin;
set local lock_timeout = '3s';
set local search_path = '';

alter policy association_members_delete_privileged on public.association_members
  using ((( SELECT public.is_superadmin() AS is_superadmin) OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))));

alter policy association_members_insert_privileged on public.association_members
  with check ((( SELECT public.is_superadmin() AS is_superadmin) OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))));

alter policy association_members_update_privileged on public.association_members
  using ((( SELECT public.is_superadmin() AS is_superadmin) OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))))
  with check ((( SELECT public.is_superadmin() AS is_superadmin) OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))));

commit;
```
