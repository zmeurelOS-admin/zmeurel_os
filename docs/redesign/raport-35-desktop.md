# Raport — promptul 35: desktopul refăcut pentru ecran mare

Planul aprobat: `docs/redesign/plan-35-desktop.md` (cu recomandările la toate cele 15 întrebări și cele 7 condiții în
plus). Branch `redesign/35-desktop`, din `origin/main` (`2d84a06`). **Fără merge în `main`.** Fără migrări, fără
pachete noi. Commit-urile adaugă fișierele pe nume (fără `git commit -a`); `public/sw.js` nu e comis.

## Pe scurt

- **Telefonul (sub 768 px) e neschimbat.** Tot ce e nou are prefixul `lg:` (≥ 1024 px) sau rulează doar când
  `useEsteDesktop()` (`matchMedia('(min-width: 1024px)')`) e adevărat. Între 768 și 1023 px se schimbă doar gruparea
  barei laterale (testul la 900 px).
- **Desktopul**: bara laterală grupată după treabă, antetul cu căutarea globală (Ctrl / ⌘ K) și acțiunea principală,
  conținutul pe toată lățimea (până la 1600 px), Acasă și Bani ca tablou, Comenzi / Parcele / Tratamente (Aplicări) /
  Vânzări / Cheltuieli / Clienți / Culegători ca listă + fișă cu „Tabel”, formularele într-un panou de 480 px în
  dreapta (Comanda și Lucrarea pe o singură pagină).
- **Ce n-a intrat** (în ordinea în care l-aș face): vezi „Ce rămâne”, la final. Pe scurt: listă + detaliu pentru
  Plan / Capcane / Analize și pentru Lucrări, Recoltări, Material săditor, Notificări, Asociația; calendarul
  tratamentelor; restul formularelor cu mai mulți pași pe o singură pagină; profitul estimat calculat chiar în fișa
  parcelei.

## Commit-uri

| Commit | Secțiune |
|---|---|
| `928ece1` | planul |
| `6914950` | §1 carcasa (bara laterală grupată, antetul desktop, lățimea) |
| `4166501` | §4 listă + detaliu, Tabel, CSV; §9 carcasa panoului |
| `28ca8c0` | §5 Comenzi și Livrări |
| `1c4e365` | §2 căutarea globală |
| `b9a986b` | §3 Acasă pe desktop |
| `751b922` | §8 Bani și rapoarte, Vânzări, Cheltuieli, Investiții |
| `e9b1086` | §6 Parcele |
| `98f0775` | §7 Tratamente |
| `d35f1b8` | §9 formularele pe o singură pagină |
| `28f1847` | §10 restul modulelor |
| (ultimul) | testele e2e de desktop, reparațiile găsite de ele, capturile, raportul |

## §1 Carcasa desktop

- `src/lib/navigatie/meniu.ts`: `meniuDesktop(ctx)` — sus Acasă; **Vânzări** (Comenzi și livrări · Clienți · Stocuri ·
  Vânzări · Produse · Material săditor); **Ferma** (Parcele · Tratamente · Recoltări · Lucrări · Culegători);
  **Bani** (Bani și rapoarte · Cheltuieli · Investiții, doar proprietarul — `vedeBanii`); **Asociația** (doar
  `associationRole`); Admin (superadmin); jos Setări / „Planul tău” / „Scrie-mi…” (operatorul: „Mai mult”). Aceeași
  funcție de vizibilitate ca telefonul (`vedeIntrarea`). Operatorul cu doar Livrări vede „Livrări”. `hrefActivDesktop`:
  Livrări sub „Comenzi și livrări”, Magazia sub Tratamente. Bara de jos și „Mai mult” nu s-au atins (testele vechi
  trec neschimbate).
- `Sidebar.tsx`: 232 px (restrânsă 64), grupurile cu titlu.
- Antetul: `AntetDesktop` (kit) — căutarea, comutatoarele paginii, butoane în plus, acțiunea principală — pus de
  `PageHeader` și de `ScreenHeader` (`hidden lg:flex`). La 1280 px partea din dreapta trece pe rândul următor când nu
  încape. Pe desktop, „înapoi” spre „Mai mult” dispare (modulele sunt în bara laterală).
- Lățimea: `--container-desktop: 100rem` (1600 px); de la 1024 px `--container-modul` = 1600 px, deci toate modulele
  refăcute folosesc toată lățimea dintr-o singură regulă (`globals.css`, `tokens.md` actualizat).
