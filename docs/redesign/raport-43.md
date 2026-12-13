# Raport, promptul 43: Registrul-jurnal de încasări și plăți (cod 14-1-1/b)

13 decembrie 2026. Branch `redesign/43`, din `origin/main`, urcat pe secțiuni, fără merge.
Migrarea **nu e aplicată**. La ferma 99485d6b s-a citit doar cu SELECT; nimic scris acolo.

## Pe scurt

| Punct | Stare |
|---|---|
| Ecranul `/rapoarte/registru`, telefon și desktop | gata; merge și acum, fără migrare |
| PDF pe modelul oficial și Excel (`.xlsx`) | gata, verificate pe un demo nou |
| Migrarea: jurnalul încasărilor, metoda, documentul, antetul | scrisă și probată pe un Postgres local; **o aplici tu** |
| Metoda de plată și documentul în formulare | gata; apar abia după migrare |
| Scenariile care cer migrarea, în baza reală | scrise, **nerulate**: 5 teste sărite până la migrare |

## De făcut de tine

1. Rulezi `supabase/migrations/20261214100000_registru_incasari_plati.sql` în editorul SQL. Merge înainte sau după ce
   aplicația ajunge în producție. Anularea: `docs/redesign/registru/anulare-43.sql`.
2. Verifici scenariile sărite (fac singure un demo nou și scriu doar în el):

```powershell
npm run build
```

```powershell
$env:REGISTRU_MIGRAT = '1'; npx playwright test --config=playwright.smoke.config.ts registru-43
```

3. Te uiți la cele 29 de vânzări trecute ca încasate pe 24 noiembrie (vezi mai jos).

## Ferma 99485d6b, anul 2026, până la 13.12.2026

Sumele fermei au fost trecute prin aceeași funcție ca ecranul, PDF-ul și Excelul, apoi comparate cu sumele din tabele.

| În registru | Rânduri | Lei | În tabele |
|---|---|---|---|
| Vânzări încasate | 303 | 74.177,50 | 303 vânzări încasate, 74.177,50 |
| Material săditor | 7 | 5.409,00 | 7 avansuri notate, 5.409,00 |
| **Încasări** | **310** | **79.586,50** | **79.586,50** |
| Cheltuieli, fără estimări | 45 | 28.294,13 | 28.294,13 |
| Manoperă cules | 58 | 12.367,15 | 12.367,15 |
| Investiții | 10 | 3.091,70 | 3.091,70 |
| **Plăți** | **113** | **43.752,98** | **43.752,98** |

Diferența e zero pe fiecare rând. Nu intră: 17 estimări (3.150 lei) și vânzarea neîncasată (75 lei). Nu există rânduri cu
dată viitoare. Cum nicio metodă nu e notată, totul stă la numerar.

| Luna | Încasări | Plăți |
|---|---|---|
| Ianuarie | 0,00 | 700,00 |
| Februarie | 3.984,00 | 700,00 |
| Martie | 950,00 | 4.607,00 |
| Aprilie | 0,00 | 2.955,00 |
| Mai | 0,00 | 1.178,99 |
| Iunie | 4.727,50 | 3.186,70 |
| Iulie | 23.060,90 | 13.800,62 |
| August | 8.720,60 | 4.495,10 |
| Septembrie | 17.051,40 | 7.560,47 |
| Octombrie | 5.762,10 | 3.169,10 |
| Noiembrie | 15.330,00 | 700,00 |
| Decembrie | 0,00 | 700,00 |

**De verificat înainte să-l dai contabilului:**
- **29 de vânzări din iulie–octombrie (12.795 lei) au ziua încasării 24.11.2026.** Par marcate încasate deodată, în ziua
  aceea. Registrul le pune în noiembrie, cum scrie în caiet. Dacă banii au venit mai devreme, zilele nu sunt cele reale.
- 14 vânzări din iunie (2.527,50 lei) n-au zi de încasare; intră în ziua vânzării.
- CUI-ul lipsește din Actele fermei, deci PDF-ul lasă locul lui punctat.

## Confirmările cerute

| Condiția | Cum e verificată |
|---|---|
| Manopera apare o singură dată | test în `registru/__tests__`; la ferma ta, 58 de rânduri și suma exactă |
| Aplicația nu inserează direct în `vanzari_butasi_plati` | căutat în tot `src/`: doar două citiri; scrierea trece prin `adauga_plata_butasi` (`security definer`) |
| „Încasează” la butași merge după migrare | probat în SQL, pe Postgres local; testul din browser e scris, rulează cu `REGISTRU_MIGRAT=1` |
| Livrarea fără antet sau cu antet greșit merge, metoda rămâne goală | probat în SQL, pe Postgres local; test și pentru baza reală, după migrare |
| Operatorul nu citește `vanzari_incasari` | la fel: probat local, test pentru baza reală după migrare |
| `check:critical` verde | da: 232 de fișiere, 1818 teste, inclusiv `check:server-supabase-boundaries` |

