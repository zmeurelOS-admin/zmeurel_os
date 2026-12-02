# Raportul promptului 38-financiar — bani corecți

Promptul: `docs/redesign/prompts/38-financiar.md`. Planul aprobat: `docs/redesign/plan-38-financiar.md`, cu deciziile
din 2.12.2026. Branch `redesign/38-financiar`, pornit din `origin/main` (`4c0afe8`). Fără merge în `main`.

Toate secțiunile sunt gata. Migrările sunt scrise și **neaplicate**. Scriptul de corecturi (§6) e scris și **nerulat**.
Cifrele fermei Zmeurel se schimbă abia după migrări și script, rulate de Andrei.

## Commit-urile

| Commit | Secțiunea |
|---|---|
| `0048ff3` | promptul și planul aprobat |
| `0811450` | §5 categoriile de cheltuieli |
| `033c667` | §1 prețul obligatoriu |
| `8c0601f` | §2 manopera automată și tariful obligatoriu |
| `8fd1a25` | §3 cheltuieli recurente |
| `09472b5` | §4 raportul financiar anual |
| `b3d744d` | §6 scriptul de corecturi (nerulat) |
| (ultimul) | testul smoke al raportului anual, reparația hidratării din Vânzări, capturile, acest raport |

## Migrările (neaplicate, de rulat în ordine)

| Fișier | Ce aduce | Fără ea |
|---|---|---|
| `20261202100000_pret_obligatoriu.sql` | `pierdere` ca fel de comandă; constrângerea „comanda de vânzare are preț > 0” (în afara magazinului); pragurile fixe opționale în `tenant_settings`; garda comenzilor livrate respectă flagul local `zmeurel.permite_corectura_pret`; RPC-ul `corecteaza_pret_vanzare` (doar proprietarul) | pragurile sunt doar cele relative; „Pune prețul” nu apare; regula prețului rămâne doar în formulare; scriptul §6 nu pornește |
| `20261202110000_manopera_automata.sql` | `cheltuieli_diverse.auto_cheie` + indexul unic; triggerele pe `recoltari` care țin rândul „Manoperă cules” al zilei; RPC-ul `aplica_tarif_recoltari_fara_tarif` | manopera se sincronizează din browser, ca înainte; „Aplic tariful și la cele N recoltări vechi?” nu apare |
| `20261202120000_cheltuieli_recurente.sql` | tabelul `cheltuieli_recurente` și coloana `cheltuieli_diverse.regula_recurenta_id` | butonul „Cheltuială recurentă” nu apare |

Toate sunt aditive. Funcțiile `SECURITY DEFINER` noi au `revoke … from public, anon` și verifică ferma sau
proprietarul în corp.

## Ce s-a făcut, pe secțiuni

### §5 Categoriile de cheltuieli

- „Motorină și curent” e împărțită în **Combustibil** și **Curent**, plus categoria nouă **Lucrări mecanizate** (arat,
  discuit, frezat). Sunt 10 categorii.
- Datele vechi nu se modifică. Numele vechi se afișează prin hartă: „Combustibil și energie” → Combustibil,
  „Electricitate” → Curent.
- `esteManoperaCules` recunoaște rândul automat, pentru raportul anual. Chatul AI primește numele noi.

### §1 Prețul obligatoriu

- Comanda e implicit „Vânzare”, cu preț obligatoriu mai mare ca 0. Sub preț, „Fără bani…” oferă Gratuit / cadou,
  Consum propriu și **Pierdere** (fel nou, închis pe loc).
- „Sigur?” la prețurile sub sau peste prag, în comandă, vânzarea rapidă și „Din mesaj”. Pragurile sunt relative la
  prețul standard (sub 50%, peste 200%), cu valori fixe opționale în Setări → Preț standard.
- „Din mesaj” pornește prețul din cel standard și arată sursa lui.
- Vânzări are fila „Fără bani” cu „Pune prețul” (doar proprietarul). Acasă arată rândul „X kg vândute fără preț”.
- Vânzările la 0 lei nu mai intră la kg vândute și nici la prețul mediu.
- Cauza găsită în date (plan, §0.1): cele 395,75 kg veneau din comenzi marcate Cadou / Consum propriu. Livrarea
  copia corect prețul 0, deci nu era un defect al livrării.

### §2 Manopera automată și tariful obligatoriu

- Tariful culegătorului e obligatoriu și mai mare ca 0 în formular, în „Culegător nou” și în „Ce tarif are X?” din
  pasul de kg, fără o foaie peste formular. O recoltare nouă nu se salvează fără tarif.
