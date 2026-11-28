# Planul promptului 36 — restul desktopului + „Zmeurel” scos din cod

Promptul: `docs/redesign/prompts/36-desktop-rest-si-nume.md`. Am citit `CLAUDE.md`, `raport-35-desktop.md`,
`plan-35-desktop.md` (§7, §9, §10, întrebările) și codul atins: `useComandaFisa` + `ComandaFisa`, `AntetFisa`, fișele de
desktop din 35 (Vânzare, Cheltuială, Client, Culegător, Aplicare, Parcelă), filele Tratamentelor (`PlanTab`,
`CapcaneTab`, `AnalizeTab`, Magazia, `GrupCapcaneClient`, `ProdusMagazieClient`, `PlanIntregClient`), cele cinci
formulare de la §A4, Lucrări / Recoltări / Material săditor / Notificări, `profit-parcela.ts` + `rapoarte/page.tsx`,
`scripts/check-brand.mjs`, `proxy.ts` + `proxy-headers.ts`, `operator-link.ts`, `zilnice/ferme.ts`, `demo-cleanup*.ts`,
`beta-guest`, toate migrările. **N-am scris cod.**

## Pe scurt

- **Branch** `redesign/36` din `origin/main` (`b47181f`). Commit + push după fiecare secțiune, **fără merge în `main`**.
  Fișierele adăugate pe nume (fără `git commit -a`), fără `public/sw.js`.
- **Ordinea**: §A1 → §B2 → §B3 → §B1 → §B4 → §B5 → §A2 → §A4 → §A3 → §A5 → §A6 → e2e + capturi → raport.
- **Nicio migrare.** Am citit toate migrările: nicio funcție, politică sau trigger viu nu compară emailul cu
  `@demo.zmeurel.local` / `@operator.zmeurel.local`. Singurele apariții sunt în două migrări vechi, rulate o singură dată
  (`2026031304_cleanup_orphan_demo_tenants.sql`, un bloc `do $$`, și `2026031401_add_demo_fields_to_tenants.sql`, un
  `UPDATE` de umplere) — nu definesc nimic care rulează azi. Recunoașterea domeniilor e numai în TypeScript.
- **Niciun pachet nou.** Meniul „⋯” folosește `DropdownMenu` din `radix-ui` (deja instalat, pachetul-umbrelă; azi se
  folosește din el `Popover`).
- **Telefonul (sub 1024 px) nu se schimbă la partea A**: tot ce e nou se randează doar când `useEsteDesktop()` e
  adevărat (regula din 35). Excepție voită: la §A1 butoanele foii comenzii de pe telefon se desenează din aceeași listă de
  acțiuni ca pe desktop, cu **același DOM** (aceeași ordine, aceleași clase) — vezi §A1.
- **Partea B nu deconectează pe nimeni**: cookie-ul Supabase (`sb-…`) nu se atinge; nu există cookie-uri cu „zmeurel” în
  nume (am verificat: `livrator_token`, `gc_oauth_state`); conturile existente nu se rescriu.
- **Înainte de fiecare push**: `npm run test:critical:unit`, `npm run lint`, `npm run typecheck`, `npm run check:kit`,
  `npm run build`, iar după §B5 și `npm run check:brand`. (`check:server-supabase-boundaries` pică deja pe `main`, îl
  notez separat, ca în 35.) La final `npm run test:e2e:smoke` + testele noi.

---

## A. Restul desktopului

### §A1 Fișa comenzii pe desktop (+ același tipar la celelalte fișe)

**Ce e acum**: în `ComandaFisa` acțiunile (`fisa.butoane` din `useComandaFisa`) sunt butoanele foii de telefon —
coloană de butoane `w-full`, `touch-lg` — într-un `aside` care stă deasupra detaliilor sub 1536 px. La 1440 px ocupă
jumătate din ecran.

**Ce fac**

1. **O singură listă de acțiuni, din aceleași condiții.** Condițiile de azi din `butoane` (rândurile 452–604 din
   `useComandaFisa.tsx`) devin o funcție pură `actiuniComanda(stare)` în `src/lib/comenzi/actiuni-fisa.ts`, care întoarce
   lista ordonată de acțiuni `{ cheie, eticheta, tip: 'principala' | 'rand' | 'meniu', pericol?, … }`. Hook-ul leagă
   fiecare cheie de handler-ul existent (`putInDelivery`, `markPaid`, `setView('muta')` …), neschimbat.
   - Pe **telefon** `butoane` se desenează din listă cu exact JSX-ul de azi (aceleași butoane, aceleași clase, perechea
     Editează / Mută pe două coloane). Nu se schimbă nimic vizibil; dovada: `pasi-principali` (19) și `inapoi-foi`
     neschimbate + un test unitar care compară ordinea etichetelor pe toate stările (nouă, în livrare, livrată
     neîncasată, livrată încasată, anulată, fără drept de scriere / ștergere).
   - Pe **desktop** lista merge în `AntetFisa`, printr-o componentă nouă de kit, `ActiuniFisa`: un rând compact
     (`size="touch"`, fără `w-full`) cu acțiunea principală + acțiunile `rand`, iar restul într-un buton „⋯”
     (`aria-label="Mai multe acțiuni"`) care deschide un `DropdownMenu` (`role="menu"`, săgeți, Esc, `z-popover`).
     Acțiunile periculoase (Anulează, Șterge) jos în meniu, cu text `text-danger-text`.
2. **Ce stă unde** (aceleași acțiuni și condiții ca acum):
   - **principala**: comandă deschisă, neintrată în livrare → „Pune în livrare”; în livrare → „Marchează livrată”
     (deschide aceeași confirmare ca „Am livrat-o deja”, `view = 'livreaza'`); livrată neîncasată → „Marchează încasat”.
     Fără acțiune principală la livrată + încasată (întrebarea 9);
   - **rând**: Editează, Mută (doar comandă deschisă), WhatsApp (mesajul pregătit „Confirmă / Anunță”, dacă există);
   - **meniu „⋯”**: Am livrat-o deja (doar dacă nu e deja principala), Vezi în Livrări, Scoate din livrare, Marchează /
     Scoate „Prioritară”, Redeschide comanda, Salvează în Clienți, Salvează contactul în telefon, Anulează comanda,
     Șterge.
   - „Sună” și numărul rămân în detalii (pe desktop telefonul se citește, nu se apasă).
