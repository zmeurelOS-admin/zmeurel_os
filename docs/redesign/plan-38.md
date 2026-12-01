# Planul promptului 38 — trecere completă prin desktop: nimic cu „feel de mobil”

Branch `redesign/38`, din `origin/main` (`4c0afe8`, promptul 38). Acest commit conține **doar planul și testul de
densitate** (testul e marcat `test.fixme`, „așteptat să pice”, și rulează doar cu `DENSITATE_DESKTOP=1`). După
aprobare: implementez pe același branch, commit + push pe grupuri, **fără merge în `main`**.

**Telefonul (sub 1024 px) nu se schimbă.** Variantele de desktop stau în `src/components/kit/desktop/` și se aleg la
randare cu `useEsteDesktop()` (regula din 35: nodurile de desktop nu se pun în DOM sub 1024 px).

---

## §1 Testul de densitate (scris și rulat)

Fișierele:

- `e2e/smoke/densitate-desktop.spec.ts`: testul, în `test:e2e:smoke`;
- `e2e/smoke/densitate.ts`: măsurătoarea din pagină (`masoaraDensitate`);
- `e2e/smoke/densitate-exceptii.ts`: excepțiile, fiecare cu selectorul, regulile și motivul.

Ce face, într-un demo nou creat din `/start`, la **1440 × 900** și **1280 × 800**:

1. Deschide toate rutele barei laterale de desktop, luate direct din `meniuDesktop()` (`src/lib/navigatie/meniu.ts`).
   O rută nouă în meniu intră singură în test. În plus deschide:
   - vederile: Tabel, Calendar, filele Tratamentelor, Magazia, Notificări, setările notificărilor;
   - Setări cu toate paginile, Echipa, Actele fermei, Contul, „Planul tău”;
   - sub-paginile, găsite din primul element al listei: fișa parcelei, planul întreg, fișa grupului de capcane, fișa
     produsului din magazie, raportul unei analize (`&raport=`).
2. Pe fiecare pagină apasă fiecare buton care deschide ceva, din antet, bara de unelte, fișă și pagină:
   - formularul nou, editarea, „Încasează”, „Mută”, „Am livrat-o deja”, „Stadiul”, „Verifică acum”, „Am cumpărat”;
   - filtrele, sortarea, selectorul de sezon, meniurile „⋯”;
   - elementele din meniurile „⋯” care deschid ceva.

   Măsoară fereastra / meniul / pasul nou din fișă și îl închide fără salvare: Esc, apoi pagina se reîncarcă.
3. Deschide și ferestrele din afara paginii: clopoțelul și meniul contului din bara laterală, căutarea (Ctrl K).
4. **Nu scrie nimic în demo.** Butoanele care salvează, șterg, trimit, bifează sau ies din cont nu se apasă (lista
   `NU_APASA`). Se apasă doar cele care deschid ceva (lista `DESCHIDE`, plus orice buton cu `aria-haspopup` /
   `aria-expanded`).

Regulile (pe `main` și pe ferestrele deschise, fără bannerul demo, care stă în afara lui):

| Regula | Pică la |
|---|---|
| `control-inalt` | buton / link-buton / câmp / select / filă / alegere vizibil(ă) mai înalt de **36 px**. Nu intră: `textarea` (zona de tastare), graficele, rândurile de listă |
| `text-mare` | text de interfață peste **15 px**. Titlul paginii (`text-d-titlu`, 18) și al fișei (`text-d-fisa`, 20) au mărimea lor, după clasa de desktop |
| `kit-telefon` | o componentă din kitul de telefon randată pe desktop (atributul nou `data-kit="telefon"`, cu numele în `data-kit-nume`) |
| `clasa-telefon` | `h-touch`, `h-touch-lg`, `min-h-touch`, `size-touch`, `text-[17px]`, `text-[26px]`, `--kit-fs-base/card/section/screen/figure`, fără înlocuire `lg:` pe același element |
| `foaie-jos` | o fereastră lipită jos, pe toată lățimea |
| `padding-card` | card (colțuri rotunjite + chenar / umbră / fundal) cu padding peste **16 px** |
| `rand-inalt` | rând de listă (`role=option`, `li`, `tr`, `role=row`) mai înalt de **72 px** |

Ce am adăugat în cod ca testul să poată găsi componentele (fără nicio schimbare de aspect):

- `data-kit="telefon"` + `data-kit-nume="…"` pe rădăcina componentelor de telefon: `Tile`, `TileGroup`,
  `Segments`, `FilterPills`, `StatTile`, `StatHero`, `EmptyState`, `BigInput`, `BigTextarea`, `ListRow`,
  `ToggleRow`, `CheckRow`, `ActionCard`, `NumericKeypad`, `KgField`, `NumberStepper`, `SummaryRow`, `SummaryList`,
  `SuccessScreen`, `CalendarPanel`;
- doar `data-kit-nume` (pentru raport, fără să fie încălcare) pe `StepForm`, `BottomSheet`, `Notice`;
- `data-fereastra` pe panoul clopoțelului de pe desktop (`NotificationBell.tsx`). E un panou fără rol de fereastră,
  iar fără atribut testul nu l-ar găsi.

Raportul: fiecare încălcare are ruta, fereastra, regula, mărimea, elementul, un selector scurt și componenta din kit.
Mesajul testului listează câte o linie pe încălcare. JSON-ul complet ajunge în
`test-results/densitate-desktop/raport.json`.

Rularea la lucru:

```powershell
$env:DENSITATE_DESKTOP='1'; npx playwright test --config=playwright.smoke.config.ts densitate-desktop
```

- `DENSITATE_ECRANE='/comenzi,Fișa parcelei'` și `DENSITATE_LATIMI='1440'` restrâng rularea;
- `DENSITATE_STARE=<fișier>` păstrează demo-ul între rulări;
- `DENSITATE_JURNAL=1` arată ce butoane apasă.

Din Git Bash trebuie și `MSYS_NO_PATHCONV=1`, altfel rutele `/…` devin căi Windows.

**La final** dispare condiția `DENSITATE_DESKTOP`, iar testul rămâne paznic în `test:e2e:smoke`.

---

## §1b Rezultatul pe codul de acum (lista de lucru)

Rulat pe `origin/main` + atributele de mai sus, build de producție, demo nou „Fructe de pădure”, 1 decembrie 2026.

**La 1440 × 900: 3 731 de încălcări**, pe 46 de pagini și 90 de ferestre deschise. Pe ecranele la care fișa s-a
încărcat după măsurare (Comenzi, Tratamente → Aplicări) iau cifrele din rularea anterioară, identică în rest.
**La 1280 × 800: 3 005 de încălcări** pe 46 de pagini și 95 de ferestre (rularea a pornit după ce am adăugat Livrări și
așteptarea fișei). Ultimul ecran din a doua jumătate (raportul analizei) nu era gata la commit; la 1440 are 33.
Încălcările sunt aceleași ca la 1440, pe aceleași componente: lățimea nu schimbă mărimile. Diferențele sunt doar de
număr (calendarul tratamentelor iese 0 la 1280 fiindcă celulele s-au desenat după măsurare; „Vezi raportul” are 49 de
încălcări, cu mai multe rânduri vizibile).

Pe regulă (1440): `clasa-telefon` 1 314 · `text-mare` 898 · `control-inalt` 871 · `kit-telefon` 537 ·
`rand-inalt` 108 · `padding-card` 3 · `foaie-jos` 0. Nicio fereastră nu e foaie de jos pe desktop: `BottomSheet` e deja
dialog centrat, dar cu conținutul de telefon.

Pe componentă (1440, de câte ori apare o încălcare în ea):

| Componenta | Încălcări | Ce e greșit pe desktop |
|---|---|---|
| `Tile` / `TileGroup` | 751 | plăci de 56–90 px, text 17 px, două rânduri |
| `StepForm` (panoul de formular) | 574 | butoanele „Înapoi” / „Închide” de 48 px, „Salvează” de 56 px, eticheta pasului 15 px, titlurile secțiunilor 15–17 px |
| `CalendarPanel` | 500 | zilele de 48 px, text 17 px, scurtăturile de 56 px |
| `ListRow` | 468 | rânduri de 64–125 px, text 17 px, avatar mare |
| `FilterPills` | 327 | pastile de 48 px |
| fără componentă din kit | 293 | butoane `size="touch"` / `touch-lg` puse direct, text `kitText.base`, rânduri `SetariUi` de 60 px (detaliile în tabelul de mai jos) |
| `ToggleRow` | 190 | rânduri de 64 px, comutator mare, text 17 px |
| `BigInput` / `BigTextarea` | 207 | câmpuri de 56 px, text 17 px, eticheta 15 px |
| `BottomSheet` | 155 | titlul de 22 px, „Închide” de 48 px, butoanele din subsol de 56 px |
| `Segments` | 86 | segmente de 48 px |
| `CheckRow` | 52 | rânduri de 56 px |
| `KgField` | 45 | cifra mare (pasul de kg) în loc de câmp; tastatura din aplicație e deja ascunsă pe desktop |
| `SummaryRow` / `SummaryList` | 46 | rânduri de 64 px, text 17 px |
| `EmptyState` | 21 | pictograma de 40 px, titlul de 19 px, `py-10` |
| `StatHero` | 16 | caseta verde cu cifra de 64 px și padding 20 px |

### Pe ecran și fereastră (1440 × 900)

Cifra = încălcările măsurate. Fișierul vinovat e cel care randează componenta de telefon sau clasele de telefon. Unde
cauza e o componentă din kit, reparația se face în kit (§2, grupul A) și fișierul doar o folosește.

**Vânzări**

