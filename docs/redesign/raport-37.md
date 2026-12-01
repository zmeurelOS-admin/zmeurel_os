# Raport — promptul 37: desktopul gândit pentru desktop + sezonul butașilor + „Încasează”

Planul aprobat: `docs/redesign/plan-37.md`, cu recomandările la toate cele 17 întrebări și cu cele 5 condiții în plus.
Branch `redesign/37`, din `origin/main` (`49cfe75`). **Fără merge în `main`.** Fișierele s-au adăugat pe nume (fără
`git commit -a`); `public/sw.js` nu e comis. Niciun pachet nou. O singură migrare, **neaplicată** (§5).

## Pe scurt

- **Desktopul (de la 1024 px) are densitatea lui:**
  - text de 13.5 / 12.5 / 12 px, titluri de 18 / 20 px;
  - butoane și câmpuri de 32 px, file de 28 px;
  - antet de 52 px cu banda de cifre și bara de unelte de 46 px pe un singur rând;
  - lista (360 px) și fișa umplu restul ferestrei, fiecare cu derularea ei; **pagina nu mai derulează**.
- Densitatea vine din tokeni `--d-*` și din componentele din `src/components/kit/desktop/`. Componentele de telefon nu
  sunt scalate pe desktop: `check:kit` pică dacă un fișier de desktop le folosește.
- **Telefonul (sub 1024 px) nu s-a schimbat**, în afara celor două excepții cerute la Material săditor: rândul de
  sezon (cu nota „Din sezonul trecut”) și butonul „Încasează”. Detaliile sunt la „Telefonul”.
- **Sezonul butașilor** e calculat în `src/lib/vanzari-butasi/sezon.ts`. Material săditor arată implicit sezonul
  curent, are selectorul de sezon în antet și rândul „Din sezonul trecut”, care apare doar când a rămas ceva.
- **„Încasează”** există la comanda deja livrată:
  - la Material săditor, pe desktop și pe telefon;
  - la Comenzi și la Vânzări, pe desktop.
  - Migrarea pentru istoricul plăților la butași nu e aplicată. Fără ea merge calea de rezervă.

## Commit-uri

| Commit | Secțiune |
|---|---|
| `aa0fd6a` | planul |
| `753996e` | §1, începutul (tokenii, butonul `d`, mutarea în `kit/desktop`) |
| `990933f` | §1 sistemul de desktop |
| `048085a` | §2 tiparul pe Comenzi și Material săditor |
| `f64b2f8` | §4 sezonul butașilor |
| `3b757aa` | §5 „Încasează” + migrarea |
| `8c02678` | §4 corecția regulii de sezon (vezi „Decizii luate pe date”) |
| `9481340` | §3 ecranele, partea 1 |
| `b0bf371` | §3 ecranele, partea 2 (Stocuri, Produse, Setări, `/admin/kit`) |
| `3b2db11` | e2e de desktop 37 și reparațiile găsite de ele |
| (ultimul) | `cn` cu clasele de desktop, testul desktop-36 actualizat, capturile, raportul |

## §1 Sistemul de desktop

- **Tokenii** (`src/app/globals.css`): `--d-fs-*`, `--d-h-control` (32), `--d-h-fila` (28), `--d-h-antet` (52),
  `--d-h-unelte` (46) și ceilalți. Clasele Tailwind sunt `text-d-*`, `h-d-*`, `size-d-*`, `rounded-d` /
  `rounded-d-caseta`. **„Mărimea: Mare”** îi urcă: baza 15 px, controalele 36 px, antetul 56 px.
- **Butonul** rămâne `ui/button.tsx`, cu două mărimi noi: `d` (32 px) și `d-icon`. Butonul neutru are bordură de 1 px.
- **Componentele** (`src/components/kit/desktop/`):
  - refăcute pe densitatea nouă: `AntetPagina` (fostul `AntetDesktop`, acum antetul întreg), `VedereListaDetaliu`,
    `TabelDate`, `AntetFisa`, `ActiuniFisa`; `SectiuneFisa` e acum o `CasetaFisa`;
  - noi: `CorpDesktop`, `BaraUnelte` (ce nu încape trece în „Filtre”; măsurat, nu după puncte de rupere), `RandLista`,
    `PastilaStare`, `GrilaDetalii`, `CasetaFisa`, `TabelMic`, `IstoricMic`, `BandaCifre`, `PlacaCifra`,
    `FileDesktop`, `ChipFiltru` / `ChipuriFiltru`, `CautareLista`, `SelectorMeniu` / `MeniuSortare`, `MeniuActiuni`,
    `MesajUnelte`, `NavigarePerioada`, `CampDesktop` / `SelectDesktop` / `ZonaTextDesktop` / `EtichetaCamp`,
    `PanouIncasare`.