3. **Detaliile pe două coloane sub antet** (de la 1280 px, `xl:`; între 1024 și 1279 px o coloană): stânga — cantitate,
   preț, total, plată, livrare, adresă, notă (`fisa.info`) și istoricul; dreapta — clientul pe scurt și livrările de azi
   în ordine. `aside`-ul cu butoane dispare. Ecranele de confirmare (Mută, Livrează, Anulează, Șterge, Redeschide) rămân
   cum sunt în 35 (în locul detaliilor, `max-w-xl`).
4. **Același tipar la celelalte fișe din 35**, unde butoanele sunt la fel (coloană de butoane mari):
   - **Vânzare** (`useVanzareFisa`): Încasează / „Încasează o parte” principala; Editează, WhatsApp; restul în „⋯”;
   - **Cheltuială** (bucățile foii din `CheltuieliDesktop`): Editează în rând; Șterge în „⋯”;
   - **Client** (`ClientPageClient`): Comandă nouă principala; Editează, Sună / WhatsApp; Șterge în „⋯”;
   - **Culegător** (`CulegatorPageClient`): Adaugă kg principala; Editează; Dezactivează / Șterge în „⋯”;
   - **Aplicare** (`TratamentePageClient`, azi `butoaneAplicare` într-un `max-w-md`): Marchează făcut / Repetă
     principala; Editează; Anulează / Șterge în „⋯”;
   - **Parcela** are deja tiparul (acțiuni în cap + „⋯”): o trec doar pe `ActiuniFisa`, ca meniul să fie dropdown, nu
     foaie (azi „⋯” deschide un `BottomSheet` și pe desktop).
   La fiecare: aceeași funcție pură de acțiuni folosită de telefon și de desktop (ca la comandă) **doar dacă** foaia de
   telefon se poate desena identic din ea; altfel desktopul primește lista, iar foaia rămâne neatinsă — decid pe fișă și
   scriu în raport.

**Fișiere**: noi `src/lib/comenzi/actiuni-fisa.ts`, `src/components/kit/ActiuniFisa.tsx` (+ export în `kit/index.ts`);
modificate `useComandaFisa.tsx`, `ComandaFisa.tsx`, `useVanzareFisa.tsx`, `VanzariDesktop.tsx`, `CheltuieliDesktop.tsx`,
`ClientPageClient.tsx`, `CulegatorPageClient.tsx`, `TratamentePageClient.tsx`, `ParcelaFisaClient.tsx`.

**Teste**: `src/lib/comenzi/__tests__/actiuni-fisa.test.ts` (stările de mai sus: ce e principala, ce e în rând, ce e
în meniu, nimic la operator fără „Scrie”, Șterge doar cu `canDelete`); `kit/__tests__/ActiuniFisa.test.tsx` (rândul,
meniul se deschide, săgeți / Esc, `aria-label`); e2e la 1280 / 1440: fișa comenzii are acțiunile într-un rând de cel
mult ~64 px înălțime, meniul „⋯” arată Anulează / Șterge, „text în chenar”.

### §A2 Tratamente: Plan, Capcane, Analize, Magazia ca listă + fișă

Pe desktop, fiecare filă = `VedereListaDetaliu` (lista stânga, fișa dreapta, alegerea în `?id=`). Fișa = conținutul de
azi scos într-o componentă (mutare pură: aceleași interogări, același JSX), folosită și de pagina / foaia de telefon.

| Filă | Lista (stânga) | Fișa (dreapta) | Tabel + CSV |
|---|---|---|---|
| **Plan** | sus „Ce urmează” (intervențiile de acum, ca în `PlanTab`), apoi planurile anului (un rând pe plan, cu parcelele) | intervenția: `LinieFisa` (produse, repetare, parcele, „Fă acum” = formularul de tratament completat, `ciornaDinLinie`; „Sar peste”) — scoasă din foaia liniei din `PlanIntregClient`; planul: conținutul din `PlanIntregClient` în panou (`inPanou`) | nu (întrebarea 11) |
| **Capcane** | grupurile (`CapcaneTab`, aceeași ordine și `detaliuGrup`) | `GrupFisa` = conținutul din `GrupCapcaneClient` (graficul pe săptămâni, verificările, „Scoate capcanele”, „Fă un tratament pe …”) | da: parcelă, tip, bucăți, ultima verificare, capturi săptămâna asta, peste prag |
| **Analize** | analizele (lista din `AnalizeTab`) | `AnalizaFisa` = conținutul foii din `AnalizeTab` (prelevarea, PV, rezultatul) + `RaportAnalizaView` pentru cele conforme, cu „Trimite raportul” | da: data prelevării, parcele, laborator, stare |
| **Magazia** (a cincea filă, doar desktop, ca în 35) | produsele (`RandMagazie`) | `ProdusFisa` = conținutul din `ProdusMagazieClient` (stocul, mișcările, „+ Am cumpărat”, „Am numărat”) | da: produs, stoc, unitate, prag, pe terminate (+ valoare la proprietar; **operatorul fără prețuri**, ca RPC-urile `magazie_*`, și în CSV) |

- Pe telefon: `/tratamente/capcane/[grupId]`, `/tratamente/magazie/[produsId]`, `/tratamente/plan/[planId]` și foile
  rămân, doar că randează aceeași componentă de fișă (mutare pură). Pe desktop, adresele vechi arată lista + fișa
  (`/tratamente/capcane/<id>` = fila Capcane cu `?id=<id>`), ca la Parcele în 35.
- Acțiunile din capul fiecărei fișe trec prin `ActiuniFisa` (§A1).
- Drepturile: aceleași (`operator_can_read/write('tratamente')`, prețurile `null` la operator).

