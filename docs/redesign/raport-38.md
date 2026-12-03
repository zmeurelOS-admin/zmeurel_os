# Raportul promptului 38 — trecere completă prin desktop

Branch: `redesign/38` (nimic pe `main`). Planul: `docs/redesign/plan-38.md`. Testul: `e2e/smoke/densitate-desktop.spec.ts`
(regulile în `e2e/smoke/densitate.ts`, excepțiile cu motiv în `e2e/smoke/densitate-exceptii.ts`).

Pe scurt: pe desktop (de la 1024 px) nimic din aplicație nu mai rămâne la mărimea de telefon. Componentele de telefon
care se randează și pe desktop (formularele pe pași, foile, plăcile, rândurile, câmpurile, butoanele `touch`) se
micșorează singure de la 1024 px. Paginile, fișele, ferestrele, meniurile, Setările, încărcarea, erorile, Asociația și
Admin au mărimile de desktop. Sub 1024 px nu s-a schimbat nimic. Testul de densitate e paznic în `test:e2e:smoke`.

## 1. Cifrele testului de densitate

| Rulare | 1440 × 900 | 1280 × 800 |
| --- | ---: | ---: |
| Înainte (codul de pe `main`, commit 2968d90) | 3 731 | 3 005 |
| După grupul A (98d4edc) | 511 (−86 %) | 536 (−82 %) |
| După B, C, H (153a619) | 18 | (prima jumătate) 9 |
| **Final (b096741)** | **0** (48 de ecrane, 143 de ferestre) | **0** (48 de ecrane, 144 de ferestre) |

Codul de dinainte, măsurat din nou cu regulile de la final (rularea care a făcut capturile „înainte”): **4 369** la
1440 × 900, pe 48 de ecrane și 142 de ferestre. E mai mult decât 3 731 din plan fiindcă regulile s-au strâns în 38
(rândurile întregi măsurate ca rânduri, `StatusPill`, titlurile doar la 18 / 20 px) și se deschid mai multe ferestre.

### După grupul A (condiția 2)

Grupul A (variantele de desktop ale kitului de telefon, în componente) a scos **3 220 de încălcări din 3 731** la
1440 × 900 și **2 469 din 3 005** la 1280 × 800.

Ce a rămas la 1440 × 900, pe regulă: `clasa-telefon` 231, `text-mare` 174, `control-inalt` 92, `rand-inalt` 14. Pe
componentă: `StepForm` 209 (capul, subsolul, titlul pasului), fără componentă 187 (clase de telefon scrise direct în
module), `BottomSheet` 62, `Tile` 42 (plăcile cu descriere, mai înalte de 48 px), `ListRow` 7 (liniile planului, pe trei
rânduri), `BigInput` 4. Restul s-a reparat în B–I, pe ce rămânea.

### După B, C, H

18 la 1440 × 900, pe 48 de ecrane și 132 de ferestre: 14 în raportul analizei din „Vezi raportul” (previzualizarea
paginii publice, vezi excepțiile) și 4 la liniile planului de 103 px (pastila sub text). Liniile planului s-au reparat
în D (pastila lângă text, cercul de 24 px).

## 2. Ce s-a reparat, pe grupuri

Lista inițială completă (pe componentă, pe ecran și fereastră, plus ce nu prinde testul) e în `plan-38.md`, §1b și
§1c. Aici: ce s-a făcut pentru fiecare.

### A. Kitul de telefon pe desktop (98d4edc)

- Butonul unic: `size="touch"` → 32 px / 13.5 px, `touch-lg` → 36 px (tokenul nou `--d-h-principal`, 40 px la
  densitatea „Mare”), `icon-touch` → 32 px, neutrul cu chenar de 1 px.
- `Tile` (placa pe un rând, 32 px; cu descriere: cel mult 48 px, decizia 3), `Segments` și `FilterPills` (28 px),
  `ListRow` / `ToggleRow` / `CheckRow` (rânduri de 40 px, comutator 36 × 20), `SummaryRow`, `BigInput` / `BigTextarea`
  (32 px), `KgField` (un rând de 32 px), `NumberStepper`, `StatTile` / `StatHero`, `EmptyState`, `SuccessScreen`,
  `Notice`, `ActionCard`, `CalendarPanel` (zile de 32 px).