| Ecran › fereastră | # | Ce pică | Fișierul |
|---|---|---|---|
| Comenzi (pagina) | 0 | — | — |
| Comenzi › Din mesaj | 13 | `BottomSheet`, `BigTextarea` | `app/(dashboard)/comenzi/ComenziDinMesajSheet.tsx` |
| Comenzi › Comandă nouă | 33 | `StepForm`, `BigInput` (căutarea clientului), `ListRow` (clienții) | `components/comenzi/ComandaStepForm.tsx` |
| Comenzi › Editează | 99 | `StepForm`, `Tile` (produs, cal., livrare), `SummaryRow`, `ToggleRow` | `components/comenzi/ComandaStepForm.tsx`, `ComandaDetaliiStep.tsx` |
| Comenzi › Mută | 109 | `CalendarPanel`, „Fără dată” / „Înapoi” de 56 px | `components/comenzi/useComandaFisa.tsx` (pasul `muta` din fișă) |
| Comenzi › ⋯ › Am livrat-o deja | 15 | `BigInput`, `Segments`, „Da, livrat” / „Înapoi” de 56 px | `components/comenzi/useComandaFisa.tsx` (pasul `livreaza`) |
| Comenzi (Tabel) › aceleași ferestre | 46 | idem | idem |
| Clienți › Client nou / Editează | 38 / 36 | `StepForm`, `BigInput`, `Tile`, `BigTextarea` | `components/clienti/ClientStepForm.tsx` |
| Stocuri (pagina) | 1 | textul de 16 px „Poți pune în livrare acum…” | `app/(dashboard)/stocuri/StocuriPageClient.tsx` |
| Stocuri › Pierdere / Ajustează | 22 / 26 | `StepForm`, `Tile` | `components/stocuri/PierdereStocForm.tsx`, `AjustareStocForm.tsx` |
| Vânzări (pagina, listă goală) | 3 | `EmptyState` | `components/vanzari/VanzariDesktop.tsx` |
| Vânzări › Vânzare rapidă | 25 | `StepForm`, `KgField` | `components/vanzari/VanzareRapidaForm.tsx` |
| Produse (pagina) | 1 | linkul de 16 px „Prețul la comenzi vine din…” | `app/(dashboard)/produse/ProdusePageClient.tsx` |
| Produse › Produs / Editează | 37 / 40 | `StepForm`, `BigInput`, `FilterPills`, `ToggleRow` | `components/produse/ProdusForm.tsx` |
| Material săditor (pagina, sezon gol) | 3 | `EmptyState` | `components/vanzari-butasi/desktop/ButasiDesktop.tsx` |
| Material săditor › Vânzare nouă | 24 | fereastră proprie, nu din kit: titlu 26 px, plăci de 90 px („WhatsApp”, „Telefon”…), „Închide” de 48 px | `components/vanzari-butasi/ComandaButasiWizard.tsx` |
| Material săditor › sezonul, sortarea | 0 | — | — |

**Ferma**

| Ecran › fereastră | # | Ce pică | Fișierul |
|---|---|---|---|
| Parcele și fișa parcelei (pagina) | 8 | `ListRow` în fișă (culesul / analiza) | `app/(dashboard)/parcele/[id]/ParcelaFisaClient.tsx`, `components/analize/CulesSiAnalizaParcela.tsx` |
| Parcele › Parcelă (nouă / editare) | 55 | `StepForm`, `BigInput`, `FilterPills`, `Segments` | `components/parcele/ParcelaStepForm.tsx` |
| Parcele › Lucrare | 109 | `StepForm`, `Tile`, `FilterPills`, `Segments`, `BigInput`, `BigTextarea` | `components/lucrari/LucrareStepForm.tsx` |
| Parcele › Stadiul / Actualizează | 71 / 71 | `StepForm`, `Tile` (11 stadii), `ListRow`, `BigTextarea` | `components/parcele/StadiuStepForm.tsx` |
| Parcele › Schimbă data culesului | 110 | `BottomSheet`, `CalendarPanel` | `components/analize/CulesSiAnalizaParcela.tsx` |
| Tratamente › Aplicări (fișa aplicării) | 19 | `SummaryList` / `SummaryRow` | `app/(dashboard)/tratamente/TratamentePageClient.tsx` |
| Tratamente › Tratament nou | 33 | `StepForm`, `ListRow` (rând de 75 px), `Tile` | `components/tratamente/TratamentStepForm.tsx`, `PasCand.tsx` |
| Tratamente › Calendar | 28 | celulele calendarului de 48 px (`h-touch`) | `components/tratamente/CalendarTratamente.tsx` |
| Tratamente › Plan (și „Planul întreg”) | 72 | `ListRow` (rânduri de 89–125 px), „E timpul pentru …” la 26 px, „Vezi planul întreg” de 48 px | `components/plan/PlanTab.tsx`, `app/(dashboard)/tratamente/plan/[planId]/PlanIntregClient.tsx` |
| Plan › Plan nou | 14 | `StepForm`, `Tile` | `components/plan/PlanNouStepForm.tsx` |
| Plan › Linie | 47 | `StepForm`, `FilterPills`, `Segments`, `BigInput`, `ToggleRow` | `components/plan/LinieStepForm.tsx` |
| Plan › Schimbă parcelele | 31 | `BottomSheet`, `CheckRow` | `PlanIntregClient.tsx` |
| Capcane (fișa grupului, și pagina ei) | 29 / 27 | `SummaryList` / `SummaryRow`, rândurile tratamentelor la 17 px | `app/(dashboard)/tratamente/capcane/[grupId]/GrupCapcaneClient.tsx` |
| Capcane › Verifică acum | 23 | `StepForm`, `KgField`, `ToggleRow` | `components/capcane/VerificaStepForm.tsx` |
| Capcane › Montează | 66 | `StepForm`, `Tile`, `FilterPills` | `components/capcane/MonteazaStepForm.tsx` |
| Analize (fișa analizei) | 6 | rândurile istoricului la 17 px | `components/analize/AnalizaFisa.tsx` |
| Analize › Analiză nouă / ⋯ › Editează prelevarea | 148 / 148 | `StepForm`, `FilterPills`, `CalendarPanel`, `BigInput`, `Segments`, `BigTextarea` | `components/analize/AnalizaNouaStepForm.tsx` |
| Analize › Editează rezultatul | 39 | `StepForm`, `Segments`, `BigInput`, `BigTextarea`, `ToggleRow` | `components/analize/RezultatStepForm.tsx` |
| Analize › Vezi raportul (și `&raport=`) | 33 | `BottomSheet`, `ToggleRow` | `components/analize/RaportSheet.tsx` |
| Magazia (fișa produsului, și pagina ei) | 17 | `StatHero`, rândul pragului `min-h-touch`, „Schimbă” de 48 px, mișcările la 17 px | `app/(dashboard)/tratamente/magazie/[produsId]/ProdusMagazieClient.tsx` |
| Magazia › Am cumpărat | 105 | `StepForm`, `BigInput`, `ListRow` (produsele, rânduri de 72+ px) | `components/magazie/AmCumparatStepForm.tsx` |
| Magazia › Schimbă (pragul) | 14 | `BottomSheet`, `BigInput` | `ProdusMagazieClient.tsx` |
| Recoltări (pagina, ziua goală) | 3 | `EmptyState` | `app/(dashboard)/recoltari/RecoltariPageClient.tsx` |
| Recoltări › Adaugă kg | 42 | `StepForm`, `Tile` (parcelele, culegătorii) | `components/recoltari/RecoltareStepForm.tsx` |
| Lucrări (pagina, goală) | 3 | `EmptyState` | `app/(dashboard)/lucrari/LucrariPageClient.tsx` |
| Lucrări › Lucrare nouă | 109 / 93 | ca la Parcele › Lucrare | `components/lucrari/LucrareStepForm.tsx` |
| Culegători › Culegător nou / Editează | 38 / 38 | `StepForm`, `BigInput`, `Tile`, `BigTextarea` | `components/culegatori/CulegatorStepForm.tsx` |