**Fișiere**: noi `src/components/plan/LinieFisa.tsx`, `src/components/plan/PlanFisa.tsx`,
`src/components/capcane/GrupFisa.tsx`, `src/components/analize/AnalizaFisa.tsx`, `src/components/magazie/ProdusFisa.tsx`,
`src/components/tratamente/TratamenteFileDesktop.tsx` (alegerea filei + listele), `src/lib/capcane/tabel.ts`,
`src/lib/analize/tabel.ts`, `src/lib/magazie/tabel.ts`; modificate `TratamentePageClient.tsx`, `PlanTab.tsx`,
`CapcaneTab.tsx`, `AnalizeTab.tsx`, `MagaziePageClient.tsx`, `GrupCapcaneClient.tsx`, `ProdusMagazieClient.tsx`,
`PlanIntregClient.tsx`.

**Teste**: unitare pe cele trei tabele (coloane, sortare, operatorul fără prețuri în Magazie și în CSV); e2e la 1280 /
1440 pe fiecare filă (lista + fișa, `?id=`, Tabel + CSV unde există, „text în chenar”).

### §A3 Calendarul tratamentelor

- A treia vedere în Aplicări: `Listă · Tabel · Calendar` (`?vedere=calendar`, doar desktop).
- Funcție pură `calendarTratamente(jurnal, { azi, an })` în `src/lib/tratamente/calendar.ts`, peste jurnalul existent
  (`construiesteJurnal`): rândurile = parcelele cu aplicări în an (ordinea din Parcele), coloanele = săptămânile
  (luni–duminică) de la prima săptămână cu aplicare (cel târziu 1 martie) până la ultima (cel puțin azi + 4
  săptămâni, pentru cele planificate); în fiecare celulă câte un punct pe tip: **stropire** (foliar), **fertirigare / la
  sol**, **planificat** (aplicare neefectuată, oricare tip). Mai multe aplicări de același tip în săptămână = un punct
  cu număr.
- Componenta `CalendarTratamente` (SVG sau grilă CSS, tokenii canonici; legenda sus; săptămâna curentă marcată);
  clic pe punct → fișa aplicării (`?id=`; cu mai multe în celulă, o listă mică în meniu). Coloana parcelei lipită la
  stânga, derulare orizontală dacă nu încape.

**Teste**: `src/lib/tratamente/__tests__/calendar.test.ts` (săptămânile, granițele de an, tipurile, planificat vs.
făcut, mai multe pe celulă, aplicare pe mai multe parcele); e2e: vederea se deschide, clic pe un punct duce la aplicare.

### §A4 Formularele rămase pe o pagină

Cu `sectiuni` pe `StepForm` (ca Comanda și Lucrarea în 35), doar de la 1024 px; pe telefon pașii de azi:

| Formular | Pașii de azi → secțiunile | Atenție |
|---|---|---|
| Cheltuială / Investiție (`CheltuialaStepForm`) | `categorie` → `suma` | alegerile (Data, Detalii, Parcela) țin locul secțiunii lor, cu „Înapoi”; tastatura numerică nu se desenează pe desktop (35) |
| Tratament (`TratamentStepForm`) | `metoda` → `detalii` → `cand` | cu `plan` (din linia de plan) aceleași verificări (magazie, maxim pe sezon, interval, pauza); „Salvează · făcut” rămâne butonul de jos |
| Am cumpărat (`AmCumparatStepForm`) | `produs` → `cantitate` | `initialStep: 'cantitate'` (produs dat) = secțiunea produsului deja completată, cu „Schimbă”; vederile `produs-nou`, `data`, `furnizor` în locul secțiunii |
| Analiză nouă (`AnalizaNouaStepForm`) | `parcele` → `prelevare` | la editare (`mode: 'edit'`) la fel, fără analytics |
| Montează capcane (`MonteazaStepForm`) | `tip` → `parcele` → `detalii` | vederea `data` în locul secțiunii |

`useStepForm`, `clientSyncId`, `markSuccess` / `markFailed`, analytics, `closeGuard`, ecranul de reușită: neatinse.

**Teste**: câte un test unitar pe formular (de tipul `StepFormOPagina.test.tsx`): pe desktop toate secțiunile sunt în
pagină, „Salvează” blocat până sunt toate gata, `next()` nu schimbă pagina, `closeGuard` la Esc, aceeași cheie
`client_sync_id` la reîncercare; pe telefon pașii neschimbați. E2E: fiecare se deschide în panoul din dreapta și se
închide fără salvare (Esc și X).

### §A5 Restul modulelor cu listă + fișă / Tabel

| Modul | Pe desktop | Sursa fișei |
|---|---|---|
| **Lucrări** | listă + fișă + Tabel (data, parcele, ce, cine, stare; CSV) | conținutul foii din `LucrariPageClient` (rândurile 284–357) → `LucrareFisa`; acțiunile prin `ActiuniFisa` |
| **Recoltări** | stânga zilele sezonului (kg, culegători), dreapta **fișa zilei** (culegătorii cu kg cal. I / II și lei, apoi cântăririle culegătorului ales = conținutul `CulegatorCantaririSheet`); vederea **Tabel** pe toată lățimea: data, parcelă, culegător, cal. I, cal. II, lei, totaluri, CSV | `RecoltariPageClient`, `CulegatorCantaririSheet` → conținut |
| **Material săditor** | listă + fișă + Tabel (client, data, soiuri, bucăți, total, stare livrare; CSV) | modulul **nu e refăcut** (are foile lui vechi, nu e în `KIT_RULE_DIRS`): fișa de desktop e nouă, cu kitul, peste aceleași date și aceleași acțiuni (Marchează livrată = `DeliverSheet`, Editează = `ComandaButasiWizard`); telefonul rămâne cum e (întrebarea 13) |
| **Notificări** | listă (gruparea din `group.ts`) + detaliu (textul întreg, ziua, „Deschide” = `href`, marcare citită) | `NotificariPageClient` |
| **Asociația** | **doar carcasa** (rămâne cum e din 35; zona `/asociatie` are bara ei) — confirm (întrebarea 14) | — |

**Fișiere**: noi `src/components/lucrari/LucrareFisa.tsx` + `LucrariDesktop.tsx`, `src/components/recoltari/RecoltariDesktop.tsx`,
`src/lib/recoltari/tabel.ts`, `src/lib/lucrari/tabel.ts`, `src/components/vanzari-butasi/desktop/*` (folder nou în
`KIT_RULE_DIRS`), `src/lib/vanzari-butasi/tabel.ts`, `src/components/notificari/NotificariDesktop.tsx`; modificate
paginile respective.

