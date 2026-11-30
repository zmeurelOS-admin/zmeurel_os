# Planul promptului 37 — desktopul gândit pentru desktop + sezonul butașilor + „Încasează”

Branch `redesign/37`, din `origin/main` (`49cfe75`, promptul 37 + prototipul). Acest commit conține **doar planul**.
După aprobare: implementez pe același branch, commit + push după fiecare secțiune, **fără merge în `main`**.

Ținta: `docs/redesign/mockups/desktop-compact-prototip.html`, văzut la 1440 × 900 (Material săditor și Comenzi,
zi și noapte). Ce am reținut din el:

- antet de 52 px și bară de unelte de 46 px; lista și fișa încep la 98 px de sus și umplu restul;
- lista are 360 px, rânduri de ~56 px (nume + sumă / nume + kg, o linie de detalii, starea);
- fișa are capul pe o linie, grila 3 × 3 și două casete (tabelul soiurilor / livrările de azi + istoricul / clientul
  + nota);
- o comandă obișnuită încape întreagă la 1440 × 900 și rămâne loc liber dedesubt.

**Telefonul (sub 1024 px) nu se schimbă.** Componentele de desktop se randează doar cu `useEsteDesktop()`, ca în 35 / 36
(memoria „desktop doar randat pe desktop”). Excepțiile cerute de prompt, singurele schimbări pe telefon:
regulile de calcul ale sezonului de butași (cifrele și filele), rândul selectorului de sezon și „Încasează” la
Material săditor (§4, §5).

---

## §1 Sistemul de desktop (fundația)

### 1.1 Mecanismul: tokeni `--d-*` + componente doar de desktop

Recomand **tokeni noi în `globals.css` / `theme.css`, expuși ca clase Tailwind, folosiți doar de componentele de desktop**.
Nu folosesc un atribut `data-densitate` pe carcasă care să schimbe tokenii existenți (`--touch-control-h`,
`--kit-fs-*`) sub `lg:`. Motivul: acela ar scala componentele de telefon randate pe desktop, adică exact „scalarea CSS
peste componentele de telefon” pe care promptul o interzice. Ar strica și ecranele vechi (Asociația, Admin).

Tokenii (valorile din prototip):

| Token | Valoare | Clasa Tailwind | Unde |
|---|---|---|---|
| `--d-fs-titlu` | 18 px | `text-d-titlu` | titlul paginii (`h1`) |
| `--d-fs-fisa` | 20 px | `text-d-fisa` | titlul fișei (`h2`) |
| `--d-fs-cifra` | 15 px | `text-d-cifra` | cifrele din bandă |
| `--d-fs-baza` | 13.5 px | `text-d-baza` | text de bază, butoane, câmpuri, celule |
| `--d-fs-secundar` | 12.5 px | `text-d-secundar` | a doua linie din rând, context |
| `--d-fs-eticheta` | 12 px | `text-d-eticheta` | etichete, capete de tabel, pastile, contoare |
| `--d-h-control` | 32 px | `h-d-control` | butoane, câmpuri, rânduri de meniu, rândurile barei laterale |
| `--d-h-fila` | 28 px | `h-d-fila` | file / segmente, chip-uri |
| `--d-h-antet` | 52 px | `h-d-antet` | antetul paginii |
| `--d-h-unelte` | 46 px | `h-d-unelte` | bara de unelte |
| `--d-pad` | 12 px | `p-d` / `px-d` | interiorul casetelor |
| `--d-raza` | 7 px | `rounded-d` | butoane, câmpuri, file |
| `--d-raza-caseta` | 9 px | `rounded-d-caseta` | casete, grila, meniuri |
| `--d-icon` | 15 px | `size-d-icon` | iconițele din butoane (16 px în bara laterală) |
| `--d-lista` | 360 px | `w-d-lista` | coloana listei (340 px la 1024–1279 px) |
| `--d-panou` | 480 px | `w-d-panou` | panoul de formular |
| `--d-sidebar` | 216 px | — | bara laterală de la 1024 px |

- Culorile rămân tokenii canonici (`bg-surface`, `text-fg`, `border-border`, `bg-primary-soft` …). Fără hex, fără
  `dark:`. Zi și noapte vin automat.
- **„Mărimea: Mare”** (`html[data-density='large']`): tokenii `--d-*` cresc și ei: baza 15 px, controalele 36 px,
  antetul 56 px. Fără asta, setarea n-ar avea efect pe desktop (întrebarea 3).
- **Contrast ridicat:** doar culori, ca acum. Nimic nou.

### 1.2 Componentele de desktop (folder nou `src/components/kit/desktop/`, exportate din `@/components/kit`)

Refăcute pe densitatea nouă (aceleași nume și aceleași props unde se poate, ca modulele să nu se rescrie de două ori):

| Componentă | Ce devine |
|---|---|
| `AntetDesktop` → **`AntetPagina`** | antetul întreg de 52 px: `h1` (18 px), comutatoarele paginii, selectorul de sezon, `BandaCifre`, apoi spațiu, `CampCautare` (32 px, 220 px lățime, „Ctrl K”), acțiunile (32 px, principala colorată). `PageHeader` îl folosește pe desktop în locul lui `CompactPageHeader` (pe telefon DOM-ul `PageHeader` rămâne identic). |
| `VedereListaDetaliu` | grilă `360px 1fr` pe toată înălțimea corpului. Lista și fișa au fiecare derularea lor, fără card rotunjit, fără `sticky`. Rândul ales are fundal `primary-soft` și bordura stângă de 3 px. Tastatura (săgeți, Home / End, Enter) și `?id=` rămân ca acum. |
| `AntetFisa` | un rând: `h2` 20 px, starea, contextul mic (12.5 px), spațiu, acțiunile. Sub 1280 px acțiunile trec sub titlu, tot pe un rând. |
| `ActiuniFisa` | butoane `size="d"` (32 px), meniul „⋯” cu rânduri de 32 px și text de 13.5 px. Logica (principala / rând / meniu, periculoasele la final cu roșu) nu se schimbă. |
| `TabelDate` | pe toată înălțimea corpului, cu derulare proprie, capul fix (`sticky top-0`), totalurile fixe jos, rândurile cu 7 px pe verticală. CSV-ul, sortarea, selecția și paginarea rămân. Bara lui de sus (export, acțiuni în bloc) intră în `BaraUnelte`. |
| `SectiuneFisa` | înlocuită pe desktop de `CasetaFisa`. Rămâne pentru telefon / ecranele vechi. |