- `NumericKeypad`: ascunsă pe desktop, ascultă tastatura calculatorului (condiția 3: aceleași reguli, testate).
- Clasele stau în `src/components/kit/desktop/adaptiv.ts` (`adaptiv`, `kitTextAdaptiv`); componentele adaptate au
  `data-kit="adaptiv"`, rândurile întregi `data-rand`.
- Teste: `src/components/kit/__tests__/KitAdaptiv38.test.tsx` (clasele sunt doar `lg:`; `KgField`: gol la început,
  zecimale, cifre maxime, zero de început, Backspace, câmpul activ, `fields.setValue`, focusul în alt câmp).

### B. Formularele pe pași, foile, wizardul de butași (6de5e4f)

- `StepForm`: titlul formularului în cap, „Înapoi” / „Închide” de 32 px, eticheta pasului și bara de progres
  compacte, butoanele de jos pe un rând, aliniate la dreapta (36 px), titlurile pașilor la 18 px.
- `BottomSheet`: capul, titlul și subsolul de desktop (lățimea rămâne cea din 34).
- `Tile`: plăcile cu descriere stau câte una pe rând pe desktop, descrierea pe o linie (textul întreg în `title`).
- `ComandaButasiWizard` (condiția 4): doar ramele (panoul de 480 px din dreapta, capul cu titlul, butoanele, alegerile).
  Pașii și salvarea neatinse. Test: `src/components/vanzari-butasi/__tests__/ComandaButasiWizard38.test.tsx` trece
  prin toți pașii la 1440 px (sursa → clientul → soiurile → cantitatea și prețul → avansul → livrarea → „Salvează”) și
  verifică exact ce se salvează; al doilea test verifică capul de telefon neschimbat.

### C. Setări, meniul contului, căutarea și trecerea modulelor (153a619)

- `SetariUi`: rândurile (44 px), iconițele, grupurile, cardurile; rândurile marcate `data-rand`.
- Meniul contului din bara laterală (32 px), căutarea (Ctrl K, câmpul de 36 px).
- Modulele refăcute importă `kitTextAdaptiv as kitText` (94 de fișiere): aceeași scară pe telefon, cea de desktop de
  la 1024 px. Neatinse: prima pagină, autentificarea, `/start`, invitația, magazinul, raportul public `/a/[token]`.
- Clasele de telefon scrise direct în module (`min-h-touch`, `size-touch`, `h-touch`, 30 de locuri) au lângă ele
  înlocuirea din `adaptiv`: calendarul tratamentelor (celule de 32 px), clopoțelul, Notificări, Mai mult, Ferma
  („Sunt la fermă”), demo-ul, magazia (pragul „pe terminate”), rândurile din Clienți, Culegători, Livrări, Lucrări,
  Acasă, Parcele (solarul), Tratamente (pasul „Când”).

### D–G (34a46f9)

- D, fișele: liniile planului (Tratamente → Plan și „Planul întreg”) cu pastila lângă text și cercul de 24 px. Fișele
  aplicării, capcanelor, produsului din magazie, analizei și parcelei trec testul prin componentele adaptate din A și
  textul din C. Nu le-am mutat pe `GrilaDetalii` / `TabelMic`, cum scria planul (vezi „Ce rămâne”).
- E, Acasă: „De făcut” la 15 px (C); cercurile rândurilor din Acasă, din mementoul analizei și din plan la 24 px;
  `MementoAcasa`, `IntrebareStadiuCard`, `PrimiiPasi`, „Pune locul fermei” folosesc numai componente adaptate.