**Bani**

| Ecran › fereastră | # | Ce pică | Fișierul |
|---|---|---|---|
| Bani și rapoarte (pagina) | 0 | — | — |
| Bani › Exportă | 18 | `BottomSheet`: titlul, butoanele de 56 px, opțiunile la 17 px | `components/rapoarte/ExportRaportSheet.tsx` |
| Cheltuieli (pagina, perioadă goală) | 3 | `EmptyState` | `components/cheltuieli/CheltuieliDesktop.tsx` |
| Cheltuieli › Adaugă cheltuială | 60 | `StepForm`, `Tile` (categoriile), `KgField` (suma) | `components/cheltuieli/CheltuialaStepForm.tsx` |
| Investiții › Adaugă / Editează | 55 / 56 | idem | idem |

**Acasă, Setări, cont, ferestrele globale**

| Ecran › fereastră | # | Ce pică | Fișierul |
|---|---|---|---|
| Acasă | 2 | titlul „De făcut” la 19 px | `components/acasa/Acasa.tsx` (`doarDeFacut`) |
| Acasă › Verifică acum / Recoltarea de azi | — | ferestrele lor sunt cele de la Capcane / Recoltări | — |
| Setări (meniul) | 26 | rândurile `NavRow` de 60 px, numele la 17 px | `components/setari/SetariUi.tsx` |
| Setări › Ferma | 18 | `BigInput` ×3, „Sunt la fermă…” de 48 px, rândurile la 17 px, „Salvează” de 56 px | `app/(dashboard)/settings/ferma/FermaPageClient.tsx`, `SetariUi.tsx` |
| Setări › Actele fermei | 20 | `ListRow`, `CheckRow` | `app/(dashboard)/settings/ferma/acte/…` (pagina), `components/acte/*` |
| Acte › Atestat / Poza atestatului | 112 / 10 | `BottomSheet`, `BigInput`, `CalendarPanel` | `components/acte/ActeFoaie.tsx` |
| Setări › Echipa | 5 | „Invită pe cineva” de 56 px, numele la 17 px | `app/(dashboard)/settings/echipa/EchipaClient.tsx` |
| Echipa › Invită | 22 | `StepForm`, `Tile`, `BigInput` | `components/echipa/InvitaStepForm.tsx` |
| Setări › Contul tău | 36 | `ActionRow` de 60 px, butoanele „Descarcă …” de 48 px | `app/(dashboard)/settings/cont/ContPageClient.tsx`, `SetariUi.tsx` |
| Cont › Telefonul tău | 10 | `BigInput`, „Renunț” / „Salvează” de 48 px | `ContPageClient.tsx` |
| Cont › Activități (zona de ștergere) | 1 | rând de 60 px | `ContPageClient.tsx` |
| Setări › Ce arată Acasă | 31 | `Segments`, `BigInput`, `ToggleRow`, „Salvează” de 56 px | `app/(dashboard)/settings/acasa/page.tsx` + componenta lui |
| Setări › Aspect | 16 | `Segments`, `ToggleRow` | `app/(dashboard)/settings/aspect/page.tsx` |
| Setări › Prețul standard | 27 | `Tile`, `BigInput`, prețul la 26 px, „Salvează prețul standard” de 56 px | `components/setari/SetariFerma.tsx` |
| Setări › Demo | 9 | „Creează-ți ferma” de 56 px, rânduri de 60 px | `app/(dashboard)/settings/demo/page.tsx` |
| Demo › Reîncarcă exemplele | 8 | plăcile tipului de fermă de 66 px, text 17 px | `app/(dashboard)/settings/demo/page.tsx` |
| Planul tău | 11 | `StatHero`, rânduri de 60 px | `app/(dashboard)/planuri/page.tsx` |
| Notificări (lista goală) | 4 | „Ce notificări primești” de 48 px, textul gol la 16 px | `app/(dashboard)/notificari/NotificariPageClient.tsx` |
| Notificări › Ce primești | 106 | `ToggleRow` ×22, `FilterPills`, pragurile capcanelor (± de 48 px, câmp de 19 px) | `app/(dashboard)/notificari/setari/CePrimestiPageClient.tsx`, `components/capcane/PraguriCapcaneSetari.tsx` |
| Bara laterală › Contul (meniul) | 5 | elementele `min-h-touch` (48 px) | `components/app/UserProfileMenu.tsx` |
| Căutarea (Ctrl K) | 3 | câmpul de 56 px, text 17 px | `components/app/CautareGlobala.tsx` |
| Bara laterală › Clopoțelul | ? | panoul nu s-a deschis în rulare: serverul de test era construit înainte de `data-fereastra`. Din cod: butonul de 48 px, rândurile notificărilor pe kitul de telefon | `components/notifications/NotificationBell.tsx`, `NotificationPanel.tsx` |
| Livrări (1280) | 0 | pagina e curată | — |
| Livrări › ⋯ › Redeschide comanda (1280) | 8 | textul la 17 px, „Redeschide” / „Înapoi” de 56 px | `components/comenzi/useComandaFisa.tsx` (pasul `redeschide`) |