Noi:

| Componentă | Rol |
|---|---|
| **`PaginaDesktop`** | carcasa paginii pe desktop: `AntetPagina` + `BaraUnelte` (opțională) + corpul `flex-1 min-h-0 overflow-hidden`. Înălțimea e `100dvh − bannerul demo` (variabila `--banner-offset`, pusă de bannerul care azi dă `bannerOffset` barei laterale). **Pagina nu mai derulează**, derulează doar lista / fișa / tabelul. Pentru tablouri (Acasă, Bani, Stocuri, Setări) corpul derulează el, ca un singur panou. `AppShell` o folosește singur pe desktop când modulul îi dă `desktop={…}`. Modulele nerefăcute rămân pe `AppShell` de azi. |
| **`BandaCifre`** + `Cifra` | 2–4 cifre pe o linie: cifra de 15 px și eticheta de 13 px. `ton="avertizare"` pentru banii de încasat. Cifrele de bani nu se dau la operator (le filtrează modulul, ca azi). |
| **`BaraUnelte`** | un singur rând de 46 px cu sloturile: `file`, `cautare`, `sortare`, `filtre` (chip-uri), `mesaj` (ex. „Din sezonul trecut…”), `vedere` (Listă / Tabel / Calendar), `dreapta` (export CSV, acțiuni în bloc). **Ce nu încape** (măsurat cu `ResizeObserver`, nu cu puncte de rupere fixe) trece, în ordinea `filtre` → `sortare` → `mesaj`, într-un meniu „Filtre (n)”. Nu trece niciodată pe al doilea rând. |
| **`FileDesktop`** | filele / segmentele de 28 px cu număr (`role="tablist"` sau `radiogroup`, ca `Segments`), stilul `.tabs` din prototip. Înlocuiește `Segments` / `FilterPills` pe desktop. |
| **`ChipFiltru`** | chip de 28 px (`aria-pressed`), cu număr. |
| **`CautareLista`** | câmp de 30 px, 230 px lățime, iconița de lupă, Esc golește. |
| **`MeniuSortare`** | buton de 32 px cu iconița de sortare și eticheta ordinii, plus meniul (`DropdownMenu`). |
| **`MeniuActiuni`** | meniul derulant comun (`DropdownMenu` din `radix-ui`, deja instalat): rânduri de 32 px, separator, `pericol`. Îl folosesc `ActiuniFisa`, `MeniuSortare`, „Filtre” și selectorul de sezon. |
| **`RandLista`** | rândul standard din listă: nume (13.5 px, semibold, tăiat cu „…”), valoarea în dreapta (cifre tabulare), o linie de detalii (12.5 px), starea (`PastilaStare`). ~56 px. |
| **`PastilaStare`** | `StatusPill` mic: 12 px, înălțime 18 px, aceleași tonuri. |
| **`GrilaDetalii`** | cheie–valoare pe 3 coloane (2 sub 1280 px), cu bordură de 1 px între celule, ca `.grid` din prototip. Elementele au `{ eticheta, valoare, lat?: 2 | 3, ton?: 'avertizare' | 'succes' }`. |
| **`CasetaFisa`** | casetă cu titlu mic (13 px, `text-fg-muted`), legătura din dreapta („Fișa clientului”) și conținutul, fără padding implicit când conține un tabel. Mai multe titluri în aceeași casetă (Istoric / Notă) se fac cu `CasetaFisa.Sectiune`. |
| **`TabelMic`** | tabel simplu în casetă: cap 12 px, celule 13.5 px cu 7 px pe verticală, coloanele numerice aliniate la dreapta, rândul de total îngroșat. |
| **`IstoricMic`** | lista din „Istoric” (data în stânga, 58 px, textul în dreapta). |
| **`PlacaCifra`** | placă joasă (≤ 64 px) pentru tablouri (Acasă, Bani): cifra de 18 px, eticheta de 12.5 px, tonul. Înlocuiește `StatTile` pe desktop. |
| **`CampDesktop`** / **`SelectDesktop`** / **`ZonaTextDesktop`** | câmpurile de 32 px (zona de text crește), cu text de 13.5 px și eticheta deasupra (12 px). Pentru panoul de formular și pentru „Încasează”. |
| **`SelectorSezon`** | butonul „Sezonul 2026–2027 ▾” cu `MeniuActiuni` (§4). |

**Butonul rămâne unul singur** (`ui/button.tsx`). Adaug mărimile `d` (32 px, `px-3`, text 13.5 px, iconița 15 px) și
`d-icon` (32 × 32). Variantele `primary` / `neutral` / `danger` / `quiet` rămân aceleași. Nu e nevoie de un
`ButonDesktop` separat: `cva` primește curat o mărime nouă. **Câmpurile** au nevoie de componente noi
(`CampDesktop`): `BigInput` are logica lui de telefon (17 px, 56 px, tastatura din aplicație), iar o mărime compactă
pe el ar însemna exact scalarea pe care promptul o interzice.

**Componentele de telefon nu se mai folosesc pe desktop** acolo unde au echivalent: `StatTile` / `StatHero` →
`PlacaCifra` / `BandaCifre`; `Segments` / `FilterPills` → `FileDesktop` / `ChipFiltru`; `ListRow` → `RandLista`;
`SummaryList` / `SummaryRow` → `GrilaDetalii` / `TabelMic`; `ActionCard` / `Tile` → butoane `d` sau rânduri;
`BigInput` → `CampDesktop`; `SectiuneFisa` → `CasetaFisa`; `Button size="touch"` → `size="d"`.

### 1.3 Bara laterală (`src/components/layout/Sidebar.tsx`)

- De la 1024 px: 216 px lățime (`--sidebar-width`), rânduri de 32 px, text de 13.5 px, iconițe de 16 px, titlurile de
  grup de 12 px, logo-ul și ferma ca în prototip. Restrânsă rămâne la 64 px.