**Teste**: unitare pe tabele (Lucrări, Recoltări, Material săditor); e2e la 1280 / 1440: lista + fișa cu `?id=`, Tabel +
CSV, „text în chenar”.

### §A6 Profitul estimat pe fișa parcelei

- Doar pe desktop (fișa din panou) și doar la proprietar (`vedeBanii`); la operator interogarea nici nu pornește.
- Aceeași funcție ca în Bani: `profitPeParcele` din `src/lib/rapoarte/profit-parcela.ts`, apoi rândul parcelei.
- Datele: citirea de acum din `rapoarte/page.tsx` (recoltări, vânzări, cheltuieli, `magazie_miscari`, `parcelaIesirilor`)
  se mută într-o funcție comună `citesteDateProfit(supabase, { start, end })` în `src/lib/rapoarte/date-profit.ts`,
  care primește clientul (server sau browser) — folosită de Rapoarte (fără schimbare de rezultat) și de un hook
  `useProfitParcela(parcelaId)` (React Query, cheie sub `['rapoarte', 'profit-parcela', an]`, `enabled` = desktop +
  proprietar). RLS-ul proprietarului e același; fără migrare.
- Cardul „Profit pe parcelă (estimat)” (`TITLU_PROFIT_PARCELA`): venit estimat, plata culesului, tratamentele, rezultatul;
  dedesubt regula (`REGULA_PROFIT_PARCELA`) și rândul „Cheltuielile comune ale fermei (N lei) nu sunt împărțite pe
  parcele”, cu legătura spre Bani și rapoarte. Perioada: **anul curent** (întrebarea 15). Fără preț mediu → „Venitul nu
  se poate estima: nicio vânzare încasată în <an>”.

**Teste**: unitar pe `citesteDateProfit` (cu un client fals: aceleași rânduri ca înainte pentru Rapoarte) și pe rândul
parcelei; e2e: cardul apare la proprietar pe desktop, lipsește la 360 px.

---

## B. „Zmeurel” scos din cod

### Inventarul (101 fișiere urmărite în `src/`, `scripts/`, `e2e/`, `public/` fără `sw.js`)

Am căutat `zmeurel` fără majuscule cu `git grep` pe `origin/main`. Grupate, cu decizia:

**1. Ce vede omul** — decizia: prin `src/lib/brand.ts` sau scos.

| Unde | Ce | Decizie |
|---|---|---|
| `src/components/pwa/PWAInstallPrompt.tsx` | `iconAlt = 'Zmeurel'` (implicit; promptul e folosit doar de magazin) | scot valoarea implicită, magazinul o dă din `src/app/comanda/` |
| `src/app/manifest.ts` | ramura magazinului (`name: 'Zmeurel'` pe host `comanda.zmeurel.ro`) | **rămâne** (magazinul) — mutată într-o constantă din `src/app/comanda/`, ca excepția să fie folderul magazinului |
| `src/lib/supabase/queries/produse.ts` | potrivește eroarea SQL după textul „…în Zmeurel OS” | potrivesc după începutul mesajului, fără nume („Completează documentele legale înainte de publicarea produselor”) |
| `src/components/landing/story.tsx` | „— Andrei, Ferma Zmeurel, autorul aplicației” | **rămâne** (ferma lui Andrei; întrebarea 7) |
| `src/lib/shop/association/tech-platform.ts` + `AssociationShopFooter.tsx` + `magazin/asociatie/despre/page.tsx` | constanta `ZMEUREL_TECH_PLATFORM` (valorile vin deja din `brand.ts`) | redenumită `PLATFORMA_TEHNICA` |
| `scripts/perf/compare-perf.mjs` | titlul raportului „Zmeurel OS Performance Comparison”, `user-agent` | `APP_NAME` scris de mână în script (`.mjs`, nu importă TS) → „Caietul Fermei …”, `caiet-perf-compare/1.0` |
| `scripts/perf/report-2026-05-08.html` | raport vechi generat | exclus din verificare (fișier generat, istoric) |
| emailuri, WhatsApp, PDF, CSV, registre, push, metadate, titluri, numele expeditorului | — | **deja curate** (promptul 33: `check:brand` de azi trece); le reverific la §B5 cu regula nouă |

**2. Domeniile conturilor ascunse** — decizia: o singură sursă, `src/lib/auth/domenii-ascunse.ts`.

| Unde | Ce | Decizie |
|---|---|---|
| `src/app/api/auth/beta-guest/route.ts` | creează `guest+<token>@demo.zmeurel.local` | creează `guest+<token>@demo.caietulfermei.local` (`emailDemoNou(token)`) |
| `src/lib/farm-members/operator-link.ts` | `HIDDEN_OPERATOR_EMAIL_DOMAIN`, `hiddenOperatorEmail`, `isHiddenOperatorEmail`, `ownerDisplayName` | `hiddenOperatorEmail` → domeniul nou; `isHiddenOperatorEmail` = `esteEmailOperator` (ambele domenii); exporturile vechi rămân ca alias (folosite în 14 fișiere) |
| `src/lib/notifications/zilnice/ferme.ts` | `DEMO_EMAIL_SUFFIX`, `esteEmailDemo` (folosit și de `demo-cleanup.ts`) | `esteEmailDemo` = cel din `domenii-ascunse.ts` (reexport) |
| `src/lib/tenant/demo-cleanup.ts`, `demo-cleanup-server.ts` | regula „demo doar dacă emailul proprietarului se termină în …”, operatorii din link | prin `esteEmailDemo` / `esteEmailOperator` — ambele domenii |
| detectarea demo: `MaiMultPageClient` (2), `SetariPageClient`, `ContPageClient`, `settings/demo/page.tsx`, `start/ferma/page.tsx`, `StartPageClient` (`DEMO_EMAIL_SUFFIX`), `invite/[token]/page.tsx`, `PrimiiPasi`, `UserProfileMenu`, `BandaInstalare`, `useDemoBannerVisible` (azi cu `includes`!), `echipa/drepturi.ts` | `endsWith('@demo.zmeurel.local')` scris de mână | toate → `esteEmailDemo(email)` (și `useDemoBannerVisible` trece de la `includes` la `endsWith` normalizat) |
| `scripts/cleanup-demos.ts` | `endsWith('@demo.zmeurel.local')` | `esteEmailDemo` (import din `src/`) |
| `scripts/sensitive-hardcoding-guard.mjs`, `scripts/check-staging-readiness.mjs` | listele de domenii permise | adaug domeniile noi, păstrez vechile (excepție: liste de domenii) |
| `src/lib/shop/notify-farmer-shop-order.ts` (comentariu), `e2e/operator-demo.spec.ts` (comentariu) | — | text actualizat la „domeniile operatorilor din link” |