- După un tarif nou, aplicația întreabă „Aplic tariful și la cele N recoltări vechi cu tarif 0?”.
- Manopera pe zi o ține un trigger în bază (migrarea §2), cu aceeași regulă ca `planManoperaZi` din browser (testată).
  Sincronizarea din browser rămâne doar cât timp migrarea lipsește.
- Cauzele zilelor lipsă (plan, §0.2): tariful 0, recoltările scrise sau modificate direct în bază pe 22.11 și data
  schimbată fără resincronizare.

### §3 Cheltuieli recurente

- „Cheltuială recurentă” are categoria, descrierea și suma. Suma poate fi pe lună (cu „La fel în lunile următoare”)
  sau pe an, împărțită pe luni cu totalul exact (1.000 lei = 11 × 83,33 + 83,37). Se alege și anul.
- Se scrie câte o cheltuială pe 1 ale fiecărei luni, legată de regulă. Cheia e derivată din regulă și lună, deci nu
  apar dubluri.
- Lista „Recurente” are „Modifică”: lunile neatinse se actualizează, cele modificate de mână rămân. „Șterge” se poate
  face cu sau fără lunile neatinse. Lunile poartă eticheta „Recurentă”.
- Doar proprietarul. Tabelul nou intră și în ștergerea fermei.

### §4 Raportul financiar anual

- Ruta e `/rapoarte/anual?an=2026` sau `?de=2026-03-01&pana=2026-11-30` (sezonul) și îl vede doar proprietarul. Se
  intră din „Raport anual” în Rapoarte: un rând pe telefon, un buton în antet pe desktop.
- **Indicatorii**:
  - venituri = ce s-a vândut, cu încasat / de încasat dedesubt;
  - cheltuieli, profit din exploatare, investițiile separat, profitul total;
  - kg recoltate și vândute, prețul mediu, costul și profitul pe kg, marja.
- **Secțiunile**:
  - „din 100 lei” (manoperă, combustibil, tratamente, îngrășăminte, ambalaje, celelalte, profit);
  - veniturile pe prețuri (cele 3 prețuri cu cele mai multe kg + „alte”) și pe tip de client, doar de la 80% acoperire;
  - evoluția lunară și prețul pe kg descompus;
  - categoriile (lei, % din venituri, lei/kg);
  - fixe / variabile, cu pragul de rentabilitate în kg și în %;
  - livrările: comenzi, zile, comanda medie, % comenzi ≤ 3 kg, combustibil pe comandă.
- **Calitatea datelor**:
  - ce verifică: vânzări fără preț, gratuite peste 5%, prețuri în afara pragurilor, culegători fără tarif, recoltări
    cu tarif 0, zile fără manoperă sau cu altă sumă, luni cu livrări fără combustibil, niciun curent în an;
  - fiecare problemă are link spre locul unde se corectează, iar indicatorii afectați poartă „date incomplete”.
- **Recomandările** R1–R8 din plan apar cu impactul estimat în lei, cel mult 5. R8 (datele de completat) e prima,
  restul urmează în ordinea impactului.
- **PDF**: 4 pagini A4 (print CSS, grafice SVG, doar culori cu nume, textul scăpat), deschise în fereastra de tipărire
  a browserului („Salvează ca PDF”). Nu s-a adăugat nicio bibliotecă și `package.json` e neschimbat.
- **Fișierele**: față de lista din plan, calculele sunt adunate în `src/lib/rapoarte/anual/calcul.ts` (în loc de
  `indicatori.ts`, `venituri.ts`, `cheltuieli.ts`, `livrari.ts` separate). Ecranul e în `RaportAnual.tsx` (telefon) și
  `RaportAnualDesktop.tsx`, fără un fișier pe secțiune. Perioada e în `perioada.ts`. Comportamentul e cel din plan.
- **Testele**: setul de date din test reproduce cifrele lui Andrei, 74.252,50 / 46.902,98 / 27.349,52, plus
  împărțirile la 0, luna fără combustibil, mixul cu un singur preț, R5 pe un set separat și PDF-ul (4 pagini, fără
  hex). Sunt și teste pe ecrane (telefon și desktop).

### §6 Scriptul de corecturi (`docs/redesign/38-corecturi-zmeurel.sql`)

**Nu a fost rulat, pe nicio bază.** Pentru id-uri și sume s-au folosit doar `SELECT`-uri pe ferma Zmeurel.