- **Între 768 și 1023 px rămâne cum e** (232 px, mărimile de azi), fiindcă acolo e „telefon” după regula promptului
  (întrebarea 2).

### 1.4 `check:kit` și documentația

- **Regulile de telefon rămân neschimbate:** 13 px, tokenii canonici, straturile.
- Reguli noi în `scripts/kit-rules.mjs`, pentru „fișierele de desktop”: `src/components/kit/desktop/**`, orice
  `*Desktop*.tsx` și fișierele din lista nouă `KIT_DESKTOP_FILES`.
  - `d-only`: clasele `text-d-*` / `h-d-*` / `w-d-*` / `rounded-d*` sunt permise **doar** în fișierele de desktop.
    Așa, 12 px nu poate ajunge pe telefon.
  - `d-fara-telefon`: un fișier de desktop nu importă `BigInput`, `ListRow`, `StatTile`, `StatHero`, `ActionCard`,
    `Tile`, `Segments`, `FilterPills`, `SummaryRow`, `SummaryList`, `SectiuneFisa` și nu folosește `size="touch"`,
    `"touch-lg"` sau `"icon-touch"`.
  - `d-text-min`: în fișierele de desktop, textul scris direct (`text-[…px]`) sub 12 px pică. Excepția e `kbd` din
    căutare, tot 12 px.
  - `d-tinta-min`: butoanele / elementele apăsabile din fișierele de desktop nu au înălțime sub 32 px. Verificarea e
    statică, pe `h-[…]` / `h-6` / `h-7` lângă `onClick` / `button`; restul îl prinde e2e-ul.
- Mici abateri de la prototip, ca să respect minimul de 12 px: titlurile de grup din bara laterală (11 → 12 px),
  pastilele (11.5 → 12 px) și `kbd` (11 → 12 px).
- Scriu secțiunea **„Desktop”** în `docs/redesign/tokens.md` (tokenii, componentele, regulile, ce nu se mai folosește pe
  desktop) și un paragraf în `CLAUDE.md` (sub „Kitul de componente”). Adaug pagina vie `/admin/kit` cu o secțiune
  „Desktop” (zi și noapte).

**Teste unitare §1:** `BaraUnelte` (ce nu încape trece în „Filtre”, fără al doilea rând, cu `ResizeObserver`
simulat), `GrilaDetalii` (3 / 2 coloane, `lat`), `FileDesktop` (ARIA, numere), `RandLista`, `TabelMic` (total),
`AntetPagina` (nu se randează sub 1024 px), `VedereListaDetaliu` (testele de azi trec, plus derularea proprie),
`TabelDate` (testele de azi trec), regulile noi din `check:kit` (fișiere-exemplu care trebuie să pice sau să treacă).

---

## §2 Tiparul paginii de desktop (pe Material săditor și Comenzi, ca în prototip)

```
┌ bara laterală 216 ┬ AntetPagina 52 px: Titlu · [comutatoare] · [sezon] · banda cifre ······ Caută… Ctrl K · [acțiuni] ┐
│                   ├ BaraUnelte 46 px: [file n] [caută în listă] [sortare] [chip-uri] ····· [mesaj] [Listă|Tabel]     ┤
│                   ├ listă 360 px (derulare proprie) ┬ fișa (derulare proprie)                                         ┤
│                   │ n comenzi · sezonul 2026–2027   │ Titlu  [stare]  context ········· [Principala][…][…][⋯]           │
│                   │ RandLista …                     │ GrilaDetalii 3 col                                                │
│                   │                                 │ CasetaFisa (TabelMic)        │ CasetaFisa (Istoric / Notă)        │
└───────────────────┴─────────────────────────────────┴───────────────────────────────────────────────────────────────────┘
```

- **Antetul** e `AntetPagina`, prin `PageHeader` (props noi: `cifre`, `selector`). Pe telefon, `PageHeader` randează
  exact ce randează azi.
- **Bara de unelte**, la Material săditor: `De livrat · Luna asta · Toate` (cu numere), „Client sau soi”, sortarea
  (Cele mai noi / vechi / Livrare / De încasat), sursele (chip-uri), „Din sezonul trecut…”, Listă / Tabel. La Comenzi:
  `Toate · Azi · Mâine · Săptămâna · De pregătit · În livrare · Neîncasate`, „Client, telefon, adresă”, Listă /
  Tabel. Cele 7 file încap la 1280 px: le-am măsurat în prototip, cu 6 file și căutarea, la ~1060 px. Dacă nu încap,
  căutarea se strânge la 160 px înainte să intre ceva în „Filtre”.
- **Fișa Material săditor**:
  - capul: titlul, starea, „comandată 17 nov. · WhatsApp”, apoi butoanele:
    - Marchează livrată (principala, cât nu e livrată);
    - Încasează (cât restul > 0);
    - Editează;
    - WhatsApp (dacă are telefon);
    - în „⋯”: Mută data livrării, Salvează contactul, Copiază adresa, Anulează, Șterge;
  - grila: Livrare, Telefon, Butași, Adresă (lat 2), Total, Avans / încasat, De încasat (avertizare), Sursa;
  - casetele: Soiurile (`TabelMic` cu total) și Istoric (comanda, încasările, livrarea) + Notă.
- **Fișa Comenzi**:
  - capul: principala după stare (Pune în livrare / Marchează livrată / **Încasează** la livrată neîncasată), apoi
    Încasează (cât e rest), Editează, Mută, WhatsApp, „⋯” (ce e azi în meniu);
  - grila: Cantitate, Preț, Total, Livrare, Telefon, De încasat, Adresă (lat 2), Plată;
  - casetele: „Livrările de azi, în ordine” (legătura la Livrări azi) și „Clientul” (comenzi în an, cum plătește,
    ultima comandă; legătura la fișa clientului) + Notă.
  - `ComandaFisa` / `useComandaFisa` își păstrează logica; se schimbă doar așezarea de desktop.