**3. Chei în browser** — decizia: nume noi `caiet_*` / `caiet:*` / `caiet-*`, citirea celei vechi prin helperul unic
`src/lib/storage/chei.ts`.

| Cheie veche | Unde | Stocare |
|---|---|---|
| `zmeurel_last_context` | `useLastDashboardContext.ts` | local |
| `zmeurel_app_first_seen`, `zmeurel_push_prompt_dismissed_at` | `PushPermissionBanner.tsx` | local |
| `zmeurel_instalare` | `lib/pwa/instalare.ts` | local |
| `zmeurel:primii-pasi-ascuns:<utilizator>` | `lib/dashboard/primii-pasi.ts` | local |
| `zmeurel_start_onboarding_seen_v1…` | `lib/demo/onboarding-storage.ts` | local |
| `zmeurel_demo_seed_attempted` | `lib/demo/onboarding-storage.ts` | session |
| `zmeurel_demo_in_lucru` | `StartPageClient.tsx` | session |
| `zmeurel:livrari:nav-app`, `zmeurel:livrari:no-answer` | `lib/livrari/prefs.ts` | local |
| `zmeurel:plan:intrebari-amanate` | `lib/plan/usePlan.ts` | local |
| `zmeurel:schema-features:<url>` | `lib/schema-features.ts` | local |
| `zmeurel_session_id` | `lib/analytics/session.ts` | session (id-ul sesiunii de analytics: se copiază, deci sesiunea continuă) |
| `zmeurel-association-cart-v1` | `AssociationCartProvider.tsx` (magazinul asociației, nu al lui Andrei) | session |
| **rămân** `zmeurel_c_*`, `zmeurel_customer_*` | `src/app/comanda/` | magazinul |
| **rămân** `zmeurel_notif_asked`, `zmeurel_notif_session` | `lib/shop/useNotificationPrompt.ts`, folosit doar de magazin (`ShopClient`, `ShopNotifPrompt`) | magazinul — fișierele se mută sub excepția magazinului |
| eveniment `zmeurel:demoBannerDismissed` | `useDemoBannerVisible.ts` | nu e stocare (`CustomEvent`) → `caiet:demoBannerDismissed` direct |

Helperul: `cheieVeche(nou)` = aceeași cheie cu prefixul `caiet` înlocuit cu `zmeurel` (o singură regulă, merge și pentru
cheile cu sufix). `citeste(storage, nou)`: dacă `nou` lipsește și `vechi` există → copiază în `nou`, șterge `vechi`,
întoarce valoarea; o singură dată. `scrie(storage, nou, v)`, `sterge(storage, nou)` (le șterge pe amândouă). Fără
`window` (server) sau cu stocare blocată (Safari privat) → `null`, fără excepție.

**4. Antetele interne** — decizia: `x-caiet-*` dintr-o dată.

| Unde | Ce | Decizie |
|---|---|---|
| `src/proxy.ts` (16), `(dashboard)/layout.tsx` (7), `settings/echipa/page.tsx`, `DashboardAuthContext.tsx` (comentariu) | `x-zmeurel-user-id`, `-user-email`, `-tenant-id`, `-member-role`, `-member-modules`, `-access-module`, `-access-level`, `-access-level-<modul>` | constante într-un singur loc (`src/lib/auth/proxy-headers.ts`: `ANTET.userId` …), toate `x-caiet-*` |
| `src/lib/auth/proxy-headers.ts` | ștergerea la intrare a antetelor venite din browser | se șterg **ambele** prefixe (`x-caiet-` și `x-zmeurel-`), cu excepțiile trimise de client |
| `src/lib/auth/destructive-action-step-up-contract.ts` | `x-zmeurel-step-up-token` (trimis de client la ștergeri) | `x-caiet-step-up-token`; serverul îl citește pe cel nou, apoi pe cel vechi (un tab deschis cu JS-ul vechi nu pică la „Șterge ferma”); ambele scutite de ștergere în proxy |

**5. Service worker / push, alte marcaje** — decizia:

| Unde | Ce | Decizie |
|---|---|---|
| `src/lib/notifications/send-push.ts` | `tag: zmeurel-<tip>` | `caiet-<tip>` (doar gruparea notificărilor; o notificare veche rămasă pe ecran nu e înlocuită de una nouă de același tip — o dată) |
| `src/lib/notifications/send-push.ts` | `DEFAULT_VAPID_SUBJECT = mailto:noreply@zmeurel.local` | `APP_URL` (subiectul e doar contactul pentru serviciul de push; abonamentele țin de cheia publică, nu se pierd) |
| `next.config.js` / `public/push-handlers.js` | numele de cache | **niciun** cache cu „zmeurel” (`pages-cache`, `api-cache`, `supabase-rest` …) → nimic de curățat |
| `scripts/append-push-sw-import.js` | marcaje `__ZMEUREL_PUSH_HANDLERS_*__`, script `@deprecated`, nefolosit nicăieri | îl șterg |
| `src/lib/integrations/google-contacts-push.ts` | `zmeurel-google-push-pending:` — marcaj **scris în bază** (`clienti.google_resource_name`, rezervare temporară) | scriu `caiet-google-push-pending:`, recunosc ambele (o rezervare rămasă de la o rulare întreruptă nu devine „contact Google”) |
| `src/lib/parcele/crop-config.ts`, `formular-parcela.ts` | `[zmeurel:parcel-crops]`, `[zmeurel:harvest-crop]`, `[zmeurel:recoltare-pauza]` — **format de date în `observatii`, citit și de SQL** (`202603122340_atomic_delivery_and_harvest_stock.sql`, regex în funcția stocului) | **rămân** (întrebarea 3): schimbarea ar cere migrare pe funcția stocului și rescrierea notelor existente |
| `scripts/qa/mobile-stability-audit.mjs` | `window.__zmeurelUnhandled` | `__caietUnhandled` |
| `scripts/landing-capturi.mjs` | pune `zmeurel_beta_dismissed` (cheie care nu mai există în `src/`) | scot rândul |
| `scripts/test-tenant-isolation.ts`, `src/tests/rls/tenant-isolation.test.ts` | parola `Zmeurel!…`, domeniul `@zmeurel-rls-test.local` | `Caiet!…`, `@caiet-rls-test.local` |