- **Carcasa:**
  - `AppShell desktop="plin"`: lista, fișa și tabelul derulează fiecare.
  - `AppShell desktop="panou"`: pentru tablouri (Acasă, Bani, Stocuri), al căror corp derulează ca un singur panou.
  - Înălțimea paginii = fereastra minus ce e deasupra (bannerul demo). Se remăsoară și când bannerul apare după prima
    desenare (reparație găsită de e2e).
  - `PageHeader` și `ScreenHeader` randează `AntetPagina` pe desktop. Pe telefon, antetul de azi a rămas neschimbat.
- **Bara laterală:** 216 px de la 1024 px, rânduri de 32 px, text de 13.5 px. Între 768 și 1023 px e cea de azi.
- **`check:kit`** (`scripts/kit-rules.mjs`):
  - `d-only` (pe tot `src/`): clasele de desktop sunt permise doar în `kit/desktop/**`, în fișierele cu „Desktop” în
    nume și în `KIT_DESKTOP_MIXED_FILES` (`PageHeader`, `Sidebar`, `button`, fiecare cu motiv);
  - `d-fara-telefon`: fără `BigInput`, `ListRow`, `StatTile`, `Segments`, `FilterPills`, `SummaryRow` și
    `size="touch"` în fișierele de desktop;
  - `d-text-min`: minimum 12 px;
  - `d-tinta-min`: ținte de cel puțin 32 px (excepție marcată cu `data-tinta-mica`, cu motiv);
  - în `KIT_DESKTOP_PENDING_FILES` au rămas doar componentele vechi ale Asociației (`ui/desktop/*`).
- **Documentație:** secțiunea „Desktop” din `docs/redesign/tokens.md`, un paragraf în `CLAUDE.md` și secțiunea „Desktop”
  din `/admin/kit`.
- **Abateri mici de la prototip, ca să respect minimul de 12 px:** titlurile de grup din bara laterală, pastilele și
  `kbd` au 12 px (în prototip 11–11.5 px).

## §2 Tiparul paginii

Comenzi și Material săditor sunt ca în prototip:

- **Antetul:** titlul, comutatoarele, selectorul de sezon (la butași), banda de cifre (banii doar la proprietar),
  căutarea Ctrl K, acțiunile.
- **Bara de unelte:** filele cu număr, căutarea în listă, sortarea, sursele, mesajul de stare, Listă / Tabel.
- **Fișa:** capul cu acțiunile pe o linie, grila pe 3 coloane (2 sub 1280 px) și casetele (soiurile / livrările de
  azi; istoricul / clientul + nota).

La 1440 × 900 și la 1280 × 720, fișa unei comenzi încape fără derulare (măsurat: `scrollHeight == clientHeight`),
iar pagina nu derulează.

## §3 Ecranele de desktop