- F, încărcarea: `Incarcare` / `IncarcareDesktop` (`kit/desktop/IncarcareDesktop.tsx`). Fiecare din cele 32 de
  `loading.tsx` are scheletul de telefon de azi (`lg:hidden`) și unul de desktop (`hidden lg:flex`): antetul de 52 px,
  bara de unelte de 46 px și forma paginii (listă + fișă, panou, Setări, fișă). Două noduri, alese din CSS (decizia 4).
- F, erorile: `ErrorState` (cele 7 `error.tsx` și paginile care îl folosesc) compact pe desktop. `.agri-cta` și
  `.agri-card` sunt în afara straturilor Tailwind și câștigau peste `lg:`; regula de desktop pentru ele stă în
  `globals.css`, doar pe `[data-kit='adaptiv']`.
- G, Asociația și Admin: layout-urile pun `data-desktop-compact` (cu `display: contents`, așezarea nu se schimbă). De
  la 1024 px, butoanele shadcn `default` / `sm` / `lg` / `icon*`, câmpurile și selectoarele de sub el au 32 px și text
  de 13.5 px; cifrele KPI 20 px; cardul cu padding 24 px la 16. Test: `DesktopCompact38.test.tsx`.

### H. „Încasează” doar la proprietar și migrarea (79946f7)

- Condiția 5: `poateIncasa(canWrite, memberRole)` (`src/lib/vanzari/incasari.ts`, testată). La Comenzi și la Vânzări,
  pe desktop și pe telefon, operatorul nu vede „Încasează”, „Marchează încasat azi”, plata parțială, „Marchează
  neîncasat”. Restricția RPC-urilor pe server rămâne separată (nu în 38).
- Rămâne vizibilă operatorului alegerea „Încasat / Neîncasat” din pasul de livrare (livrarea o face și livratorul), și
  modulul de butași (are propriul RPC, doar proprietar).
- Condiția 6: `supabase/migrations/20261202100000_revoke_vanzari_butasi_plati.sql`
  (`revoke insert, update, delete on public.vanzari_butasi_plati from authenticated;`). **Neaplicată**; o aplică Andrei.

### I. Testul, paznic

- Testul de densitate nu mai cere `DENSITATE_DESKTOP=1`: rulează în `test:e2e:smoke` și pică la orice încălcare care
  nu e în `densitate-exceptii.ts`.
- `DENSITATE_În `docs/redesign/capturi-38/`, cu indexul `README.md` (fiecare pereche înainte / după, cu legături):

- `inainte-1440/` și `dupa-1440/`: **139 de perechi** la 1440 × 900, câte una pentru fiecare pagină și fereastră pe
  care testul le-a deschis în ambele rulări (paginile, formularele noi și de editare, foile, meniurile, Setările,
  clopoțelul, contul, căutarea). Le face testul de densitate, cu `DENSITATE_CAPTURI=<dosar>`.
- `inainte-360/` și `dupa-360/`: **26 de perechi** la 360 px (22 de pagini, 4 formulare), dovada pentru telefon:
  aceleași ecrane, aceleași mărimi. Le face `e2e/smoke/capturi-38.spec.ts` (doar la cerere, `CAPTURI_38=<dosar>`).

Capturile „înainte” vin dintr-un build al commit-ului 2968d90 în același checkout (cu testele de capturi copiate
temporar lângă el), pe același tip de demo nou.

Câteva perechi reprezentative:

| Ce | Înainte | După |
| --- | --- | --- |
| Tratament nou (panoul de formular) | [înainte](capturi-38/inainte-1440/1440-tratamente--Tratament_nou.jpg) | [după](capturi-38/dupa-1440/1440-tratamente--Tratament_nou.jpg) |
| Recoltare (cântarul pe desktop) | [înainte](capturi-38/inainte-1440/1440-recoltari--Adaugă_kg.jpg) | [după](capturi-38/dupa-1440/1440-recoltari--Adaugă_kg.jpg) |
| Comandă nouă | [înainte](capturi-38/inainte-1440/1440-comenzi--Comandă_nouă.jpg) | [după](capturi-38/dupa-1440/1440-comenzi--Comandă_nouă.jpg) |
| Material săditor, wizardul | [înainte](capturi-38/inainte-1440/1440-vanzari_butasi--Vânzare_nouă.jpg) | [după](capturi-38/dupa-1440/1440-vanzari_butasi--Vânzare_nouă.jpg) |
| Setări | [înainte](capturi-38/inainte-1440/1440-settings.jpg) | [după](capturi-38/dupa-1440/1440-settings.jpg) |
| Clopoțelul | [înainte](capturi-38/inainte-1440/1440-dashboard--Clopoțelul.jpg) | [după](capturi-38/dupa-1440/1440-dashboard--Clopoțelul.jpg) |
| Tratamente → Plan | [înainte](capturi-38/inainte-1440/1440-tratamente_tab_plan.jpg) | [după](capturi-38/dupa-1440/1440-tratamente_tab_plan.jpg) |
| Calendarul tratamentelor | [înainte](capturi-38/inainte-1440/1440-tratamente_vedere_calendar.jpg) | [după](capturi-38/dupa-1440/1440-tratamente_vedere_calendar.jpg) |
| Telefon: parcelă nouă (360) | [înainte](capturi-38/inainte-360/360-parcele_nou_1.jpg) | [după](capturi-38/dupa-360/360-parcele_nou_1.jpg) |
| Telefon: Acasă (360) | [înainte](capturi-38/inainte-360/360-dashboard.jpg) | [după](capturi-38/dupa-360/360-dashboard.jpg) |=<dosar>` face o captură la fiecare pagină și fereastră măsurată (capturile de mai jos).