- **Abatere de la plan**: titlul și rândul de context rămân în antetele existente (`CompactPageHeader`, `ScreenHeader`);
  `AntetDesktop` e doar partea din dreapta. Un al doilea antet ar fi dublat titlul în DOM.

## §2 Căutarea globală

- `src/lib/cautare/globala.ts` (pur): fără diacritice și majuscule, începutul cuvântului din nume e mai bun, telefonul
  după cifre (≥ 3), cel mult 5 rezultate pe grup, ordinea Pagini · Comenzi · Clienți · Parcele · Culegători; grupurile
  interzise operatorului nu se caută; paginile = intrările vizibile din bara laterală + Magazia, Plan, Capcane, Analize,
  Livrări azi, iar la proprietar Registrul de tratamente, Setări › Echipa / Ferma, Actele fermei.
- `CautareGlobala` (în carcasă): câmpul din antet și Ctrl / ⌘ K. `preventDefault` doar cu pagina în focus, în afara
  câmpurilor de text și fără alte modificatoare; pe telefon nu se înregistrează nimic (`useEsteDesktop`). Datele vin din
  interogările existente, cu aceleași chei, pornite doar la deschidere și doar pentru grupurile permise.
- Enter / clic: comanda → `/comenzi?id=`, clientul → `/clienti?id=`, parcela → `/parcele/<id>`, culegătorul →
  `/culegatori?id=`. O comandă din alt filtru trece lista pe „Toate”.

## §3 Acasă pe desktop

- `AcasaDesktop` (doar când `useEsteDesktop`; pe telefon coloana de azi, neatinsă): cinci plăci (venit sezon cu „față de
  anul trecut” doar dacă există date, recoltat, de încasat cu „N peste 30 zile”, stoc cal. I cu „comandate”, cheltuieli
  cu profit), recolta pe săptămâni cu anul trecut alături (`GraficBare`, kit), „De făcut azi”, producția pe parcelă,
  comenzile pe 7 zile, vremea pe 3 zile, ultimele înregistrări.
- „De făcut azi” = aceleași rânduri și acțiuni ca pe telefon: `Acasa` primește `doarDeFacut` (bucățile paginii au
  devenit variabile — mutare pură; telefonul le arată în aceeași ordine), plus mementourile existente.
- Calculele în `src/lib/dashboard/acasa-desktop.ts` (sezonul din `lib/sezon`, banii din `sumarRaport`).
- **Banii doar la proprietar**: plăcile de bani lipsesc la operator, iar interogările `vanzari`, `vanzari_butasi` și
  `cheltuieli_diverse` nu pornesc pentru operator (`enabled: proprietar`, inclusiv pe telefon, unde oricum RLS-ul le
  întorcea goale).

## §4 Listă + detaliu (kit)

- `VedereListaDetaliu`: lista 380 px (420 de la 1280), lipită sus, fișa în dreapta; elementul ales în `?id=`
  (`useIdDinUrl`; clicul intră în istoric, săgețile nu); fără `?id=` = primul din filtru; ↑ / ↓ / Home / End, Enter
  trece în fișă.
- `TabelDate` peste `@tanstack/react-table`: sortare cu `aria-sort`, totaluri în `tfoot`, bife + acțiuni în bloc,
  „Exportă CSV” (toate rândurile afișate sau doar cele bifate), pagini de 100 peste 500 de rânduri.
- `src/lib/export/csv.ts`: `;`, virgulă zecimală, BOM, CRLF, apărare de formule.
- `AntetFisa`, `SectiuneFisa`, `OPTIUNI_VEDERE`; comutatorul „Listă / Tabel” în adresă (`?vedere=tabel`).
- Nu le-am pus pe `/admin/kit`: cadrele de acolo au 390 px, iar componentele astea apar doar de la 1024 px.

## §5 Comenzi și Livrări

- Conținutul foii comenzii s-a mutat neschimbat în `useComandaFisa` (aceeași stare, aceleași acțiuni, același JSX);
  `ComandaSheet` = `BottomSheet` + hook. Fișa de desktop (`ComandaFisa`) folosește aceleași bucăți, plus istoricul (din
  coloanele existente), clientul pe scurt și livrările de azi în ordinea traseului. Acțiunile stau într-un bloc deasupra
  detaliilor (alături, de la 1536 px).