- **Tabelul** (Listă / Tabel): `TabelDate` pe tot corpul, capul fix și totalurile jos.
- **Panoul de formular** (`StepForm` cu `data-panou-formular`, 480 px): pe desktop, câmpurile din formularele
  „pe o pagină” (35 / 36) trec pe `CampDesktop` și butoane `d`, cu secțiunile mai strânse (12 px între câmpuri, 16 px
  între secțiuni). Logica `useStepForm`, `closeGuard`, cheia și analytics nu se ating. Formularele rămase pe pași pe
  desktop (tratamentul din plan, recoltarea, comanda butașilor) primesc doar butoanele `d` și antetul compact al
  panoului. Pașii lor rămân pe kitul de telefon, pentru că au tastatura din aplicație (întrebarea 4).

**Criteriul de gata**: la 1440 × 900, pe primul element din demo (și pe comanda lui Ilie Cati din prototip,
reconstituită într-un test unitar al așezării):

- fișa are `scrollHeight <= clientHeight`;
- `document.scrollingElement` nu derulează;
- primul rând din listă e vizibil;
- la 1280 × 800, bara de unelte are un singur rând (înălțimea = 46 px).

---

## §3 Toate ecranele de desktop pe tiparul nou

Legendă: **A** = `AntetPagina`, **B** = `BandaCifre`, **U** = `BaraUnelte`, **LF** = listă + fișă, **T** = Tabel,
**Tb** = tablou (corpul derulează ca un panou).

| # | Ecran | Ce primește | Ce componente de telefon pleacă de pe desktop |
|---|---|---|---|
| 1 | Acasă (`AcasaDesktop`) | A (data, vremea pe scurt, căutarea, „+ Recoltare”, „+ Comandă”) · B (venit sezon, recoltat, stoc, de încasat) · Tb | `StatTile` → `BandaCifre`; `SectiuneFisa` → `CasetaFisa`; butoanele `touch` → `d` |
| 2 | Comenzi | A (Comenzi · Livrări azi; B: kg deschise, kg în stoc, lei de încasat; Din mesaj, Comandă nouă) · U · LF · T | `Segments` (comutatorul, filele), `SummaryRow`, `SectiuneFisa`, butoanele `touch` |
| 3 | Livrări | A (B: opriri azi, kg, de încasat la livrare) · U (Azi / Mâine / zi aleasă, Traseu) · LF (opririle în ordine + fișa opririi: Livrată, Încasează, Sună, Navighează) | `ListRow`, `SummaryRow`, butoanele `touch` |
| 4 | Clienți | A (B: clienți activi, de încasat) · U (căutare, Cu datorii, B2B) · LF · T | `ListRow`, `SummaryList`, `StatTile` din fișă |
| 5 | Stocuri | A (B pe cultura aleasă: cal. I disponibil, cal. II, pierderi în an; Ajustare, Pierdere) · U (filele culturilor, doar la mai multe culturi) · Tb: stânga `GrilaDetalii` pe calități, dreapta `TabelMic` „Mișcările” (recoltări, comenzi, ajustări), cu derulare proprie | `Segments`, `StatHero`, `StatTile`, `ListRow` |
| 6 | Vânzări | A (B: vândut, încasat, de încasat) · U (file Toate / Neîncasate / Luna, căutare) · LF · T; fișa cu Încasează (tot / o parte) | `Segments`, `SummaryRow`, `SectiuneFisa` |
| 7 | Produse | A (+ Produs) · U (căutare, cultura) · LF nou (fișa produsului: preț, unitate, cultura, oferta asociației, comenzi în an) · T | `ListRow`, `ActionCard` |
| 8 | Material săditor | ca în prototip (§2, §4, §5) | foaia veche nu se mai randează pe desktop; `SummaryRow`, `SectiuneFisa` |
| 9 | Parcele (listă) | A (B: parcele active, suprafață, recoltat în an) · U (cultura, stadiu, căutare) · LF · T | `ListRow`, `Tile`, `SectiuneFisa` |
| 10 | Fișa parcelei (`/parcele/[id]`) | A cu înapoi la Parcele · capul fișei · `GrilaDetalii` (cultura, soi, suprafață, stadiu, culesul estimat) · casete: profitul estimat (`TabelMic`), tratamente, recoltări, lucrări, analize, capcane | `SummaryRow`, `StatTile`, `SectiuneFisa` |
| 11 | Tratamente · Aplicări | A (Registrul de tratamente, + Tratament; B: făcute în an, planificate, în pauză) · U (Aplicări · Plan · Capcane · Analize ca file de pagină în A; în U: Făcute / Planificate, metoda, Listă · Tabel · Calendar) · LF · T · Calendar pe tot corpul | `Segments`, `FilterPills`, `SummaryRow` |
| 12 | Tratamente · Plan | U (planul anului, cultura) · LF („Ce urmează” + planurile / planul întreg) | `ListRow`, `SectiuneFisa` |
| 13 | Tratamente · Capcane | U (Active / Scoase, peste prag) · LF · T | idem |
| 14 | Tratamente · Analize | U (stare, an) · LF · T | idem |
| 15 | Magazia (+ fișa produsului) | A (B: produse, pe terminate, valoarea doar la proprietar; + Am cumpărat) · U (căutare, Pe terminate) · LF · T | `ListRow`, `StatTile`, `SummaryRow` |
| 16 | Calendarul tratamentelor | corpul întreg, celulele de 28 px, capul parcelelor fix | — |
| 17 | Recoltări | A (B: azi kg, sezon kg, de plătit culegătorilor; + Recoltare) · U (an, căutare, Listă / Tabel) · LF (zilele + fișa zilei) · T | `StatTile`, `ListRow`, `SummaryRow` |
| 18 | Lucrări | A (B: făcute, planificate; + Lucrare) · U (Făcute / Planificate, tip, parcela) · LF · T | `ListRow`, `SummaryRow` |
| 19 | Culegători | A (B: activi, de plătit) · U (Activi / Inactivi, căutare) · LF · T | `Segments`, `ListRow`, `StatTile` |
| 20 | Bani și rapoarte (`BaniDesktop`) | A (perioada ca selector; Exportă) · B (venit, cheltuieli, profit, investiții, recoltat) · Tb | `StatTile` → `BandaCifre`, `SectiuneFisa` → `CasetaFisa` |
| 21 | Cheltuieli + Investiții | A (Cheltuieli · Investiții; B: în lună, în an; + Cheltuială) · U (categoria, luna, căutare) · LF · T | `Segments`, `SummaryRow` |
| 22 | Notificări | A (Marchează toate citite) · U (Toate / Necitite, tipul) · LF | `ListRow` |
| 23 | Setări | A · corpul pe două coloane (meniul de 216 px + pagina, cel mult 720 px), formularele pe `CampDesktop`, rânduri `ToggleRow` → comutator compact de 32 px | `ToggleRow`, `ListRow`, `BigInput` în paginile de setări (doar pe desktop) |
| 24 | Asociația | doar carcasa: `AntetPagina`, bara laterală nouă; conținutul neschimbat | — |
| 25 | Admin (inclusiv `/admin/kit`) | doar carcasa: `AntetPagina` fără căutare; `/admin/kit` primește secțiunea „Desktop” | — |