## 3. Excepțiile (motivate, în `densitate-exceptii.ts`)

| Selector | Reguli | Motiv |
| --- | --- | --- |
| `[data-kit-nume="NumericKeypad"]` | `control-inalt` | tastele de 60 px sunt fixe (CLAUDE.md); pe desktop tastatura nu se mai randează vizibil |
| `[data-tinta-mica]` | `control-inalt` | ținta mică din câmpul de căutare (37) |
| `[data-kit-nume="Tile"]` | `control-inalt` până la 48 px | placa cu descriere = buton pe două rânduri (decizia 3) |
| `[data-raport-public]` | `clasa-telefon`, `text-mare` | previzualizarea raportului public `/a/[token]` în „Vezi raportul”: ce vede cumpărătorul, de obicei pe telefon; planul păstrează raportul neschimbat, doar dialogul din jur e compact |

## 4. Abaterea de la plan: `lg:` în loc de `useEsteDesktop`

Planul propunea ramurile de desktop ale kitului alese cu `useEsteDesktop`, cu motivul că o clasă `lg:` ar schimba și
intervalul 768–1023. Motivul e greșit: `lg:` începe la 1024 px, exact pragul lui `useEsteDesktop`, deci 768–1023 nu se
schimbă (condiția 1). Am ales clasele `lg:` pentru că:

- nu există o primă desenare la mărimea de telefon (hook-ul știe lățimea abia după montare);
- nu se dublează nodurile în DOM (testele de telefon nu găsesc noduri de desktop ascunse);
- clasele stau toate în `kit/desktop/adaptiv.ts`, verificate de testul unitar „fiecare clasă începe cu `lg:`”.

`useEsteDesktop` a rămas doar unde se adaugă un nod doar pe desktop: titlul din capul `StepForm` și al wizardului de
butași. Fișierele de kit nu au intrat în `KIT_DESKTOP_MIXED_FILES`: clasele de desktop nu sunt scrise în ele, ci
importate din `adaptiv.ts`.

## 5. Condițiile din aviz

1. Sub 1024 px nimic nou: doar clase `lg:` (testat), testele kitului de azi trec neschimbate, setul smoke de telefon,
   `inapoi-foi` și `text-in-chenar` la 360 / 360-mare trec (secțiunea 8).