**6. Analytics** — `event_name` și `module` din `analytics_events`: **niciun** nume nu conține „zmeurel” (am căutat
toate apelurile `track` / `trackEvent`). Nu redenumesc nimic. Singurul lucru atins e cheia de sesiune
`zmeurel_session_id` (grupul 3), copiată, deci `session_id` rămâne același.

**7. Nume interne care rămân (§B4)** — tabelele, funcțiile, politicile, setarea SQL `zmeurel.permite_*` (doar în
migrări), bucket-urile, repo-ul (`zmeurel-os`), proiectul Vercel (`zmeurel-git-…vercel.app`, `zmeurelOS-staging`),
`supabase/config.toml` (`project_id`), variabilele de mediu, `package.json` (`"name": "zmeurel"`, întrebarea 5),
fișierele de migrare vechi, magazinul (`src/app/comanda/`, `public/shop/`, iconițele `shop-*`), redirecționările
(`redirect-domeniu.ts`), `CONTACT_EMAIL` implicit (`brand.ts`), `src/docs/gdpr-data-mapping.md` („fostul Zmeurel OS”,
ca istoric). Mesajele din două funcții SQL vechi conțin „Zmeurel” (`20260405007`: „Doar administratorul Zmeurel
(superadmin)…”, văzut doar de superadmin; `20260406003`: „…în Zmeurel OS”, înlocuit în aplicație de `produse.ts`) —
le las (întrebarea 4). `scripts/seed-production-test-account.mjs` (emailul contului de test și cheile din care se fac
UUID-urile stabile) rămâne (întrebarea 6). Folderele vechi `tests/e2e/` și `tests-e2e/` (nefolosite de nicio
configurație Playwright) nu se ating și nu intră în verificare.

**8. Teste** — date de exemplu („Ferma Zmeurel”, `https://zmeurel.ro/invite/…`, `app.zmeurel.ro/a/…`, `ferma.zmeurel`)
→ nume și adrese neutre (`Ferma Livada`, `caietulfermei.ro`). Rămân, ca excepții, doar testele care verifică
**compatibilitatea**: domeniile vechi (`domenii-ascunse`, `demo-cleanup`, `operator-link`, `zilnice`), cheile vechi
(`chei`), antetele vechi (`proxy-headers`), redirecționarea (`redirect-domeniu`, `brand-origine`), marcajele din note
(`formular-parcela`, `recoltare-pauza`) și magazinul (`src/app/comanda/__tests__`, `b2c-order-helpers`).

### §B2 Domeniile conturilor ascunse

`src/lib/auth/domenii-ascunse.ts`:

```ts
export const DOMENIU_DEMO = 'demo.caietulfermei.local'
export const DOMENIU_OPERATOR = 'operator.caietulfermei.local'
/** Domeniile vechi: conturile create înainte de promptul 36 rămân pe ele (nu se rescriu). */
export const DOMENII_DEMO = [DOMENIU_DEMO, 'demo.zmeurel.local'] as const
export const DOMENII_OPERATOR = [DOMENIU_OPERATOR, 'operator.zmeurel.local'] as const
export function esteEmailDemo(email: string | null | undefined): boolean     // trim + lowercase, endsWith('@' + d)
export function esteEmailOperator(email: string | null | undefined): boolean
export function esteEmailAscuns(email): boolean                               // demo sau operator
export function emailDemoNou(token: string): string                           // guest+<token>@demo.caietulfermei.local
export function emailOperatorNou(id: string): string                          // op-<id>@operator.caietulfermei.local
```

- Potrivirea e pe `@` + domeniu (deci `a@demo.zmeurel.local.ro` și `demo.zmeurel.local@gmail.com` nu sunt demo, ca azi).
- „Retrimite linkul” (reconectare) folosește **același utilizator** — emailul lui vechi rămâne; doar operatorii noi
  primesc domeniul nou.
- Nicio scriere în `auth.users`, `profiles`, `farm_members`. Nicio migrare (vezi „Pe scurt”).
- `CLAUDE.md` (secțiunile „Numele platformei”, „Auth & Middleware”, curățarea demo-urilor) actualizat: domeniile noi,
  ambele recunoscute.

**Teste** (`src/lib/auth/__tests__/domenii-ascunse.test.ts` + extinderi): ambele domenii demo / operator recunoscute,
cu majuscule și spații; `ion@gmail.com`, `a@demo.zmeurel.local.ro`, `demo.caietulfermei.local@gmail.com` nu;
`emailDemoNou` / `emailOperatorNou` pe domeniul nou; curățarea demo (`demo-cleanup.test.ts` +
`demo-tenant-cleanup.route.test.ts`): o fermă cu proprietar pe domeniul vechi și una pe cel nou sunt amândouă demo,
un email real nu e, operatorii `@operator.*` pe ambele domenii nu sunt semn de fermă reală; `zilnice.test.ts`: ferma demo
pe domeniul nou e sărită; `operator-link.test.ts` pe ambele domenii; **smoke**: demo nou din `/start` → emailul sesiunii
(citit din cookie-ul `sb-…-auth-token` al contextului Playwright) se termină în `@demo.caietulfermei.local`, iar
bannerul demo apare.

### §B3 Chei în browser, cookie-uri, antete, analytics