**Acasă la 1440 × 900, ce încape în primul ecran** (antetul de 52 px, fără bara de unelte):

- banda de cifre stă în antet, așa că rămân ~830 px utili;
- rândul 1 (~300 px): „Recolta pe săptămâni” (grafic de 180 px) la 1.6 fr, lângă „Comenzi pe zilele următoare”
  (cel mult 6 rânduri) + vremea pe 3 zile, o linie;
- rândul 2 (~260 px): „Producție pe parcelă” și „De făcut azi” (cel mult 6 rânduri, restul cu „Încă n”);
- rândul 3: „Ultimele înregistrări” începe în primul ecran și se termină după o derulare scurtă (~200 px).

**Bani la 1440 × 900:** banda (5 cifre) în antet. În primul ecran: „Venit și cheltuieli pe luni” (200 px) și
„Profitul pe parcelă” (`TabelMic`), apoi registrul lunii (`TabelMic`, cel mult 8 rânduri, „Vezi tot”). Dedesubt,
după o derulare scurtă: Pe culegători · Pe clienți · Registre și exporturi, pe trei coloane.

Ordinea în §3: Vânzări, Clienți, Livrări, Cheltuieli (cele mai apropiate de Comenzi) → Parcele + fișa → Tratamente
(toate filele, Magazia, calendarul) → Recoltări, Lucrări, Culegători → Acasă, Bani → Stocuri, Produse → Notificări,
Setări → carcasa Asociației și a Admin-ului. Un commit pe grup.

---

## §4 Material săditor: sezonul butașilor

### 4.1 Ce există în cod

- `tenant_settings.extrasezon_inceput_la` (migrarea `20261120090000`) = ziua în care fermierul a apăsat
  „Da, începem” în Acasă. Se ține **doar ultima** (se suprascrie în fiecare toamnă).
- `resolvePerioada` (`src/lib/dashboard/acasa.ts`) decide `sezon` / `extrasezon`. `inceputSezonAn` (`src/lib/sezon.ts`)
  dă prima recoltare din an.
- Fără migrarea aceea (`acasaConfigurabil = false`), extrasezonul e „după 1 noiembrie sau fără recoltare în an”.

### 4.2 Regula (funcție pură nouă, `src/lib/vanzari-butasi/sezon.ts`)

Sezonul de butași „N–N+1” începe la `inceputSezonButasi(N)`:

1. `extrasezon_inceput_la`, dacă e în anul N;
2. altfel, **1 octombrie N**, implicit (întrebarea 5). Nu iau ziua de după ultima recoltare, pentru că recoltările
   de toamnă târzie (zmeura remontantă) ar muta granița în noiembrie.

Sezonul ține până la începutul următorului, `inceputSezonButasi(N+1)`. **Sezoanele sunt lipite unul de altul, fără
goluri**: o comandă de vară (după prima recoltare, înainte de extrasezon) intră în sezonul de butași care urmează
(întrebarea 6). Promptul spune „până la prima recoltare din anul următor”. Dacă aș tăia acolo, comenzile din iunie–
septembrie n-ar avea sezon. Le pun la sezonul următor, pentru că se livrează în toamnă.

Comanda intră în sezon după **`data_comanda`** (altfel `created_at`), nu după data livrării: o livrare mutată nu mută
comanda dintr-un sezon în altul (întrebarea 7).

Funcții pure, testate:

- `inceputSezonButasi(an, setari)`;
- `sezonulComenzii(comanda, setari)` → `{ an: 2026, eticheta: '2026–2027' }`;
- `sezonCurent(azi, setari)`;
- `sezoaneDisponibile(comenzi, azi, setari)`: sezoanele cu comenzi + cel curent, cele mai noi întâi, plus „Toate”;
- `ramasDinSezoaneleTrecute(comenzi, sezon)` → `{ nelivrate: n, deIncasatLei: x, ids }`.

Setările vin din `getFarmSettings` (deja citite în Acasă). Pagina Material săditor le citește cu aceeași cheie de
query.

### 4.3 Ecranul

- **Implicit, sezonul curent**: cifrele (comenzi în sezon, butași în sezon, de încasat în sezon), filele (De livrat ·
  Luna asta · Toate, toate în sezonul ales) și Tabelul.
  - „Luna asta” rămâne luna calendaristică, în sezonul ales. La un sezon trecut, fila se ascunde.
- **Selectorul** din antet: „Sezonul 2026–2027 ▾” → 2026–2027 / 2025–2026 / … / Toate, ținut în adresă
  (`?sezon=2025` / `?sezon=toate`).
- **„Din sezonul trecut”** în bara de unelte, doar la sezonul curent și doar dacă din sezoanele trecute au rămas
  comenzi nelivrate (nu anulate) sau bani neîncasați:
  - textul: „Din sezonul trecut: 2 comenzi · 1.250 lei de încasat”;
  - clic → `?sezon=trecute&filtru=ramase`, o vedere cu exact acele comenzi.
  - **Când nu rămâne nimic, nu apare deloc** (întrebarea 8). Un „nimic de încasat ✓” permanent ar fi încă un element
    în bara care trebuie să încapă la 1280 px.
- Lista are titlul „n comenzi · sezonul 2026–2027”.

### 4.4 În restul aplicației