| Ecran | Ce are acum pe desktop |
|---|---|
| Acasă | `PlacaCifra` (≤ 64 px), apoi graficul și „De făcut azi”, comenzile pe zile (`TabelMic`), producția, vremea, ultimele înregistrări; tabloul derulează ca un panou |
| Comenzi | ca în prototip (§2) |
| Livrări | bandă (opriri, kg, de încasat); opririle în ordine + cele livrate azi ca `RandLista`, fișa comenzii în dreapta; „Pornește în Maps”, „Aranjează traseul” (lista de azi, cu săgețile, în coloana din stânga) |
| Clienți | bandă; file (Toți · Persoane · Patiserii · Magazine · Neîncasat), căutare; fișa cu grila și „Ultimele comenzi” (`TabelMic`) |
| Stocuri | tablou: descompunerea în `GrilaDetalii`, ajustările în `TabelMic`, cultura în antet, Ajustează / Pierdere sus |
| Vânzări | bandă; Luna · Neîncasate, luna cu `NavigarePerioada`; fișa cu grila și un singur „Încasează” |
| Produse | nou pe desktop: listă + fișă + Tabel |
| Material săditor | ca în prototip (§2, §4, §5) |
| Parcele + fișa | căutare, comerciale / personale; fișa: grila (stadiu, recoltat, pe plantă, tratamente), „Actualizează”, jurnalul compact (ultimele 6, „Tot jurnalul”), profitul în grilă |
| Tratamente | filele (Aplicări · Plan · Capcane · Analize · Magazia) în antet; Aplicări: Făcute / Planificate, metoda (chip-uri), Listă · Tabel · Calendar; Plan: două coloane cu derulare proprie; Capcane / Analize pe toată înălțimea |
| Magazia | aceleași file în antet, bandă (produse, pe terminate, valoarea doar la proprietar), listă + fișă / Tabel |
| Recoltări | zilele + fișa zilei (grila, culegătorii în `TabelMic`, clic → cântăririle) / Tabel |
| Lucrări | Făcute / Planificate, fișa cu grila / Tabel |
| Culegători | Activi / Inactivi, fișa cu grila și ultimele zile |
| Bani și rapoarte | `PlacaCifra`, graficul, profitul pe parcelă și registrul în `TabelMic`, caseta sezonului de butași; tablou |
| Cheltuieli + Investiții | filele în antet, perioada în bara de unelte, fișa cu grila / Tabel |
| Notificări | Toate / Necitite, „Marchează toate” în bara de unelte; listă + notificarea |
| Setări | meniul de 216 px cu rânduri de 32 px + pagina, cu antetul compact |
| Asociația, Admin | doar carcasa (antetul compact, prin `PageHeader`) |

**Ce n-am apucat la §3** (rămâne pentru o trecere următoare):

- formularele din paginile Setărilor folosesc încă câmpurile de telefon;
- „De făcut azi” din Acasă și cardurile Planului / Capcanelor / Analizelor din fișe (componentele lor) sunt încă pe
  kitul de telefon;
- panoul de formular de 480 px (`StepForm`) n-a trecut pe `CampDesktop`. E abaterea asumată la întrebarea 4: doar
  butoanele lui sunt compacte.

## §4 Sezonul butașilor

- **Regula** (`src/lib/vanzari-butasi/sezon.ts`, testată): sezonul „N–N+1” începe pe **1 octombrie N, sau mai devreme
  dacă „Da, începem” a fost apăsat înainte**. Sezoanele sunt lipite. Comanda intră în sezon după `data_comanda`.
- **Material săditor:**
  - cifrele, filele și Tabelul arată sezonul curent;
  - selectorul (`?sezon=2025` / `toate`) e în antet;
  - „Din sezonul trecut: n comenzi · x lei de încasat” stă în bara de unelte, doar când rămâne ceva; un clic arată
    exact acele comenzi;
  - pe telefon: rândul de sezon (foaie de jos) și nota galbenă.
- **Acasă:** „din care n din sezonul trecut”.
- **Mementourile de livrare:** rămân pe data livrării, cu „(din sezonul trecut)” în text.
- **Bani:** caseta „Material săditor · sezonul …” (comenzi, valoare, încasat, de încasat, din sezoanele trecute).

### Decizii luate pe date (de verificat de Andrei)

Am citit doar, fără nicio scriere, comenzile de butași ale fermei Zmeurel (condiția 3):

- „Da, începem” a fost apăsat pe **21 noiembrie 2026**, dar comenzile de toamnă au început pe **17 noiembrie**.
- Cu regula din plan (începutul = „Da, începem”), cele 4 comenzi din noiembrie ar fi căzut în sezonul trecut. Pagina
  ar fi arătat „Din sezonul trecut: 2 comenzi · 915 lei”, exact opusul prototipului aprobat (4 comenzi, 915 lei de
  încasat în 2026–2027, nimic din trecut).
- **Am ajustat regula: sezonul începe la cea mai devreme dintre „Da, începem” și 1 octombrie.**
- Cu regula ajustată, cifrele fermei sunt cele din prototip: 4 comenzi în 2026–2027 și 915 lei de încasat.
- Cele 5 comenzi din februarie–martie 2026 cad în 2025–2026. Sunt încasate, deci rândul „Din sezonul trecut” nu
  apare. Există un test cu exact aceste date.

## §5 „Încasează”

- **Material săditor:**
  - desktop: butonul e în capul fișei, cât restul > 0, și deschide o fereastră cu suma precompletată cu restul (sau o
    parte) și data;
  - telefon: buton pe card și foaie de jos;
  - doar la proprietar: operatorul nu vede butonul, iar cererea plăților nu pornește (`enabled: esteProprietar`).