Curate (0 încălcări): Comenzi și Clienți (paginile), Tratamente → Tabel / Capcane → Tabel / Analize → Tabel / Magazia →
Tabel, Recoltări → Tabel, Bani și rapoarte, Investiții (pagina), Culegători (pagina), meniurile „⋯”, selectorul de
sezon și sortarea.

### §1c Ce nu prinde testul (din citirea codului)

Testul apasă doar butoanele care deschid ceva fără să scrie, și doar primul pas al unui formular (următorii cer date).
Mai sunt pe kitul de telefon, randate pe desktop:

1. **Pașii 2…n ai formularelor și ecranele de reușită.** Toate cele 24 de formulare `StepForm`:
   - Analize: `AnalizaNouaStepForm`, `RezultatStepForm`;
   - Capcane: `MonteazaStepForm`, `VerificaStepForm`;
   - Bani și clienți: `CheltuialaStepForm`, `ClientStepForm`, `ComandaStepForm` + `ComandaDetaliiStep`,
     `VanzareRapidaForm`;
   - Oameni: `CulegatorStepForm`, `InvitaStepForm`;
   - Lucrări și magazie: `LucrareStepForm`, `AmCumparatStepForm`, `AmNumaratStepForm`;
   - Parcele: `CulturaStepForm`, `MicroclimatStepForm`, `ParcelaStepForm`, `StadiuStepForm`;
   - Plan: `LinieStepForm`, `PlanNouStepForm`;
   - Produse, recoltări, stocuri: `ProdusForm`, `RecoltareStepForm` (+ `RecoltareKgStep`, `RecoltareKgChoices`),
     `AjustareStocForm`, `PierdereStocForm`;
   - Tratamente: `TratamentStepForm` (+ `PasCand`).

   Pe pașii următori: `KgField` (cifra mare), `CalendarPanel`, `Tile`, `SummaryRow` la recapitulare. Pe 19 dintre ele,
   la final, `SuccessScreen` (pictogramă mare, titlu 22 px, butoane de 56 px). `NumericKeypad` e deja ascuns pe
   desktop (`dock` are `lg:hidden`), dar câmpul rămâne cifra mare, cu rândul „tastează” al telefonului.
2. **Ferestrele care se deschid doar dintr-o stare anume:**
   - „Încasează” (Comenzi / Vânzări / Material săditor): demo-ul nu are comenzi neîncasate în fișa aleasă. Panoul
     `PanouIncasare` e deja de desktop;
   - Material săditor: „Marchează livrată” (foaie de jos, `VanzariButasiPageClient.tsx`);
   - Livrări: fereastra opririi (`components/livrari/StopSheet.tsx`), `PuneInLivrareSheet.tsx`;
   - Recoltări: cântăririle unui culegător (`components/recoltari/CulegatorCantaririSheet.tsx`, din tabelul fișei);
   - Echipa: fișa membrului (`components/echipa/MembruSheet.tsx`, doar cu un membru);
   - Clienți: foile din meniu (`components/clienti/ClientiMenuSheets.tsx`);
   - Acasă: „A început …?” (`components/plan/IntrebareStadiuCard.tsx`), `MementoAcasa` (cu foaia lui),
     `PrimiiPasi` (doar cont real), cardurile de extrasezon, „Pune locul fermei” (vremea);
   - instalarea aplicației (`components/pwa/FoaieInstalare.tsx`).
3. **Stări goale, încărcare, erori:**
   - `EmptyState` de telefon e importat în toate fișierele de desktop cu listă (`AcasaDesktop`, `CheltuieliDesktop`,
     `ComenziDesktop`, `ParceleDesktop`, `VanzariDesktop`, `ButasiDesktop`) și în paginile mixte;
   - cele 31 de `loading.tsx` desenează scheletele de telefon (carduri înalte);
   - `error.tsx` (7 fișiere) au butoanele de telefon.
4. **Bara laterală:** clopoțelul e `size-touch` (48 px). Bara nu e în zona testului: e desktop din 35, cu rânduri de
   32 px, doar clopoțelul a rămas mare.
5. **Asociația** (9 pagini, `components/association/*`, `components/ui/desktop/*`) și **Admin** (4 pagini): demo-ul nu
   le vede, deci testul nu ajunge acolo. Din cod: carcasa e compactă din 37 (antetul prin `PageHeader`). Controalele
   sunt shadcn vechi (`h-9` / `h-10`, 36–40 px, text 14 px), cu carduri `p-6`.