| Loc | Ce se schimbă |
|---|---|
| Acasă (`buildAcasaExtrasezon`, `AcasaDesktop`, cardul de telefon) | „De pregătit pe soiuri” și „Comenzi deschise” numără comenzile deschise din sezonul curent **plus** cele rămase nelivrate din trecut, pentru că trebuie livrate oricum. Eticheta spune „din care n din sezonul trecut”, când e cazul. |
| Bani și rapoarte | Venitul din butași rămâne pe data livrării (`butasiRevenueDate`), pe perioada aleasă, ca azi (registrul de casă nu se schimbă). Nou: caseta „Material săditor · sezonul 2026–2027” (comenzi, butași, încasat, de încasat), plus rândul „din sezoanele trecute: x lei de încasat”. |
| Notificări / mementourile de livrare (`delivery-reminders.ts`, cronul de la 05:00) | Mementourile rămân pe data livrării, pentru orice comandă activă. Nu filtrez pe sezon: o comandă din sezonul trecut care se livrează mâine trebuie anunțată. Schimbarea e doar în text: „(din sezonul trecut)” la comenzile acelea. Fără apelarea cronului: testat unitar (întrebarea 9). |
| Rezumatul săptămânal (cronul de luni) | Dacă pomenește butașii, aceeași regulă ca Acasă. Verific la implementare și scriu în raport. |

### 4.5 Pe telefon

Aspectul paginii nu se schimbă. Sub antet apare un rând nou: „Sezonul 2026–2027 · schimbă”. La atingere se deschide un
`BottomSheet` (kit) cu sezoanele. Cifrele și filele calculează pe sezonul ales. Rândul „Din sezonul trecut…” apare pe
telefon ca o notă galbenă sub cifre, cu aceeași regulă (întrebarea 10).

---

## §5 „Încasează” la comanda deja livrată

### 5.1 Material săditor

Azi: `avans_suma` / `avans_data` pe `vanzari_butasi`, scrise doar la creare / editare și la „Marchează livrată” cu
„încasat”.

**Recomand migrarea aditivă `20261201100000_incasari_butasi.sql`**, cu istoricul plăților pe comandă și RPC atomic,
idempotent, după modelul `adauga_plata_vanzare` (întrebarea 11):

```sql
-- Încasările unei comenzi de material săditor (promptul 37, §5): istoricul plăților și RPC-ul atomic.
-- Aditivă: comenzile vechi rămân cu avans_suma / avans_data; o plată nouă se adună la avans_suma.

create table if not exists public.vanzari_butasi_plati (
  id uuid primary key,                               -- cheia plății, din aplicație (idempotență)
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  comanda_id uuid not null references public.vanzari_butasi(id) on delete cascade,
  suma_lei numeric(12,2) not null check (suma_lei > 0),
  data date not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);

create index if not exists vanzari_butasi_plati_comanda_idx on public.vanzari_butasi_plati (comanda_id, data);
create index if not exists vanzari_butasi_plati_tenant_idx on public.vanzari_butasi_plati (tenant_id);

alter table public.vanzari_butasi_plati enable row level security;

-- Citesc doar proprietarul fermei și superadminul. Scrierea trece doar prin RPC.
create policy vanzari_butasi_plati_owner_select on public.vanzari_butasi_plati
  for select to authenticated
  using (public.is_tenant_owner(tenant_id) or public.is_superadmin());

create or replace function public.adauga_plata_butasi(
  p_comanda_id uuid,
  p_suma_lei numeric,
  p_data date,
  p_plata_id uuid
)
returns public.vanzari_butasi
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_comanda public.vanzari_butasi;
  v_suma numeric;
  v_total numeric;
  v_primit numeric;
  v_rest numeric;
  v_data date;
begin
  if v_user_id is null then
    raise exception 'Neautorizat';
  end if;

  select public.current_tenant_id() into v_tenant_id;
  if v_tenant_id is null or not public.is_tenant_owner(v_tenant_id) then
    raise exception 'forbidden_read_only';
  end if;

  if p_plata_id is null then
    raise exception 'Plata nu are cheie. Reîncarcă pagina și încearcă din nou.';
  end if;

  select * into v_comanda
  from public.vanzari_butasi
  where id = p_comanda_id and tenant_id = v_tenant_id
  for update;

  if not found then
    raise exception 'Comanda nu a fost găsită.';
  end if;

  -- Aceeași plată trimisă a doua oară (reîncercare, dublu-clic): nimic nou.
  if exists (select 1 from public.vanzari_butasi_plati where id = p_plata_id) then
    return v_comanda;
  end if;

  if v_comanda.status = 'anulata' then
    raise exception 'Comanda e anulată.' using errcode = 'P0001', detail = 'COMANDA_ANULATA';
  end if;

  v_suma := round(coalesce(p_suma_lei, 0)::numeric, 2);
  if v_suma <= 0 then
    raise exception 'Suma primită trebuie să fie mai mare decât 0.';
  end if;

  v_data := coalesce(p_data, public.bucharest_today());
  v_total := round(coalesce(v_comanda.total_lei, 0)::numeric, 2);
  v_primit := least(greatest(round(coalesce(v_comanda.avans_suma, 0)::numeric, 2), 0), v_total);
  v_rest := round((v_total - v_primit)::numeric, 2);

  if v_suma > v_rest then
    raise exception 'Plata depășește restul de plată (rest %s lei).', trim(to_char(v_rest, 'FM999999990.00'))
      using errcode = 'P0001', detail = format('PLATA_PESTE_REST;rest=%s', v_rest);
  end if;

  insert into public.vanzari_butasi_plati (id, tenant_id, comanda_id, suma_lei, data)
  values (p_plata_id, v_tenant_id, v_comanda.id, v_suma, v_data);

  update public.vanzari_butasi
  set avans_suma = round((v_primit + v_suma)::numeric, 2),
      avans_data = v_data,
      updated_at = now()
  where id = v_comanda.id and tenant_id = v_tenant_id
  returning * into v_comanda;

  return v_comanda;
end;
$function$;

revoke execute on function public.adauga_plata_butasi(uuid, numeric, date, uuid) from public, anon;
grant execute on function public.adauga_plata_butasi(uuid, numeric, date, uuid) to authenticated, service_role;
```