- **Forma**:
  - un singur `BEGIN … COMMIT`, totul filtrat pe fermă (constanta în tabelul temporar `_c38`);
  - un `SELECT` „PREVIZUALIZARE” înaintea fiecărui bloc. Editorul SQL arată doar ultimul rezultat, așa că
    previzualizările se rulează selectate, separat;
  - **cere migrarea §1**: verifică la început că garda comenzilor livrate cunoaște `zmeurel.permite_corectura_pret` și
    se oprește cu „Rulează întâi migrarea 20261202100000”. Garda rămâne pornită pentru toată lumea (`set local`), fără
    `DISABLE TRIGGER`;
  - **idempotent**: rândurile existente se ating după id și după valoarea veche; inserările au chei fixe
    `md5('38-corecturi:…')` și nu se repetă.
- **Blocurile**:
  - **A**: 34 de vânzări (cele 32 la 0 lei + 27.07 la 3 lei + 24.11 la 5 lei) → 30 lei/kg. Comenzile lor trec pe
    „Vânzare”, iar totalul îl recalculează triggerul. Rândul neplătit de 2,5 kg rămâne neplătit (75 lei de încasat).
  - **B**:
    - Alex și Andrei → 5 lei/kg; 67 de recoltări (893,37 kg) → 5 lei/kg.
    - Rândul de 185 lei din 14.10 se mută pe 13.10 la 252,50 lei, fără ștergere, și apare în previzualizare cu „de
      verificat de Andrei”.
    - Manopera pe fiecare zi: cu funcția §2 dacă e aplicată, altfel același calcul în script.
    - Scriptul nu șterge rânduri de manoperă. Se oprește dacă găsește dubluri sau un rând automat pe o zi fără recoltări
      (azi nu există).
  - **C**: cele 6 rânduri de combustibil (3.100 lei) se șterg, singurele ștergeri din script. În locul lor vin 12 luni
    (14.400 lei) și „Benzină utilaje (sezon)” 1.000 lei pe 31.07.
  - **D**: 13.07 1.000 → 912,07 lei (PracticOnline), plus 19.08 și 23.09.
  - **E**: 8 cheltuieli, plasa de umbrire la investiții („Spalier și plase”), Biliciuc 1.305 → 1.530 lei.
  - **F**:
    - Tratamente cash 1.000 (30.06), muncă suplimentară 500 (31.08).
    - Curent 12 × 83,33 (decembrie 83,37), pe 1 ale lunii.
    - Desființarea Delniwa pe **30.11.2026**: Siminel 200, arat 250, discuit 200.
    - Toate cu descrierea „estimare: …”.
  - **G**: Fusilade / Chorus și Cupru → Tratamente fitosanitare.
- **Controalele finale**: venituri 74.252,50 · 2.390,25 kg · `cheltuieli_diverse` 43.811,28 · `investitii` 3.091,70 ·
  total 46.902,98 · profit 27.349,52 · Tratamente fitosanitare 4.322,99 · Fertilizanți 3.533,00 · Ambalaje 2.736,21 ·
  Combustibil și energie 15.400,00 · Manoperă cules 12.367,15 = munca din recoltări · 0 recoltări cu tarif 0 · 0
  vânzări la 0 lei pe Cadou / Consum. Dacă unul nu iese, excepția conține tabelul „așteptat / obținut / diferență”,
  iar tranzacția se anulează.
- **Aritmetica**, verificată pe datele din 2.12.2026:
  - cheltuielile trec de la 16.568,25 la 43.811,28 (manoperă +6.498,90, combustibil +12.300, ambalaje +1.736,21,
    inputuri +3.557,92, estimări +3.150);
  - inserările sunt 40 de rânduri, 23.707,06 lei.
- **Ce nu s-a verificat**: sintaxa scriptului nu a putut fi verificată automat (nu există un parser SQL local, iar
  scriptul nu se rulează nici măcar într-o tranzacție anulată, cum cere promptul). Ordinea recomandată: migrarea §1
  (opțional §2 și §3), apoi previzualizările selectate, apoi scriptul întreg.

## Rezultatele testelor

- **`npm run test:critical:unit`**: toate trec (după §4: 204 fișiere, 1.581 de teste). Testele noi:
  - `src/lib/rapoarte/anual/__tests__/anual.test.ts` (14);
  - `src/components/rapoarte/anual/__tests__/RaportAnual.test.tsx` (4);
  - cele din §1–§3: prețul, pragurile, „Fără bani”, tariful, `planManoperaZi`, recurentele, categoriile.