6. **Operatorul:** aceleași componente. Bara laterală are „Mai mult” (`/mai-mult`, `MaiMultPageClient.tsx`, pe
   `ListRow` / `BottomSheet`), pagină pe care proprietarul nu o vede pe desktop.

---

## §2 Reparațiile, pe grupuri

Principiul: **o singură reparație pe componentă, nu pe fiecare loc de folosire.** 85 % din încălcări vin din 15
componente ale kitului. Fiecare primește o variantă de desktop în `src/components/kit/desktop/`, aleasă la randare
în componenta din kit (`useEsteDesktop()`, ca la `AntetPagina` din 37). Propsurile rămân aceleași, deci formularele,
validările și datele nu se ating. Pe telefon componenta randează exact ce randează azi.

Atributul `data-kit="telefon"` rămâne doar pe ramura de telefon. Ramura de desktop are `data-kit="desktop"`, iar
testul o verifică după mărimi.

### A. Kitul: variantele de desktop (un commit, apoi rularea testului)

| Componenta de telefon | Pe desktop devine | Fișier nou / schimbat |
|---|---|---|
| `Button` `size="touch"` / `"touch-lg"` / `"icon-touch"` | `d` (32 px) / `d` cu înălțimea de 36 px (acțiunea principală) / `d-icon` | `ui/button.tsx`: mărimi noi `d-lg` (36 px). Varianta se alege în `Button` după `useEsteDesktop()`, nu cu clase `lg:` (ar strica 768–1023 px) |
| `BigInput` / `BigTextarea` | `EtichetaCamp` + `CampDesktop` / `ZonaTextDesktop` (32 px, 13.5 px, eticheta 12.5) | `kit/desktop/Controale.tsx` (există); ramura în `BigInput.tsx` |
| `Tile` / `TileGroup` | `AlegereDesktop`: butoane-segment de 32 px pe un rând, care se rup pe rânduri. Placa cu descriere devine buton de 2 linii, cel mult 48 px. Cu peste 8 opțiuni (stadiile, parcelele, culegătorii), grilă de 3–4 coloane de 32 px | nou `kit/desktop/Alegere.tsx`; ramura în `Tile.tsx` (`TileGroup` dă contextul) |
| `Segments` | `FileDesktop` (28 px) | există; ramura în `Segments.tsx` |
| `FilterPills` | `ChipuriFiltru` (28 px) | există; ramura în `FilterPills.tsx` |
| `ListRow` | `RandAlegere`: rând de 40–52 px, 13.5 / 12.5 px, avatar de 24 px, săgeata mică | nou în `kit/desktop/Elemente.tsx` |
| `ToggleRow` / `CheckRow` | rând de 40 px, comutator / bifă de 16–20 px, text 13.5 px, descrierea la 12.5 px | nou `kit/desktop/Comutatoare.tsx` |
| `SummaryRow` / `SummaryList` | rânduri de 32–36 px în casetă, eticheta 12.5 px stânga, valoarea 13.5 px dreapta, „Schimbă” ca link mic | nou `RandRezumat` în `Elemente.tsx` |
| `CalendarPanel` | calendar compact: zile de 32 px, antet 13.5 px, scurtăturile ca butoane `d` | nou `kit/desktop/CalendarDesktop.tsx` |
| `KgField` (+ `useKeypadFields`) | `CampDesktop` numeric cu unitatea în sufix, scris de la tastatura fizică prin aceeași stare (`fields.setValue`). Zecimalele și cifrele maxime trec prin regulile din `lib/keypad` | ramura în `KgField.tsx`; câmpul nou în `Controale.tsx` |
| `NumericKeypad` | nu se randează (azi e ascunsă prin `lg:hidden` pe `dock`; o mut pe `useEsteDesktop`, ca nodul să nu existe) | `StepForm.tsx` |
| `NumberStepper` | câmp numeric de 32 px cu ± de 28 px | ramura în `NumberStepper.tsx` |
| `StatTile` / `StatHero` | `PlacaCifra` / bandă joasă (cifra 18 px, padding 12 px) | există; ramura în `StatTile.tsx` |
| `EmptyState` | `GolDesktop`: pictograma de 20 px, titlu 13.5 px semibold, text 12.5 px, `py-8`, butonul `d` | nou în `Elemente.tsx`; ramura în `EmptyState.tsx` |
| `SuccessScreen` | bifă de 32 px, titlu 15 px, text 13.5 px, butoanele `d` pe un rând | ramura în `SuccessScreen.tsx` |
| `ActionCard` | casetă `CasetaFisa` cu acțiunile `d` | ramura în `ActionCard.tsx` |
| `Notice` | text 12.5–13.5 px, pictograma 16 px, padding 10–12 px | ramura (doar clase) în `Notice.tsx` |
| `kitText` folosit direct în module | nu se schimbă global. Fișierele care-l folosesc pe desktop trec pe `dText` la grupurile B–F | — |

**Risc:** `useEsteDesktop()` e `false` la prima desenare pe server, deci pe desktop poate apărea o clipă varianta de
telefon. Așa e din 35 la tot desktopul (memoria „desktop doar randat pe desktop”). Testele de telefon nu văd nimic nou.

**Teste:** unitare pentru fiecare ramură (randare la 1440 cu `matchMedia` simulat: rolurile ARIA aceleași, valorile la
fel, `KgField` primește tastele și respectă zecimalele); `kit/__tests__` de azi trec neschimbate (telefonul).

### B. Panoul de formular (`StepForm`) și foile (`BottomSheet`)