- **Chei**: `src/lib/storage/chei.ts` (de mai sus) și toate cheile din grupul 3 trecute pe el. Test
  `src/lib/storage/__tests__/chei.test.ts`: veche → nouă o singură dată (a doua citire nu mai atinge cheia veche), nouă
  existentă câștigă și cheia veche se șterge, `sterge` le scoate pe amândouă, cheile cu sufix, `sessionStorage`,
  stocare care aruncă excepție. Testele existente (`useLastDashboardContext`, `primii-pasi`, `BandaInstalare`,
  `AssociationCartProvider`, `cart-provider-extended`, `e2e/checkout/association-checkout.spec.ts`) trec pe cheile noi,
  plus câte un caz „cheia veche e preluată”.
- **Cookie-uri**: nu există cu „zmeurel” în nume → nimic de făcut; cookie-ul Supabase nu se atinge.
- **Antete**: ca în grupul 4. Test `proxy-headers.test.ts`: `x-caiet-*` și `x-zmeurel-*` trimise din browser sunt șterse
  amândouă (inclusiv `x-*-access-level-<modul>`), step-up-ul (nou și vechi) trece, antetele puse de proxy ajung la
  pagină pe `x-caiet-*`, cookie-urile sesiunii rămân pe răspuns.
- **Analytics**: neschimbate (grupul 6).
- **Service worker / push**: ca în grupul 5; `public/sw.js` nu se atinge (nu se comite).

### §B1 Ce vede omul

Grupul 1. După §B2–§B3 rămân câteva rânduri; le trec pe `brand.ts` sau le scot. Verific din nou, cu `check:brand` nou,
emailurile, WhatsApp, PDF, CSV, registrele, push, metadatele, titlurile și numele expeditorului.

### §B4 Ce rămâne intenționat

Grupul 7, scris în `CLAUDE.md` („Numele platformei”) și în `scripts/check-brand.mjs` (excepțiile, cu motivul).

### §B5 Verificarea automată

`scripts/check-brand.mjs` rescris pe regula promptului:

- caută `zmeurel` (fără majuscule) în **toate** fișierele urmărite din `src/`, `scripts/`, `e2e/`, `public/` (fără
  `sw.js`) — inclusiv teste și comentarii (azi le sare);
- o listă scurtă de excepții **pe fișier sau folder**, fiecare cu „de ce”:
  - `src/app/comanda/**`, `public/shop/**`, `public/shop-*`, `src/lib/shop/{campaign-mock,b2c-order-helpers,pricing,useNotificationPrompt}.ts` + testele lor, `src/components/shop/ShopNotifPrompt.tsx` — magazinul lui Andrei;
  - `src/lib/redirect-domeniu.ts` + testele lui și `brand-origine.test.ts` — hosturile vechi trebuie cunoscute;
  - `src/proxy.ts` — doar rândul cu `comanda.zmeurel.ro` (domeniul magazinului) și comentariul redirecționării;
  - `src/lib/auth/domenii-ascunse.ts` + testele care verifică domeniile vechi — conturile vechi;
  - `src/lib/storage/chei.ts` + testul lui — preluarea cheilor vechi;
  - `src/lib/auth/proxy-headers.ts` + testul — ștergerea prefixului vechi venit din browser;
  - `src/lib/integrations/google-contacts-push.ts` — marcajul vechi din bază;
  - `src/lib/parcele/crop-config.ts`, `formular-parcela.ts` + testele lor, `recoltare-pauza.test.ts` — marcajele din note, citite și de SQL;
  - `src/lib/brand.ts` — `CONTACT_EMAIL` implicit;
  - `src/components/landing/story.tsx` — ferma lui Andrei (dacă răspunsul la 7 e „rămâne”);
  - `src/docs/gdpr-data-mapping.md` — numele vechi, ca istoric;
  - `scripts/check-brand.mjs` (el însuși), `scripts/sensitive-hardcoding-guard.mjs`, `scripts/check-staging-readiness.mjs` (domeniile vechi în liste; proiectul Vercel / Supabase), `scripts/seed-production-test-account.mjs` (contul de test existent), `scripts/perf/report-*.html` (generat), `scripts/kit-rules.mjs` (comentariul despre magazin);
- `node scripts/check-brand.mjs --lista` rămâne (scrie aparițiile rămase, cu motivul, pentru raport);
- test: `scripts/__tests__/check-brand.test.ts` (sau în raport, dacă testul nu se poate rula din vitest) — un fișier
  temporar cu „zmeurel” într-un folder neexceptat face scriptul să iasă cu 1, unul într-un folder exceptat nu.
- `check:brand` e deja în `npm run check:critical`; îl rulez separat înainte de fiecare push, după §B5.
- `CLAUDE.md`, „Numele platformei”: lista nouă a ce rămâne, domeniile noi, prefixele noi, regula `check:brand`.

---

## Teste (pe scurt)

- **Unitare**, în `include` din `vitest.critical.config.ts`: `actiuni-fisa`, `ActiuniFisa`, tabelele Capcane / Analize /
  Magazia / Lucrări / Recoltări / Material săditor, `calendar`, cele cinci formulare pe o pagină, `date-profit`,
  `domenii-ascunse`, `chei`, `proxy-headers` (rescris), `demo-cleanup` + ruta, `zilnice`, `operator-link`, `check-brand`.
- **E2E desktop** (nou: `e2e/smoke/desktop-36.spec.ts`, proiectele `desktop-1280` / `desktop-1440` din 35, demo nou, fără
  scrieri): fișa comenzii compactă + meniul „⋯”; cele patru file ale Tratamentelor (lista + fișa, `?id=`, Tabel / CSV);
  calendarul; cele cinci formulare se deschid în panou și se închid fără salvare; Lucrări, Recoltări, Material
  săditor, Notificări (lista + fișa, Tabel / CSV); profitul pe fișa parcelei; „text în chenar” pe fiecare ecran nou.
- **Telefonul**: `pasi-principali` (19), `inapoi-foi`, `text-in-chenar` la 360 — neschimbate, trebuie să treacă așa cum
  sunt. `desktop-35.spec.ts` actualizat doar unde fișa comenzii s-a schimbat.
- **Partea B în smoke**: emailul demo pe domeniul nou + bannerul.
- **Capturi** pentru raport: ecranele de la A la 1280 și 1440 px + aceleași la 360 px.

## Riscuri