La implementare verific ce există de fapt în tabel și în funcțiile ajutătoare, înainte să fixez SQL-ul:
`vanzari_butasi.updated_at`, `public.is_superadmin()`, `public.bucharest_today()` și dacă `is_tenant_owner(tenant)`
are aceeași semnătură ca în `adauga_plata_vanzare`. Ajustez fără să schimb sensul. Migrarea **nu o aplic eu**.

- **În aplicație** (`src/lib/supabase/queries/vanzari-butasi.ts`), funcția nouă `adaugaPlataButasi({ comandaId,
  sumaLei, dataIso, plataId })`:
  - cu migrarea: cheamă RPC-ul;
  - **fără migrare** (`PGRST202`): scrie `avans_suma = vechi + suma`, `avans_data`, cu
    `.eq('avans_suma', vechi)`, ca două ferestre deschise să nu adune de două ori. Fără istoric de plăți
    (întrebarea 12).
  - Logica pură (`restDupaPlata`, validarea sumei, „plata depășește restul”) stă în
    `src/lib/vanzari-butasi/incasari.ts`, testată.
- **Interfața „Încasează”**:
  - pe desktop: un mic panou ancorat de buton, `Popover` cu `CampDesktop` pentru sumă (precompletată cu restul),
    data (azi) și „Încasează tot” / „Încasează”;
  - pe telefon: un buton „Încasează” pe cardul comenzii, cât restul > 0, care deschide foaia de jos a modulului (cu
    același conținut, în stilul de azi al modulului).
  - Cheia plății (`generateClientId()`) e aceeași cât e deschis panoul, ca un al doilea clic să nu dubleze.
- **Istoricul** din fișă arată plățile din `vanzari_butasi_plati` (cu migrarea). Fără migrare, arată doar
  „Încasat x lei · data”, din `avans_*`.
- **Veniturile nu se schimbă**: butașii intră la venituri la livrare, cu totalul. Încasarea schimbă doar „de încasat”.
- Nota despre cele 5 comenzi din februarie–martie 2026 ale fermei lui Andrei (deja `avans_suma = total_lei`): nu le
  ating. Ies „încasate” și nu apar la „Din sezonul trecut”. Le verific doar citind, fără scrieri.

### 5.2 Comenzi (fructe)

- Azi, comanda livrată și neîncasată are deja „Marchează încasat” (`mark_comanda_incasata`, tot restul, azi). Lipsesc
  suma parțială și data.
- **Propun**: butonul se numește „Încasează” și deschide același panou (tot restul / o parte, data):
  - tot restul, azi: `mark_comanda_incasata`, ca acum;
  - o parte, sau altă zi: `adauga_plata_vanzare` pe vânzarea legată de comandă (`adaugaPlataVanzare`), cu cheia
    plății;
  - când suma ajunge la total, vânzarea devine încasată (RPC-ul existent face asta).
  - **Fără migrare nouă.** Pe telefon, foaia comenzii păstrează butonul de azi („Marchează încasat”). Adaug doar
    „A dat o parte…”, dacă foaia nu o are deja (întrebarea 13).

### 5.3 Vânzări

Fișa vânzării are deja „Marchează încasat azi” și „A dat doar o parte…” (`adauga_plata_vanzare`). Pe desktop le
strâng într-un singur „Încasează” (același panou), ca la Comenzi și la butași. Pe telefon nu schimb nimic.

**Teste §5:** unitare pentru `restDupaPlata` (parțial, total, peste rest, comandă anulată, zecimale), pentru
`adaugaPlataButasi` (RPC, apoi rezerva fără migrare cu verificarea `avans_suma`, aceeași cheie = o singură plată, prin
mock-uri) și pentru panoul „Încasează” (precompletarea cu restul, „Încasează tot”, cheia păstrată la reîncercare).
E2e (demo): o comandă de butași livrată, încasată parțial, apoi restul. Fără migrare aplicată, testul e2e trece pe
calea de rezervă.

---

## Date și migrări, pe scurt

- **O singură migrare**, aditivă: `20261201100000_incasari_butasi.sql` (§5.1), **neaplicată**. Fără ea, totul merge,
  doar fără istoricul plăților la butași.
- Sezonul de butași **nu are migrare**: se calculează din `extrasezon_inceput_la` + regula implicită.
- Nicio scriere în ferma reală (`99485d6b-…`). Testele scriu doar în demo-uri noi din `/start`.

## Teste (pe lângă cele de la fiecare secțiune)

- **E2e de densitate** (`e2e/desktop-37.spec.ts`, la 1440 × 900, demo nou):
  - pe Material săditor, Comenzi, Livrări, Parcele, Tratamente (Aplicări), Vânzări, Cheltuieli, Clienți și Lucrări:
    fișa primului element are `scrollHeight <= clientHeight`, primul rând din listă e vizibil, iar
    `document.scrollingElement.scrollHeight <= clientHeight`;
  - la 1280 × 800, bara de unelte are 46 px (un rând) pe toate ecranele cu bară;
  - la 1920 × 1080, aceleași verificări.
- **„Text în chenar”** (testul din 34) la 1280, 1440 și 1920, pe toate cele 25 de ecrane de desktop.
- **Telefonul neatins:**
  - smoke (19), `inapoi-foi`, `text-in-chenar` la 360 trec neschimbate;
  - capturile de la 360 se compară cu cele din 36 (`docs/redesign/capturi-36/`), cu diferență de pixeli. Excepțiile
    așteptate, singurele: rândul de sezon și butonul „Încasează” la Material săditor.
- **Unitare:**
  - sezonul de butași:
    - începutul din extrasezon;
    - fără extrasezon → 1 octombrie;
    - o comandă din ianuarie intră în sezonul trecut, una din noiembrie în cel curent;
    - o comandă din iulie intră în sezonul următor;
    - rândul „Din sezonul trecut” (apare / nu apare);
    - selectorul;
  - încasarea parțială / totală (restul, data);
  - componentele noi de desktop;
  - regulile noi din `check:kit`.