- `StepFormFrame` pe desktop:
  - capul de 44 px: titlul formularului la 15 px, „Pasul x din y” la 12.5 px, „Înapoi” / „Închide” `d-icon`;
  - bara de progres de 3 px;
  - secțiunile (`arataPeOPagina`) cu titlul la 12 px, majuscule mici;
  - padding 16 px;
  - subsolul: butoanele `d-lg` pe un rând, aliniate la dreapta (principalul 36 px, al doilea `neutral`);
  - reușita: `SuccessScreen` compact (grupul A).
- Lățimea rămâne 480 px (întrebarea 2).
- `BottomSheet` pe desktop:
  - dialog de 440 px (720 px pentru raportul analizei și export);
  - capul de 44 px, titlul la 15 px, „Închide” `d-icon`;
  - conținutul pe componentele de desktop;
  - subsolul cu butoanele `d-lg` la dreapta.
- **Pașii din fișa comenzii** (`useComandaFisa`: „Mută”, „Am livrat-o deja”, ștergere / redeschidere): butoanele de
  confirmare `touch-lg` trec pe `d-lg` (prin `Button`, grupul A). Calendarul trece pe `CalendarDesktop`.
- `ComandaButasiWizard` (Material săditor › Vânzare nouă) nu e pe kit:
  - îl mut în `StepForm` pe desktop, cu aceiași pași și aceeași stare;
  - plăcile sursei („WhatsApp”, „Telefon”, …) devin `AlegereDesktop`.
- **Risc:** `ComandaButasiWizard` are logica lui de pași; nu o rescriu, schimb doar ramele (cap / subsol / alegeri).

### C. Setări, cont, „Planul tău”, Notificări

- `SetariUi` (folosit de 27 de fișiere) pe desktop:
  - `NavRow` / `ActionRow` / `InfoRow` de 44 px, numele la 13.5 px, descrierea la 12.5 px;
  - `RowGroup` cu titlul la 12 px, `PanelCard` cu padding 12 px;
  - `ScreenBody` pe două coloane de la 1280 px, unde pagina are formular + ajutor (Ferma, Prețul standard, Ce arată
    Acasă).
- Formularele: `BigInput` → `CampDesktop` (grupul A), „Salvează” `d-lg` la dreapta, sub formular.
- Ferma: „Sunt la fermă …” devine buton `d`; harta rămâne.
- Contul tău: „Descarcă datele” și exporturile pe tabele devin un rând de butoane `d` (sau `MeniuActiuni`).
- Prețul standard: prețul mare de 26 px devine `PlacaCifra`.
- Demo: alegerea tipului de fermă devine `AlegereDesktop`.
- Notificări › Ce primești: `ToggleRow` compact (grupul A); pragurile capcanelor devin `NumberStepper` compact.
- Notificări (lista): „Ce notificări primești” devine `d-icon`; starea goală devine `GolDesktop`.
- Meniul contului (`UserProfileMenu`): elementele de 32 px, ca `MeniuActiuni`. Căutarea (Ctrl K): câmpul de 36 px,
  text 13.5 px.

### D. Fișele și sub-paginile

- Aplicarea de tratament (`TratamentePageClient`, fișa de desktop): `SummaryList` → `GrilaDetalii` (data, metoda,
  parcelele, produsele cu doza, pauza) + produsele în `TabelMic`.
- Fișa grupului de capcane (`GrupCapcaneClient`, în panou și ca pagină): rezumatul → `GrilaDetalii`. Verificările și
  tratamentele parcelei → `TabelMic`. Graficul rămâne.
- Fișa produsului din magazie (`ProdusMagazieClient`):
  - `StatHero` → `PlacaCifra` (stocul) + rândul pragului cu „Schimbă” `d`;
  - mișcările → `TabelMic`.
- Fișa analizei (`AnalizaFisa`): istoricul → `IstoricMic` (există), textele la 13.5 px.
- Planul (`PlanTab`, `PlanIntregClient`):
  - „E timpul pentru …” → `CasetaFisa` cu titlul la 15 px;
  - intervențiile și stadiile → `RandAlegere` sau `TabelMic` (stadiul · intervenții · parcele);
  - „Vezi planul întreg” → `d`.
- Fișa parcelei: cardurile cu `ListRow` (culesul, analiza) → `RandAlegere` / `GrilaDetalii`. Stadiul, jurnalul și
  sezonul pe lăstari se verifică după grupul A și se trec pe `CasetaFisa` dacă mai pică.
- Calendarul tratamentelor (`CalendarTratamente`): celulele de 32 px.
- Raportul analizei (`RaportSheet`): comutatoarele → `ToggleRow` compact. Raportul (`RaportAnalizaView`) rămâne cel
  din pagina publică, doar în dialogul compact.

### E. Acasă

- „De făcut azi”: titlul `h2` → `dText` (15 px). Rândurile vin din `Acasa doarDeFacut` (componente comune cu
  telefonul) și trec pe desktop prin grupul A (`ListRow`, `ActionCard`).
- `MementoAcasa`, `IntrebareStadiuCard`, `PrimiiPasi`, extrasezonul, „Pune locul fermei”: fiecare primește o ramură
  de desktop: caseta compactă, butoanele `d`, textul 13.5 px. Testul nu le vede în demo. Le verific cu teste unitare
  la 1440 și cu capturi (ferma reală doar citită, fără nicio scriere, sau demo cu datele potrivite).

### F. Stări goale, încărcare, erori