- **Migrarea `supabase/migrations/20261201100000_incasari_butasi.sql` — NEAPLICATĂ:**
  - creează `vanzari_butasi_plati`, cu doar politica de citire pentru proprietar / superadmin (fără insert / update /
    delete), și RPC-ul `adauga_plata_butasi` (atomic, idempotent pe cheia plății, refuză suma peste rest și comanda
    anulată), cu `revoke ... from public, anon` / `grant ... to authenticated, service_role`;
  - semnăturile funcțiilor folosite sunt verificate în migrări și scrise în antetul fișierului (condiția 1).
- **Fără migrare (calea de rezervă):** se scrie `avans_suma = vechi + suma`, condiționat pe `avans_suma` vechi. Dacă nu
  se actualizează niciun rând, apare „Comanda s-a schimbat între timp, reîncarcă” și nu se reîncearcă (testat,
  condiția 2).
- **Comenzi (desktop):** „Încasează” deschide același panou:
  - tot restul, azi: `mark_comanda_incasata`, ca înainte;
  - o parte sau altă zi: `adauga_plata_vanzare` pe vânzarea comenzii.
- **Vânzări (desktop):** „Marchează încasat azi” și „A dat doar o parte…” sunt acum un singur „Încasează”. Pe telefon
  nu s-a schimbat nimic.
- **Operatorii** cu drept de scriere pe Comenzi / Vânzări își păstrează încasarea de până acum (dreptul existent din
  RPC). Condiția 5 am aplicat-o butașilor, unde banii sunt doar ai proprietarului, și cifrelor de bani din benzile de
  antet.

## Teste

- **Înainte de fiecare push** am rulat lint, typecheck, `check:kit`, `check:brand` și build. Toate au trecut.
- **Unitare** (`npm run test:critical:unit`): la ultima rulare, **1515 teste în 194 de fișiere, toate verzi**.
  - La rulările intermediare au picat câteva teste: `ComenziDinMesajSheet`, `notificari-zilnice`,
    `FormulareOPagina36`, `LucrareStepForm.altele`, `PierdereStocForm`. Erau depășiri de 5 s sub încărcare (au rulat în
    paralel cu build-ul sau cu e2e). Rulate separat au trecut de fiecare dată, iar la ultima rulare completă nu a picat
    niciunul.
  - Teste noi:
    - componentele de desktop (`Desktop37.test.tsx`: bara de unelte cu „Filtre”, filele, grila, rândul, tabelul mic,
      banda, antetul sub 1024 px, lista + fișa în corp, ordinea meniului);
    - regulile `d-*` din `check:kit` (`kit-rules.test.ts`);
    - sezonul butașilor (`sezon.test.ts`, inclusiv datele reale ale fermei Zmeurel, citite);
    - mementourile (`delivery-reminders.test.ts`);
    - încasarea: validarea (`incasare-37.test.ts`), RPC-ul și calea de rezervă cu „Comanda s-a schimbat între timp”
      (`incasari-butasi.test.ts`), fișa și panoul (`Incaseaza37.test.tsx`);
    - `cn` cu clasele de desktop (`cn-desktop-37.test.ts`).
- **E2e de desktop** (`e2e/smoke/desktop-37.spec.ts`), **7/7 verzi**:
  - la 1440 × 900 și la 1920 × 1080, pe Material săditor, Comenzi, Livrări, Parcele, Tratamente, Vânzări, Cheltuieli,
    Clienți și Lucrări: antetul are 52 px, pagina nu derulează, fișa primului element are
    `scrollHeight <= clientHeight`, iar primul rând e vizibil;
  - la 1280 × 800, pe 22 de ecrane: bara de unelte are 46 px și nu are conținut ascuns;
  - „text în chenar” la 1280, 1440 și 1920, pe 22 de ecrane;
  - selectorul de sezon apare, iar rândul „Din sezonul trecut” lipsește când nu rămâne nimic.
- **Setul smoke complet** (`npm run test:e2e:smoke`): 55 de teste au trecut. Unul a picat în desktop-36, testul de
  profit pe fișa parcelei, pentru că textul s-a scurtat în 37; am actualizat testul. Din cauza lui, celelalte 9 teste din
  același fișier nu au rulat. Am rulat apoi din nou desktop-36: **17/17 verzi**.