- Filtrele Toate · Azi · Mâine · Săptămâna · De pregătit · În livrare · Neîncasate (`src/lib/comenzi/tabel.ts`).
- Tabel: client, telefon, livrare, adresă, kg, lei/kg, total, plată, stare; „Pune N în livrare” în bloc pentru
  comenzile de pe „Azi” care nu sunt în livrare (aceeași regulă ca „Pune în livrare azi”), comandă cu comandă, cu
  oprire la prima lipsă de stoc. Regulile comenzii (livrată nu se mai modifică, stocul, „La poartă”, avansul) sunt în
  acțiunile existente, neatinse.
- Livrări: traseul în stânga (aceeași pagină), fișa comenzii alese în dreapta; meniul opririi = fișa, iar livrarea și
  apelul se deschid tot în foaia lor. Comutatorul „Comenzi · Livrări azi” în antet, doar dacă ambele sunt permise.

## §6 Parcele

- `ParcelaFisaClient` → `ParcelaFisa({ parcelaId, inPanou })`: același cod; pe telefon aceeași pagină; în panou fără
  carcasă, cu `AntetFisa` (+ Tratament, + Lucrare, + Recoltare, Stadiul, ⋯) și recolta parcelei pe săptămâni.
- `ParceleDesktop`: căutare, Toate · Comerciale · Personale, fișa în dreapta; parcela aleasă rămâne `/parcele/<id>`.
  Tabel: parcelă, cultură, plante, suprafață, stadiu, recoltat, ultima lucrare (`src/lib/parcele/tabel.ts`).
- **Abatere**: profitul estimat nu se calculează în fișa parcelei (ar trebui citite pe client Magazia, ieșirile pe
  aplicări și vânzările). Fișa are cardul „Profit pe parcelă (estimat)” cu legătura spre Bani și rapoarte, unde e
  tabelul complet.

## §7 Tratamente

- Aplicări: listă + fișă (bucățile foii aplicării, aceleași pe telefon) și Tabel (data, parcele, tip, produse, stare).
- Magazia e a cincea filă doar pe desktop (și pe pagina Magaziei); pe telefon rămâne rândul „Magazia: …”.
- Antetul: acțiunea filei („Tratament”, „Plan nou”, „Montează” + „Verifică acum”, „Analiză nouă”) și „Registrul de
  tratamente” (proprietar, duce la „Registre și exporturi” din Bani).
- **Nefăcut**: Plan, Capcane și Analize sunt aceleași ecrane, pe toată lățimea, fără listă + detaliu. Calendarul
  parcele × săptămâni (întrebarea 11) nu l-am făcut.

## §8 Bani și rapoarte (doar proprietarul)

- `BaniDesktop` (în `/rapoarte`, titlul „Bani și rapoarte” doar pe desktop): cifrele perioadei (implicit anul; Luna ·
  Sezonul · Anul în antet), venit și cheltuieli pe luni, **„Profit pe parcelă (estimat)”** cu regula scrisă sub tabel și
  rândul obligatoriu **„Comune, neîmpărțite pe parcele”**, registrul de încasări și plăți pe lună (fără sold, fără
  coloana de document; Excel / PDF), „Registre și exporturi” (`#registre`).
- `src/lib/rapoarte/profit-parcela.ts`: venit = kg × prețul mediu încasat; directe = plata culesului din recoltări +
  tratamentele din Magazie pe parcela aplicării (ieșirea → produsul aplicării → aplicarea, citite pe server cu RLS-ul
  proprietarului, fără migrare); comune = cheltuieli − directe, cel puțin 0.
- `src/lib/rapoarte/registru-casa.ts`: încasările la ziua încasării (regula Rapoartelor), materialul săditor la livrare,
  plățile = cheltuieli + investiții.
- Vânzări, Cheltuieli, Investiții: listă + fișă (vânzarea: `useVanzareFisa`, mutat neschimbat din pagină; cheltuiala:
  bucățile foii) + Tabel cu totaluri și CSV. Operatorul nu ajunge la ele (regula de acces existentă).

## §9 Formularele pe desktop

- `StepForm` de la 1024 px: panou de 480 px lipit de marginea dreaptă, cât ecranul, modal (focusul, Esc, „înapoi” ca
  acum). Tastatura din aplicație nu se desenează; `NumericKeypad` ascultă deja tastele fizice, deci cifrele scrise ajung
  în același câmp.