- `EmptyState` → `GolDesktop` (grupul A).
- `loading.tsx` (31): o singură schelă de desktop, `ScheletDesktop`: antetul de 52 px, bara de 46 px, lista + fișa
  cu rânduri gri de 56 px. O aleg în fiecare `loading.tsx` cu `useEsteDesktop`, sau cu CSS `lg:` pe două noduri
  (întrebarea 4).
- `error.tsx` (7): mesajul compact, butoanele `d`.

### G. Asociația și Admin

- **Fac:** carcasa e deja compactă (37). Controalele shadcn vechi din `components/association/*` și din paginile
  Admin (`Input`, `Button`, `Select` la 36–40 px) trec pe mărimile de desktop cu `size="d"` / `CampDesktop`, iar
  cardurile `p-6` trec pe padding 12–16 px.
- **Rămâne:** structura paginilor Asociației (`ui/desktop/*`: `DesktopSplitPane`, `DesktopInspectorPanel`,
  `DesktopToolbar`) nu se reface pe `VedereListaDetaliu`. Aceeași decizie ca în 36 (14).
- **Verificare:** testul nu ajunge acolo (contul demo nu e de asociație). Verific cu un test unitar pe componente și
  cu capturi.

### H. §3 din raportul 37

- „Încasează” doar la proprietar, la Comenzi și Vânzări (întrebarea 6): butonul și pasul de încasare se ascund
  operatorului, pe desktop și pe telefon (e o regulă de drept, nu de aspect).
- Migrarea `supabase/migrations/20261202100000_revoke_vanzari_butasi_plati.sql`:

  ```sql
  revoke insert, update, delete on public.vanzari_butasi_plati from authenticated;
  ```

  **Nu o aplic.**

### I. Testul, la final

- Scot condiția `DENSITATE_DESKTOP`; testul intră în `test:e2e:smoke` ca paznic.
- Lista de excepții rămâne scurtă și motivată: tastele `NumericKeypad` (nu se mai randează), ținta mică din câmpul de
  căutare. Orice altă excepție nouă se discută în raport.
- Ordinea commit-urilor: A → test (cât a scăzut) → B → C → D → E → F → G → H → I. Fiecare push după unit, lint,
  typecheck, `check:kit`, `check:brand`, build. La final: `test:e2e:smoke` întreg + testele de desktop 35 / 36 / 37 +
  `text-in-chenar` la 360 / 1280 / 1440 / 1920.
- `check:kit`: componentele noi din `kit/desktop/` respectă regulile `d-*`. Fișierele de kit cu două ramuri
  (`BigInput.tsx`, `Tile.tsx` …) intră în `KIT_DESKTOP_MIXED_FILES`, cu motivul „ramura de desktop aleasă cu
  `useEsteDesktop`”.
- Fără pachete noi.

---

## Întrebări

1. **Variantele de desktop în componentele kitului, nu la fiecare loc de folosire.**
   - **Recomand** ramura în componenta din kit: un loc, toate cele ~100 de locuri reparate deodată, logica
     neatinsă.
   - Alternativa: înlocuiesc componenta în fiecare fișier. Ar însemna ~120 de fișiere atinse și logică de formular
     dublată pe desktop, adică exact ce interzice promptul.
2. **Panoul de formular rămâne de 480 px, lipit în dreapta.** Recomand **da**, doar compactat. Alternativa: dialog
   centrat de 560 px, ca `BottomSheet`. Panoul din dreapta lasă lista / fișa vizibile în stânga, ceea ce ajută la
   „Editează”.
3. **Plăcile de alegere (`Tile`) cu descriere** (ex. „Cal. I · pentru comenzi”): recomand **buton de 2 linii, cel mult
   48 px**, descrierea la 12.5 px. Alternativa: un `select` (mai dens, dar ascunde opțiunile; nepotrivit pentru 3–5
   opțiuni). Peste 12 opțiuni (produsele din magazie, culegătorii) recomand listă cu căutare (`CautareLista` +
   `RandAlegere`), cum e azi pe telefon, doar compactă.
4. **Schelele de încărcare:** recomand două noduri cu CSS (`lg:hidden` / `hidden lg:block`) doar în `loading.tsx`. Pe
   server nu se știe lățimea, iar cu `useEsteDesktop` desktopul ar vedea întâi schela de telefon. E singura excepție
   de la regula „doar randat pe desktop”, cu motiv scris în `kit-rules`.
5. **Butonul principal din panouri și foi: 36 px** (`d-lg`) față de 32 px în rest. Recomand **36**: e singura
   acțiune a ferestrei, iar testul acceptă până la 36. Alternativa: 32 peste tot.
6. **„Încasează” la Comenzi și Vânzări doar la proprietar.** Recomand **da**, ca regula „banii doar proprietarul”:
   ascuns în interfață pe desktop și pe telefon. RPC-urile (`mark_comanda_incasata`, `adauga_plata_vanzare`) rămân
   neschimbate în acest prompt. O migrare care să le restrângă și pe server poate veni separat, dacă vrei.
7. **„Mărimea: Mare” pe desktop:** variantele noi folosesc tokenii `--d-*`, care cresc deja la „Mare” (37). Recomand
   să nu adaug nimic.
8. **Testul pe 1280 × 800 și 1440 × 900 durează ~40 min pe lățime.** Recomand să rămână în `test:e2e:smoke` (care nu
   rulează în CI) așa cum cere promptul. Pentru lucru are `DENSITATE_PARTE='1/2'`, două rulări în paralel.