- Înainte de fiecare push: `test:critical:unit`, `lint`, `typecheck`, `check:kit`, `check:brand`, `build`. La final,
  `test:e2e:smoke` + testele noi. `check:critical` rămâne roșu pe `main`, la `check:server-supabase-boundaries`;
  rulez restul pașilor separat și scriu asta în raport.

## Riscuri

1. **Pagina care nu derulează** (`PaginaDesktop`): bannerul demo, banda de instalare și notificările de sus schimbă
   înălțimea. Le citesc dintr-o variabilă CSS pusă de fiecare, nu din constante. Dacă ceva se suprapune, corpul se
   micșorează, iar pagina tot nu derulează.
2. **Volumul §3** (25 de ecrane). Dacă mă opresc la limita de utilizare, ordinea din §3 asigură că ecranele cele mai
   folosite sunt gata. Raportul spune ce rămâne.
3. **Panoul de formular** rămâne parțial pe kitul de telefon (pașii cu tastatura din aplicație). E o abatere asumată
   (întrebarea 4).
4. **`BaraUnelte` cu `ResizeObserver`**: în jsdom nu există. Simulez în teste, iar adevărul îl dă e2e-ul la 1280.
5. **Fișe lungi** (parcela cu profitul, planul întreg, Setări): „o înregistrare obișnuită încape” nu se poate garanta
   la ele. Testul e2e de „încape întreagă” e doar pe cele 9 ecrane din prompt.
6. **Tabelul de la Recoltări / Comenzi cu mii de rânduri** pe toată înălțimea: paginarea de la 500 de rânduri rămâne.
7. **Acasă / Bani mai strânse** pot ascunde ceva util. Păstrez toate secțiunile, doar le micșorez. Nimic nu dispare.
8. **Fără pachete noi.** `radix-ui` (meniuri, popover) și `@tanstack/react-table` există deja.

---

## Întrebări (fiecare cu recomandarea mea)

1. **Mecanismul densității**: tokeni noi `--d-*` + componente doar de desktop (`kit/desktop/`), nu un atribut
   `data-densitate` care schimbă tokenii existenți sub `lg:`? — **Recomand tokenii `--d-*`** (fără scalare peste
   componentele de telefon, ecranele vechi neatinse).
2. **Bara laterală între 768 și 1023 px** (tabletă) rămâne cea de azi (232 px, mărimi de telefon), iar 216 px și
   densitatea nouă doar de la 1024 px? — **Recomand da**, după regula „sub 1024 px nu se schimbă”.
3. **„Mărimea: Mare”** se aplică și pe desktop (baza 15 px, controalele 36 px)? — **Recomand da**: cine a ales-o are
   nevoie de ea și pe calculator.
4. **Formularele care rămân pe pași pe desktop** (recoltarea cu tastatura din aplicație, comanda de butași, tratamentul
   din plan): în 37 primesc doar butoanele și antetul compact, iar pașii rămân pe kitul de telefon? — **Recomand da**
   în 37. Trecerea lor pe o pagină ar fi o secțiune separată (un prompt viitor).
5. **Începutul sezonului de butași fără „Da, începem” în anul acela**: 1 octombrie? — **Recomand 1 octombrie**
   (cerința din prompt). Ziua de după ultima recoltare ar fi instabilă la zmeura remontantă.
6. **Comenzile de vară** (după prima recoltare, înainte de extrasezon): în sezonul de butași următor, cu sezoanele
   lipite unul de altul? — **Recomand da**. Altfel ar rămâne fără sezon.
7. **După ce dată intră o comandă în sezon**: `data_comanda`, nu data livrării? — **Recomand `data_comanda`** (nu se
   mută când se amână livrarea, iar ce n-a fost livrat apare oricum la „Din sezonul trecut”).
8. **„Din sezonul trecut” când nu rămâne nimic**: nu apare deloc? — **Recomand să nu apară** (bara rămâne pe un rând
   la 1280 px, iar starea „totul încasat” e implicită).
9. **Mementourile de livrare butași** rămân pe data livrării, pentru orice comandă activă (inclusiv din sezonul
   trecut), doar cu textul „(din sezonul trecut)”? — **Recomand da**: o livrare de mâine trebuie anunțată indiferent
   de sezon.
10. **Pe telefon, selectorul de sezon**: un rând „Sezonul 2026–2027 · schimbă” sub antet, cu `BottomSheet`, plus nota
    galbenă „Din sezonul trecut…” sub cifre? — **Recomand da**.
11. **Încasările la butași**: tabel nou `vanzari_butasi_plati` + RPC `adauga_plata_butasi` (istoric, atomic,
    idempotent), sau doar `avans_suma` / `avans_data`? — **Recomand migrarea** (§5.1). Fără istoric, două plăți
    parțiale nu se mai pot deosebi, iar o reîncercare poate dubla suma.
12. **Până la aplicarea migrării**: „Încasează” la butași merge pe calea de rezervă (`avans_suma` cu verificarea
    valorii vechi, fără istoric), sau se ascunde? — **Recomand calea de rezervă** (Andrei poate încasa de azi).
13. **Comenzi (fructe)**: „Marchează încasat” devine „Încasează”, cu tot restul / o parte și data (o parte prin
    `adauga_plata_vanzare` pe vânzarea comenzii), fără migrare? — **Recomand da**.
14. **Vânzări pe desktop**: „Marchează încasat azi” + „A dat doar o parte…” devin un singur „Încasează” (același
    panou)? — **Recomand da**. Pe telefon rămân cum sunt.
15. **Stocuri și Produse** (azi fără listă + fișă): Stocuri ca tablou (calitățile + mișcările), Produse ca listă +
    fișă + Tabel? — **Recomand da**.
16. **Material săditor pe telefon** (pagina nu e refăcută pe kit): primește doar rândul de sezon, nota „Din sezonul
    trecut” și „Încasează”, în stilul de azi al modulului, fără refacerea paginii? — **Recomand da** (refacerea
    paginii de telefon a butașilor nu e cerută în 37).
17. **Capturile pentru raport**: 25 de ecrane × 1440 și 1920 + 360 + zi / noapte la 3 ecrane (Material săditor,
    Comenzi, Acasă). — **Recomand aceste 3** pentru zi / noapte.