- `sectiuni` + `salvare`: pașii ca secțiuni pe o pagină, fără „Pasul x din y” și fără progres, „Salvează” activ când
  toate sunt gata; „mai departe” derulează la secțiunea următoare. `useStepForm`, `clientSyncId`, analytics,
  `closeGuard`, ecranul de reușită — neatinse (test unitar `StepFormOPagina.test.tsx`).
- Pe o pagină: **Comanda** (clientul ales, cu „Schimbă”, apoi detaliile) și **Lucrarea**. Cele cu un singur pas sunt
  deja o pagină: Client, Culegător, Parcelă, Stadiu, Cultură, Microclimat, Linia de plan, Produs, Vânzare rapidă.
- **Nefăcut din lista aprobată**: Cheltuiala, Tratamentul, Am cumpărat, Analiza nouă, Montează capcane rămân pe pași,
  în panou. Recoltarea, Verifică capcanele, Plan nou, Am numărat etc. rămân pe pași, cum era decis.

## §10 Restul modulelor

| Modul | Ce are acum pe desktop |
|---|---|
| Clienți | listă + fișa clientului (`?id=`, vechiul `?client=`), Tabel cu CSV; la operator coloanele de bani lipsesc și din CSV |
| Culegători | listă + fișă (Activi / Inactivi) |
| Setări | două coloane: meniul setărilor + pagina (formularele pe o coloană de cel mult 768 px) |
| Recoltări, Lucrări, Stocuri, Produse | toată lățimea, butonul principal îngust; **fără** listă + detaliu |
| Material săditor, Notificări, Asociația, Admin | doar carcasa nouă (toată lățimea, antetul) |

## Teste

- **Unitare** (`npm run test:critical:unit`): **1371 / 1371**. Noi: meniul pe desktop (proprietar, operator, operator doar
  cu Livrări, superadmin, asociație; „Bani” lipsește la operator), căutarea, Ctrl K, CSV, parametrii din adresă,
  `VedereListaDetaliu`, `TabelDate`, Acasă pe desktop (calcule + plăcile de bani lipsesc la operator), comenzile pe
  desktop, tabelul parcelelor, profitul estimat, registrul de casă, `StepForm` pe o pagină.
- **E2E** (`e2e/smoke/desktop-35.spec.ts`, demo nou din `/start`, fără scrieri): la 1280 și 1440 px — fiecare ecran
  se deschide fără erori în consolă și fără text ieșit din chenar (14 ecrane), Acasă + bara grupată, lista + fișa cu
  `?id=` și săgeți, Tabel (sortare, totaluri, CSV descărcat), căutarea găsește o comandă și o parcelă, panoul de
  formular se deschide în dreapta și se închide cu Esc și X fără să salveze; la 900 px doar gruparea barei, Comenzile
  și Acasă ca pe telefon. `e2e/smoke/desktop.spec.ts` (34) actualizat la grupuri și la panoul din dreapta.
- **Smoke** (`npm run test:e2e:smoke`, `next start`, demo-uri noi): **40 / 40** după reparații. Pe telefon
  `pasi-principali` (19), `inapoi-foi` și `text-in-chenar` la 360 trec **neschimbate**. Ce au găsit primele rulări și
  ce am reparat:
  - pasul 16 (telefon) găsea fila „Magazia” de desktop, ascunsă din CSS, dar prezentă în DOM. De aici regula aplicată
    peste tot: componentele de desktop (`AntetDesktop`, `VedereListaDetaliu`, `TabelDate`, `BaniDesktop`, filele
    Tratamentelor, fișele din Comenzi / Livrări / Vânzări / Cheltuieli) **nu se randează deloc** sub 1024 px
    (`useEsteDesktop`), deci pe telefon DOM-ul e cel de dinainte;
  - `text-in-chenar` la **1440** (testul din 34, rulat pe desktop) căuta parcelele ca butoane și „Continuă” în
    formularul de lucrare; pe desktop parcelele sunt rânduri de listă, iar lucrarea e pe o pagină. Am ajustat doar
    ramura de desktop a celor doi pași (la 360 nu se schimbă nimic). Acțiunile din antet au acum aceleași nume ca pe
    telefon („Comandă nouă”, „Tratament nou”, „Adaugă cheltuială”, „Client nou”, „Culegător nou”);
  - testul nou la 1280 a găsit text ieșit din chenar în fișa comenzii (WhatsApp) și antetul care nu încăpea: acțiunile
    fișei trec deasupra detaliilor sub 1536 px, iar partea din dreapta a antetului se rupe pe două rânduri.