- **`npm run build`**: trece. `/rapoarte/anual` e rută dinamică.
- **`npm run test:e2e:smoke`** (pe `next start`, demo nou din `/start`): **65 trec, 4 sărite** (la cerere), **1 picat**,
  testul nou `financiar-38`, din două motive:
  1. **O greșeală în test.** Contorul de tipăriri repornea la navigare. Aserțiunea e corectată.
  2. **O eroare reală găsită de el.** `/vanzari?fara-pret=1` avea o eroare de hidratare React (#418): fila de pornire
     se citea din `window.location` în `useState`, deci serverul desena „Toate”, iar browserul „Fără bani”. Aceeași
     problemă exista deja pentru `?fila=neincasate`. Reparat cu `useSearchParams()` (aceeași valoare pe server și în
     browser).
- **După reparație și un build nou**, `financiar-38` trece fără erori de consolă:
  - telefon 360: „Raport anual” din Rapoarte, anul dinainte / următor în adresă, „Descarcă PDF” deschide tipărirea cu
    4 pagini;
  - desktop 1440: tabelul categoriilor, „Sezonul” → `?de=…-03-01&pana=…-11-30` cu câmpurile de dată, PDF-ul cu
    „Raport financiar” și 4 pagini.
  - Restul setului smoke nu s-a mai rulat după reparație: schimbarea atinge doar fila de pornire din Vânzări.

## Ce nu s-a putut testa

- **Migrările și tot ce depinde de ele**: constrângerea de preț, RPC-ul „Pune prețul”, triggerul de manoperă și
  `aplica_tarif_recoltari_fara_tarif`, tabelul recurentelor. Nu s-au aplicat, deci nu au rulat nicăieri. Testele
  unitare acoperă regulile din browser care le oglindesc (`planManoperaZi`, `zileManoperaGresite`, recurentele,
  pragurile).
- **Scriptul §6**: nerulat, prin cerință.
- **Raportul anual pe datele reale Zmeurel**: e doar citire, dar ferma reală nu s-a deschis în aplicație. Cifrele lui
  Andrei sunt reproduse în testul unitar, pe un set de date construit din aceleași sume.
- **Rapoarte nu arată „kg vândute” de azi**: pagina Bani și rapoarte rămâne pe „încasat”, cum s-a decis. Kg vândute
  apar doar în raportul anual.

## Note

- `npm run check:critical` pică la `check:server-supabase-boundaries` și pe `main` (văzut pe 27.11.2026). Înainte de
  fiecare push s-au rulat separat ceilalți pași: `check:sensitive-hardcoding`, `check:brand`, `check:kit`, `lint`
  (0 erori; 4 avertismente vechi, în fișiere neatinse), `typecheck`, apoi `test:critical:unit` și `build`.
- Commitul §4 avea în testul raportului anual o funcție numită `sezonZmeurel`, iar `check:brand` nu o prinsese
  înainte de push (fișierul încă nu era urmărit de git). A apărut la verificarea finală și e redenumită
  `sezonFermaReala` în ultimul commit; acum `check:brand` și testul lui trec.
- Branch-ul `redesign/38` (promptul 38 de desktop) nu e în `main`. La merge pot apărea conflicte în Cheltuieli,
  Rapoarte și Acasă pe desktop.
- `public/sw.js`, `test-results/`, `.claude/launch.json` și `docs/redesign/brand/` nu au fost comise.

## Capturile (`docs/redesign/capturi-38-financiar/`)

Făcute de `e2e/smoke/financiar-38.spec.ts` într-un demo nou „Fructe de pădure” (zi):

| Ecran | 360 px | 1440 px |
|---|---|---|
| Raportul anual (anul) | `telefon-360-raport-anual.png` | `desktop-1440-raport-anual.png` |
| Raportul anual (sezonul) | — | `desktop-1440-raport-sezon.png` |
| Bani și rapoarte (intrarea „Raport anual”) | — | `desktop-1440-rapoarte.png` |
| Cheltuieli (categoriile noi, „Recurente”) | `telefon-360-cheltuieli.png` | `desktop-1440-cheltuieli.png` |
| Vânzări → „Fără bani” | — | `desktop-1440-vanzari-fara-pret.png` |
| Acasă („X kg vândute fără preț”) | `telefon-360-acasa.png` | — |

În demo, raportul arată „3 probleme” la calitatea datelor: prețuri în afara pragurilor, 15 zile cu manopera
nepotrivită (demo-ul nu are rânduri de manoperă) și o lună cu livrări fără combustibil. Indicatorii afectați au
„date incomplete”, cum cere §4.