1. **Antetele `x-caiet-*` dintr-o dată**: proxy-ul și paginile se schimbă în același deploy, deci nu există o perioadă
   amestecată pe server. Singurul antet trimis de client (step-up) e citit pe ambele nume. Testul pe `proxy-headers`
   păzește regula de securitate (nimic `x-caiet-*` / `x-zmeurel-*` din browser nu ajunge la pagină).
2. **Domeniul demo nou și curățarea**: dacă recunoașterea domeniului nou lipsește undeva, demo-urile noi n-ar mai fi
   șterse sau ar primi notificările zilnice. De aceea o singură funcție, folosită peste tot, testată cu ambele domenii,
   și `check:brand` care nu lasă `demo.zmeurel.local` în afara `domenii-ascunse.ts`. Cronul **nu îl apelez**.
3. **Butoanele foii comenzii pe telefon desenate din listă** (§A1): risc de schimbare vizibilă pe telefon. Testul unitar
   pe ordinea etichetelor + `pasi-principali` + `inapoi-foi` la 360. Dacă iese vreo diferență pe care n-o pot evita, las
   foaia de telefon neatinsă și scriu în raport.
4. **Mutările „pure” din Tratamente** (§A2) ating pagini folosite pe telefon (capcane, magazie, plan): aceleași interogări
   și JSX, cu `key` pe id unde foaia are reset la deschidere; testele existente după fiecare.
5. **Material săditor** (§A5): fișa de desktop e nouă (modulul nu e refăcut), deci desktopul și telefonul vor arăta
   diferit până la refacerea lui.
6. **Volumul**: 11 secțiuni. Dacă mă opresc la limita de utilizare, ordinea lasă la final §A3 / §A5 / §A6; scriu în
   raport ce e gata și ce rămâne.

## Raportul de la final

`docs/redesign/raport-36.md`: pe secțiuni, commit-urile, testele, ce n-am putut testa, `check:brand --lista`, capturile
(1280 / 1440 pentru A, 360 ca dovadă pentru telefon).

---

## Întrebări

1. **Prefixele noi**: `caiet_*` / `caiet:*` / `caiet-*` pentru chei, `x-caiet-*` pentru antete, `caiet-<tip>` pentru
   tag-urile push?
   **Recomand: da** (scurte, ca în prompt; „caiet” nu se confundă cu nimic din cod).
2. **Domeniile vechi recunoscute pentru totdeauna?** (conturile vechi de operator din link pot trăi ani)
   **Recomand: da, permanent**, în `domenii-ascunse.ts`; nu le scot nici când nu mai sunt demo-uri vechi (operatorii
   rămân).
3. **Marcajele din note `[zmeurel:parcel-crops]`, `[zmeurel:harvest-crop]`, `[zmeurel:recoltare-pauza]`** (în
   `observatii`, citite și de funcția SQL a stocului):
   **Recomand: rămân**, ca excepție („format de date”). Alternativa — marcaje noi + citirea ambelor + `create or replace`
   pe funcția stocului — cere migrare, iar promptul le permite doar dacă sunt absolut necesare.
4. **Mesajele din două funcții SQL vechi** („Doar administratorul Zmeurel (superadmin)…”, „…în Zmeurel OS”):
   **Recomand: le las acum** (primul îl vede doar superadminul, al doilea e înlocuit în aplicație). Le pot schimba
   într-o migrare `create or replace` separată, dacă vrei.
5. **`package.json` `"name": "zmeurel"`**:
   **Recomand: rămâne** (nume intern, ca repo-ul și proiectul Vercel; nu se vede nicăieri).
6. **`scripts/seed-production-test-account.mjs`** (emailul `zmeurel-prod-visual-test@example.test` și cheile din care
   se fac UUID-urile stabile ale contului de test din producție):
   **Recomand: rămâne**, ca excepție. Schimbarea cheilor ar face alte UUID-uri, iar o nouă rulare ar dubla datele
   contului de test.
7. **Semnătura de pe prima pagină** („— Andrei, Ferma Zmeurel, autorul aplicației”):
   **Recomand: rămâne** (e ferma ta, ca excepție explicită).
8. **Antetul step-up citit și pe numele vechi** (`x-zmeurel-step-up-token`):
   **Recomand: da**, ca un tab deschis înainte de deploy să nu pice la „Șterge ferma” / GDPR; costul e o linie.
9. **Fișa comenzii, acțiunea principală**: „Pune în livrare” (deschisă) / **„Marchează livrată”** (în livrare; azi
   principala e „Vezi în Livrări”, care trece în „⋯”) / „Marchează încasat” (livrată neîncasată); „WhatsApp” din rând =
   mesajul pregătit (confirmă / anunță); „Sună” rămâne în detalii.
   **Recomand: da**, ca în prompt.
10. **Același tipar la celelalte fișe** (Vânzare, Cheltuială, Client, Culegător, Aplicare, Parcelă — meniul „⋯” ca
    dropdown, nu foaie):
    **Recomand: da, la toate șase.**
11. **Plan pe desktop**: lista = „Ce urmează” + planurile anului; fișa = intervenția (cu „Fă acum” / „Sar peste”) sau
    planul întreg; **fără Tabel**. Tabel + CSV la Capcane și Analize (pe lângă Magazia cerută)?
    **Recomand: da** (planul e deja o listă pe stadii, un tabel n-ar adăuga nimic; la capcane și analize tabelul ajută
    la registre).
12. **Calendarul**: săptămânile de la prima aplicare din an (cel târziu 1 martie) până la ultima (cel puțin azi + 4
    săptămâni); trei puncte: stropire, fertirigare / la sol, planificat.
    **Recomand: da.**
13. **Material săditor** (modul nerefăcut): fișă de desktop nouă, cu kitul, peste aceleași date și acțiuni; telefonul
    rămâne cum e.
    **Recomand: da.** Alternativa: doar Tabel + CSV pe desktop, fără fișă, până la refacerea modulului.
14. **Asociația**: doar carcasa (cum e din 35)?
    **Recomand: da**, listă + detaliu pe ecranele ei într-un prompt dedicat (decizia din 35).
15. **Profitul pe fișa parcelei**: perioada = anul curent (1 ianuarie – azi), doar pe desktop, doar proprietarul?
    **Recomand: da** (ca implicitul din Bani; pe telefon fișa nu se schimbă la partea A).