- Înainte de fiecare push: `lint` (0 erori, 4 avertizări vechi), `typecheck`, `check:kit`, `build` — toate verzi.
  `check:server-supabase-boundaries` pică deja pe `main` (nu e din 35), nu l-am rulat.
- O dată, suita unitară a avut un test picat la încărcare mare și a trecut la rularea imediat următoare (n-am găsit
  care; nu s-a mai repetat).

## Ce n-am putut testa

- Un cont de operator real pe desktop (fără o a doua sesiune în demo); acoperit cu teste unitare.
- Un cont de asociație pe desktop (grupul „Asociația” e testat unitar).
- Exportul Excel / PDF al registrului de casă deschis în Excel (doar fișierul generat).
- Noaptea pe ecranele noi: folosesc doar tokenii canonici (`check:kit` verde), n-am făcut capturi de noapte.

## Capturi

`docs/redesign/capturi-35/`: fiecare ecran atins la 1280 și 1440 px, și aceleași la 360 px (telefonul neschimbat).

| Ecran | 1440 px | 1280 px | 360 px (telefon) |
|---|---|---|---|
| Acasă | `1440-dashboard.png` | `1280-dashboard.png` | `360-dashboard.png` |
| Comenzi | `1440-comenzi.png` | `1280-comenzi.png` | `360-comenzi.png` |
| Comenzi · Tabel | `1440-comenzi_vedere_tabel.png` | `1280-comenzi_vedere_tabel.png` | `360-comenzi_vedere_tabel.png` |
| Livrări | `1440-livrari.png` | `1280-livrari.png` | `360-livrari.png` |
| Parcele | `1440-parcele.png` | `1280-parcele.png` | `360-parcele.png` |
| Parcele · Tabel | `1440-parcele_vedere_tabel.png` | `1280-parcele_vedere_tabel.png` | `360-parcele_vedere_tabel.png` |
| Tratamente | `1440-tratamente.png` | `1280-tratamente.png` | `360-tratamente.png` |
| Tratamente · Tabel | `1440-tratamente_vedere_tabel.png` | `1280-tratamente_vedere_tabel.png` | `360-tratamente_vedere_tabel.png` |
| Bani și rapoarte | `1440-rapoarte.png` | `1280-rapoarte.png` | `360-rapoarte.png` |
| Vânzări | `1440-vanzari.png` | `1280-vanzari.png` | `360-vanzari.png` |
| Cheltuieli | `1440-cheltuieli.png` | `1280-cheltuieli.png` | `360-cheltuieli.png` |
| Clienți | `1440-clienti.png` | `1280-clienti.png` | `360-clienti.png` |
| Culegători | `1440-culegatori.png` | `1280-culegatori.png` | `360-culegatori.png` |
| Setări › Ferma | `1440-settings_ferma.png` | `1280-settings_ferma.png` | `360-settings_ferma.png` |

La 360 px „Tabel” nu există: adresa cu `?vedere=tabel` arată pagina de telefon (ca dovadă că telefonul nu s-a schimbat).

## De curățat de mână

La prima rulare, scriptul meu de capturi a scris imaginile într-o cale greșită, folderul `C:\c` (o cale de Git Bash
citită de Node ca `C:\c\Users\…`). Le-am copiat la locul lor, dar `C:\c` a rămas, cu cele 42 de imagini. Ștergerea mi-a
fost oprită de verificarea de siguranță; folderul nu conține altceva și îl poți șterge tu.

## Ce rămâne (în ordine)

1. Listă + detaliu pentru Lucrări (cu Tabel), Plan, Capcane, Analize.
2. Pe o pagină: Cheltuiala, Tratamentul, Am cumpărat, Analiza nouă, Montează capcane.
3. Calendarul tratamentelor (parcele × săptămâni).
4. Recoltări ca tabel pe toată lățimea; Material săditor și Notificări ca listă + detaliu.
5. Profitul estimat calculat chiar în fișa parcelei (o interogare care întoarce ieșirile din Magazie pe parcele).
6. Asociația: listă + detaliu pe ecranele ei (prompt dedicat, cum s-a decis).