- **Reparații găsite de e2e:**
  - pagina nu se remăsura când bannerul demo apărea după prima desenare (Tratamente derula cu 56 px);
  - fișa parcelei era prea lungă (jurnalul arată acum ultimele 4 intrări, cu „Tot jurnalul” în titlu, iar regula
    profitului stă în `title`);
  - „Caută…” se tăia pe antetul plin (acum dispare „Ctrl K”);
  - **`tailwind-merge` ștergea clasele `text-d-*`** lângă o culoare de text, așa că textul de desktop rămânea la 16 px.
    Am adăugat clasele în configurarea lui `cn`, cu test.
- **Scurtarea intenționată cu „…”** (numele și a doua linie din rânduri, etichetele plăcilor, „Ultimele înregistrări”)
  e marcată cu `data-text-scurtat`, are textul întreg în `title` și e trecută ca excepție, cu motiv, în
  `e2e/smoke/text-in-chenar.ts`. Prototipul aprobat scurta la fel.

## Telefonul

- Componentele de desktop se randează doar cu `useEsteDesktop()`. `PageHeader`, `ScreenHeader` și `AppShell` dau pe
  telefon exact DOM-ul de înainte. Ramurile de desktop scoase din paginile de telefon (Magazia, Notificări) erau deja
  `null` pe telefon.
- **Testele de telefon trec neschimbate:**
  - `pasi-principali`, inclusiv bara de jos cu 5 taburi la 375 px;
  - `inapoi-foi`;
  - `text-in-chenar` la 360 și la 360 cu „Mărimea: Mare”;
  - testul de 360 px din desktop-36 (fișa parcelei fără profit, foaia comenzii cu butoanele ei).
- **Capturile la 360 px** (`capturi-37/360-*`) au aceeași așezare ca cele din 36. Le-am comparat vizual pe Comenzi și
  pe Material săditor.
  - **Nu se pot compara pixel cu pixel.** Demo-ul e altul (alte date și zile), capturile din 37 sunt noaptea, cu
    ecran 2× și cu bannerul demo, iar cele din 36 ziua, fără banner.
  - **Singurele diferențe de structură sunt cele cerute**, la Material săditor: rândul „Sezonul 2026–2027 · schimbă”
    deasupra cifrelor. Nota „Din sezonul trecut” și butonul „Încasează” de pe card apar doar când există comenzi de
    acel fel, iar demo-ul n-are comenzi de butași.
  - N-am găsit alte diferențe.

## Ce n-am putut testa

- **„Încasează” pe date reale, de capăt la capăt** (desktop și telefon), mai ales cu migrarea aplicată. Demo-ul n-are
  comenzi de butași, iar testele n-au voie să scrie decât în demo, deci logica e testată unitar (RPC-ul, calea de
  rezervă, panoul). Același lucru la Comenzi / Vânzări, unde nu am făcut încasări în e2e.
- **Material săditor cu comenzi pe desktop** (fișa, „Din sezonul trecut”, selectorul cu mai multe sezoane), din același
  motiv. Așezarea fișei e testată unitar (`Incaseaza37.test.tsx`), iar regula sezonului pe datele fermei, citite.
- **Migrarea `20261201100000_incasari_butasi.sql`** nu e aplicată. N-am rulat-o nicăieri, conform regulilor.
- **Rămase pe kitul de telefon pe desktop** (vezi §3): formularele din Setări, „De făcut azi” din Acasă, conținutul
  fișei unei aplicări de tratament (`continutAplicare`), cardurile din fișa parcelei (întrebarea stadiului, culesul și
  analiza), panoul de formular (pașii lui). Funcționează și încap, dar nu au încă densitatea nouă.

## Capturi

`docs/redesign/capturi-37/` (71 de imagini, făcute cu `CAPTURI_37=1 npx playwright test -c
playwright.smoke.config.ts capturi-37`, demo nou, nimic scris):

- **1440 × 900 și 1920 × 1080** (`1440-*`, `1920-*`), noaptea, pentru fiecare ecran de desktop:
  - Acasă, Comenzi (+ Tabel), Livrări, Clienți, Stocuri, Vânzări, Produse, Material săditor, Parcele;
  - Tratamente (+ Tabel, Calendar, Plan, Capcane, Analize), Magazia;
  - Recoltări, Lucrări, Culegători, Bani și rapoarte, Cheltuieli, Notificări, Setări (+ Ferma), Asociația, Admin.
- **Zi și noapte la 3 ecrane, 1440:** `1440-zi-*` / `1440-noapte-*` pentru Material săditor, Comenzi și Acasă.
- **Telefon, 360 px** (`360-*`): ecranele din capturile 36, plus Acasă.