Proba locală a migrării (`docs/redesign/registru/proba-43.mjs`): 33 de verificări trecute, cu migrarea aplicată de două ori,
anulată și aplicată din nou.

## Ce s-a verificat în browser

`registru-43.spec.ts`, pe un demo nou:
1. 300 lei încasați în două părți: 100 pe 15 noiembrie, 200 pe 13 decembrie; fiecare sumă apare în luna ei.
2. O cheltuială nouă apare în registru și se deschide din el. Documentul pe cheltuială cere migrarea.
3. PDF-ul: fereastra de tipărire, tipărită și numărată: 3 pagini, câte scrie în „Pagina 1 din 3”. Excelul: descărcat și
   citit, cu sumele ca numere.
4. Ecranele de după migrare, **cu răspunsuri simulate în browser**, la 360, 1280 și 1440 px: metoda și documentul pleacă în
   cerere, textul stă în chenar, densitatea e respectată. Asta nu dovedește că baza le și salvează; o fac testele de la
   pasul 2 din „De făcut”.

Testele au găsit și am reparat, la 360 px: titlul lung ieșea din rând (pe telefon e „Încasări și plăți”) și „Alt document”
se rupea la mijlocul cuvântului (pe plăcuță scrie „Altul”).

## Verificări

| Comanda | Rezultat |
|---|---|
| `check:critical` (marcă, granițe, `lint`, `typecheck`, testele unitare) | verde |
| `check:kit`, `build` | verde |
| `test:e2e:smoke`, complet | 86 trecute, **1 picat**, 9 nerulate din cauza lui, 29 sărite |
| `financiar-41`, fișierul picat, rulat din nou | 10 trecute, 2 sărite |

- **Testul picat** a fost `financiar-41`, pasul 1a: datele au ieșit corect, dar consola a prins o cerere de sesiune căzută
  („Failed to fetch”). La a doua rulare a trecut tot fișierul, deci cele 9 nerulate sunt acoperite. Suita întreagă nu a
  mai fost rulată o dată de la capăt.
- Cele 29 sărite cer o migrare neaplicată sau se pornesc doar la cerere (capturi, probele de drepturi).
- `check:critical` a picat o dată cât rula și smoke-ul: un test al comenzii de material săditor a depășit 5 secunde. Rulat
  singur și apoi în suita întreagă, fără altceva în paralel, trece.
- Rutele registrului sunt în testul de densitate (1280 și 1440) și în cel de text în chenar (360, 360 mărit, 1440).

## Abateri de la plan

- **Jurnalele nu se pot modifica direct**, nici de proprietar: metoda și documentul se scriu doar prin `noteaza_incasare`.
  Planul dădea drept de modificare pe coloane; așa e mai strict. Am retras execuția și de la funcțiile ajutătoare.
- **Registrul se citește în browser**, cu sesiunea ta, ca restul rapoartelor.
- În formulare, metoda și documentul stau într-un singur rând restrâns, „+ Plata și documentul”.
- La „Livrată și încasată” din dialogul de livrare a materialului săditor nu se întreabă metoda; rămâne goală.
- Salvarea Actelor fermei păstrează acum CUI-ul și la atestat; înainte îl golea, iar antetul are nevoie de el.
- Caseta veche de registru din Rapoarte a devenit totalurile lunii + „Deschide registrul”.

## Limite

- **Fără migrare, o vânzare plătită pe bucăți ține o singură zi.** Dacă restul e notat tot cu „A dat o parte” sau din panoul
  de pe desktop, toată suma apare la ultima zi. După migrare, fiecare parte rămâne la ziua ei; ce s-a pierdut înainte nu se
  poate reface.
- „Marchează neîncasat” pe o vânzare plătită pe bucăți nu șterge suma parțială (așa era și înainte), deci partea rămâne în
  registru.
- Subvențiile, aporturile și creditele nu sunt în caiet; o spune și textul de sub registru.
- `Nr. crt.` se schimbă dacă adaugi ceva cu o dată veche.
- Cumulul de la 1 ianuarie e adăugat de noi; ordinul cere doar totalul lunii.

Modelul: [OMFP 170/2015](https://legislatie.just.ro/Public/DetaliiDocument/165938).

## Capturi

Datele sunt ale unui demo. Cele cu „după migrare” au răspunsurile simulate.

| Telefon, luna | Telefon, rândul (după migrare) |
|---|---|
| ![Luna](screenshots/43/telefon-360-luna.png) | ![Rândul](screenshots/43/360-migrat-foaia-randului.png) |

![Desktop, luna](screenshots/43/1440-migrat-luna.png)

![Desktop, anul](screenshots/43/desktop-1440-an.png)

![Desktop, Încasează (după migrare)](screenshots/43/1440-migrat-incaseaza.png)

PDF-ul: [registru-incasari-plati-2026.pdf](screenshots/43/registru-incasari-plati-2026.pdf)