2. Densitatea după A: secțiunea 1.
3. `KgField` pe desktop: aceleași reguli ca tastatura din aplicație, câte un test pe regulă (`KitAdaptiv38.test.tsx`).
4. `ComandaButasiWizard`: doar ramele; testul care trece prin toți pașii la 1440 px.
5. „Încasează” ascuns operatorului la Comenzi și Vânzări, pe desktop și pe telefon.
6. Migrarea: scrisă, **neaplicată**.
7. Densitatea trece la 1280 × 800 și 1440 × 900: **0 încălcări** la amândouă, cu cele patru excepții din secțiunea 3.

## 6. Ce rămâne

- **Fișele (D) nu sunt mutate pe `GrilaDetalii` / `TabelMic`**, cum scria planul: aplicarea de tratament, grupul de
  capcane, produsul din magazie, analiza și parcela folosesc tot `SummaryList`, `ListRow`, `StatHero`, acum adaptate
  (rânduri de 40 px, text de 13.5 px). Trec testul și arată compact (capturile), dar nu au forma tabelară a fișelor
  din 36–37. E o refacere de structură, nu de mărime; o las pentru un prompt separat.
- **Pașii 2…n ai formularelor, ecranele de reușită și ferestrele care cer o stare anume** („Încasează”, oprirea din
  Livrări, cântăririle unui culegător, fișa membrului din Echipa, „A început …?”, extrasezonul): testul nu ajunge la
  ele (cer date sau o stare pe care demo-ul n-o are). Sunt făcute numai din componentele adaptate (A, B), verificate
  prin testele unitare ale componentelor, nu vizual, pe fiecare.
- **Asociația și Admin: fără capturi.** Demo-ul nu e de asociație, nu am un cont de superadmin pentru test, iar ferma
  lui Andrei nu se folosește pentru logare. Verificarea e testul unitar `DesktopCompact38.test.tsx` (atributele țintite
  și regulile CSS). Structura paginilor Asociației (`ui/desktop/*`) rămâne, ca în plan.
- **În afara zonei testului:** bannerul demo (text de 16 px, deasupra aplicației) și subsolul barei laterale („Cont
  demo”, „Scrie-mi o problemă…”, din 35) se văd mai mari decât restul pe capturi. Testul măsoară `main` și
  ferestrele; nu le-am schimbat în 38.
- **Restricția „Încasează” pe server** (RPC-urile de încasare doar pentru proprietar) rămâne separată, cum s-a cerut;
  în 38 e doar ascunsă în interfață.
- **Migrarea** `20261202100000_revoke_vanzari_butasi_plati.sql` e scrisă, **neaplicată** (o aplică Andrei).
- Capturile de telefon cu formulare: butonul „+” al paginii (cel plutitor) l-am găsit doar la Material săditor; restul
  formularelor de telefon sunt cele deschise din adresă (analiză nouă, verificarea capcanelor, parcelă nouă).

## 7. Capturile

În `docs/redesign/capturi-38/`, cu indexul `README.md` (fiecare pereche înainte / după, cu legături):

- `inainte-1440/` și `dupa-1440/`: **139 de perechi** la 1440 × 900, câte una pentru fiecare pagină și fereastră pe
  care testul le-a deschis în ambele rulări (paginile, formularele noi și de editare, foile, meniurile, Setările,
  clopoțelul, contul, căutarea). Le face testul de densitate, cu `DENSITATE_CAPTURI=<dosar>`.
- `inainte-360/` și `dupa-360/`: **26 de perechi** la 360 px (22 de pagini, 4 formulare), dovada pentru telefon:
  aceleași ecrane, aceleași mărimi. Le face `e2e/smoke/capturi-38.spec.ts` (doar la cerere, `CAPTURI_38=<dosar>`).

Capturile „înainte” vin dintr-un build al commit-ului 2968d90 în același checkout (cu testele de capturi copiate
temporar lângă el), pe același tip de demo nou.

Câteva perechi reprezentative:

| Ce | Înainte | După |
| --- | --- | --- |
| Tratament nou (panoul de formular) | [înainte](capturi-38/inainte-1440/1440-tratamente--Tratament_nou.jpg) | [după](capturi-38/dupa-1440/1440-tratamente--Tratament_nou.jpg) |
| Recoltare (cântarul pe desktop) | [înainte](capturi-38/inainte-1440/1440-recoltari--Adaugă_kg.jpg) | [după](capturi-38/dupa-1440/1440-recoltari--Adaugă_kg.jpg) |
| Comandă nouă | [înainte](capturi-38/inainte-1440/1440-comenzi--Comandă_nouă.jpg) | [după](capturi-38/dupa-1440/1440-comenzi--Comandă_nouă.jpg) |
| Material săditor, wizardul | [înainte](capturi-38/inainte-1440/1440-vanzari_butasi--Vânzare_nouă.jpg) | [după](capturi-38/dupa-1440/1440-vanzari_butasi--Vânzare_nouă.jpg) |
| Setări | [înainte](capturi-38/inainte-1440/1440-settings.jpg) | [după](capturi-38/dupa-1440/1440-settings.jpg) |
| Clopoțelul | [înainte](capturi-38/inainte-1440/1440-dashboard--Clopoțelul.jpg) | [după](capturi-38/dupa-1440/1440-dashboard--Clopoțelul.jpg) |
| Tratamente → Plan | [înainte](capturi-38/inainte-1440/1440-tratamente_tab_plan.jpg) | [după](capturi-38/dupa-1440/1440-tratamente_tab_plan.jpg) |
| Calendarul tratamentelor | [înainte](capturi-38/inainte-1440/1440-tratamente_vedere_calendar.jpg) | [după](capturi-38/dupa-1440/1440-tratamente_vedere_calendar.jpg) |
| Telefon: parcelă nouă (360) | [înainte](capturi-38/inainte-360/360-parcele_nou_1.jpg) | [după](capturi-38/dupa-360/360-parcele_nou_1.jpg) |
| Telefon: Acasă (360) | [înainte](capturi-38/inainte-360/360-dashboard.jpg) | [după](capturi-38/dupa-360/360-dashboard.jpg) |

## 8. Rulările de la final

Pe un `next build` al ultimului commit, pornit cu `next start`, pe demo-uri noi create din `/start`:

- poarta de dinainte de fiecare push: `test:critical:unit` (198 de fișiere, 1 537 de teste), `lint` (0 erori, 4
  avertismente vechi), `typecheck`, `check:kit`, `check:brand`, `build`: trec;
- `npm run test:e2e:smoke` (cu testul de densitate inclus ca paznic): **66 trecute, 5 sărite, 1 picat**. Sărite sunt
  capturile la cerere (`capturi-37`, `capturi-38`). Au trecut: `demo-domeniu`, densitatea la 1440 × 900, `desktop`,
  `desktop-35` (1280 și 1440, plus 900 px), `desktop-36` (1280, 1440 și 360), `desktop-37` (fișa la 1440 și 1920,
  bara de unelte la 1280, **text în chenar la 1280, 1440 și 1920**), `inapoi-foi`, cei 19 pași principali (telefon),
  **text în chenar la 360, 360-mare și 1440**;
- picat a fost densitatea la 1280 × 800, după 843 ms, nu din cauza unei încălcări: „Tracing is already stopping”.
  Contextul testului deschide peste 140 de ferestre, iar oprirea urmei (`trace: retain-on-failure`) la închiderea lui
  nu se mai termina; închiderea cu limită de timp lăsa urma pe jumătate oprită, iar testul următor pica. Reparat:
  testul de densitate rulează cu `trace: 'off'` (raportul lui JSON spune oricum ce și unde), iar închiderea
  contextului are o limită de 10 s;
- testul de densitate, singur, după reparație, ambele lățimi în același proces: **2 trecute** (1440 × 900 în 6,4 min, 1280 × 800 în 6,9 min), 0 încălcări, procesul se încheie singur.

Rulările întâi ale setului smoke au mai picat din alte două motive, nu din cod: mai multe demo-uri create în paralel
pe baza de producție au depășit limita de 90 s la crearea demo-ului (rulările le-am eșalonat), iar prima variantă a
închiderii contextului a blocat procesul la final.
