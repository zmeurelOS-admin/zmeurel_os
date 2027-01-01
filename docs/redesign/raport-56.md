# Raportul promptului 56: paza la publicare, vremea, ecranele neprivite

Branch `redesign/56`, trimis pe GitHub. Fără merge, fără PR, fără migrări. Nu am publicat funcții Supabase și nu am
chemat cronuri.

## Pe scurt, pentru Andrei

**Ce e făcut**

- **Build-ul se oprește singur** dacă o pagină cere la rulare un modul care lipsește, ca pe 1 ianuarie. Rulează și pe
  Vercel, deci rămâne versiunea veche în loc de erori. L-am probat pe codul stricat (`c867aa5e`): pică și spune modulul.
- **După fiecare publicare**, GitHub deschide ecranele principale pe caietulfermei.ro într-un demo nou. Dacă pică ceva,
  primești email cu ecranul, eroarea și captura.
- **Vremea** nu mai vine de la punctul 0, 0. Vântul din formularul de tratament nu mai e afișat de 3,6 ori mai mare.
- **Ecranele cu ceasul mutat în ianuarie** le-am privit pe toate cele cerute și am reparat ce arăta rău.
- Cele patru mărunțișuri din demo și din WhatsApp sunt reparate.

**Ce ai de făcut**

1. Merge pe `main` (PR-ul îl fac când spui).
2. Apoi publici funcțiile `fetch-meteo` și `get-meteo` (mai jos). Până atunci, corecturile de pe server nu sunt active.
3. La prima publicare după merge, te uiți în GitHub → Actions → „Probă pe site”. Două lucruri nu le-am putut verifica
   înainte: dacă rularea citește publicările doar cu `contents: read` și dacă Vercel lasă să treacă serverele GitHub.

## §1 Paza la build

- `npm run check:next-dist` (în `check:critical`): niciun import din `next/dist` în `src/`.
- `npm run check:urme` (rulează singur după `build`, deci și pe Vercel): pentru fiecare pagină, modulele cerute la rulare
  sunt în urma ei. Durează câteva secunde.
- Un modul lipsă oprește build-ul peste tot. O eroare a scriptului însuși pică în GitHub, iar pe Vercel doar avertizează.
- Mesajul spune modulul, primele 5 pagini și câte mai sunt, și ce e de făcut.
- În GitHub e jobul nou `build-urme` din `check.yml`, cu valori inventate, fără chei.
- **Dovada**: pe `c867aa5e` build-ul iese cu 0, iar paza cu 1, numind `app-router-context` în 69 de pagini. Pe codul de
  acum: 167 de urme, niciun modul lipsă.
- Nu prinde: `require` cu nume calculat, fișiere citite cu `fs`, variabile lipsă pe Vercel. Pe acestea le acoperă §2.

## §2 Proba pe site

- `.github/workflows/proba-site.yml`: la push pe `main` (nu la schimbări doar în `docs/`), așteaptă publicarea, apoi
  rulează `npm run test:site`. Se poate porni și de mână, cu altă adresă.
- Pagini publice, demo nou, 13 ecrane la 360 px și 5 la 1440 px. Pică la 5xx, la ecranul de eroare al aplicației (și când
  vine cu 200) și la erori în consolă. O singură reîncercare, doar pentru rețea.
- Scrie doar demo-ul, iese din cont la final și nu se numără ca vizitator. Fără secrete.
- Dacă apare între timp o publicare mai nouă care conține commitul, proba rulează pe ea. Dacă Vercel a sărit sau a anulat
  publicarea commitului fiindcă a venit alta, rularea **nu pică** și scrie asta.
- Capturile se urcă doar la eșec și se păstrează 7 zile.
- Probată de mână local și pe caietulfermei.ro (a rămas un demo în producție, pe care îl șterge curățarea de noapte).
- Riscuri: limita de demo-uri noi pe adresă și o eventuală blocare a serverelor GitHub de către Vercel (setările
  firewall-ului nu le-am putut citi). Dacă se întâmplă, proba se rulează local cu
  `PROBA_URL=https://caietulfermei.ro`, fără să ocolim protecțiile.

## §3 Vremea

- Lat / lon goale sau 0, 0 sunt tratate ca lipsă, în aplicație, în cron și în funcții.
- În formularul de tratament, fără locul fermei apare „Pune locul fermei ca să vezi vremea ta”.
- Vântul: afișarea e corectă; pragul de stropit a rămas același.
- Sfatul de stropit nu mai spune „se poate” când lipsește ploaia, vântul sau temperatura.
- Fără utilizator autentificat, răspunsul funcțiilor nu mai conține `lat`, `lon` și `tenantId`. Cronul de dimineață nu le
  folosește. Accesul fără cont rămâne deschis, pentru un prompt separat.
- Rândurile vechi din `meteo_cache` nu se șterg, doar nu se mai citesc. La 0, 0 erau numai ferme demo și de test.

### Ce publici, după merge

| Funcția | Fișiere | `verify_jwt` |
|---|---|---|
| `fetch-meteo` | `supabase/functions/fetch-meteo/index.ts`, `_shared/meteo-handler.ts`, `_shared/meteo-forecast.ts`, `_shared/meteo-loc.ts` (nou) | `true`, ca în producție |
| `get-meteo` | `supabase/functions/get-meteo/index.ts`, `_shared/meteo-handler.ts`, `_shared/meteo-forecast.ts`, `_shared/meteo-loc.ts` (nou) | `false`, ca în producție |

Ordinea: aplicația (merge), apoi `fetch-meteo`, apoi `get-meteo`. Merge și invers. La `get-meteo`, din linia de comandă,
trebuie `--no-verify-jwt`.

## §4 Ecranele

Capturile (numai din demo-uri, după reparații) sunt în `docs/redesign/capturi-56/`, la 360 și 1440 px, zi și noapte.
Unealta: `docs/redesign/ianuarie/ecrane-56.cjs`.

| Ce era | Ce am schimbat |
|---|---|
| Graficul capcanelor neverificate de luni era gol | se oprește la ultima verificare |
| O capcană restantă din octombrie scria „de verificat azi” | „din <ziua>”, iar la cele de peste 30 de zile spune doar „Mai sunt montate?” |
| Datele din 2026 apăreau fără an în ianuarie 2027 | anul se scrie la datele din alt an |
| „Fă un tratament pe …” era tăiat la 360 px | trece pe două rânduri |
| „Alege stadiul (parcela n-avea stadiu notat)” ieșea din ecran la 360 px | trece pe două rânduri |
| Etichetele de sub grafic erau tăiate („2 …”) | trec pe două rânduri |
| Caseta „Vremea pe 3 zile” rămânea goală pe desktop | „Prognoza nu e disponibilă acum.” |
| O singură placă de butași în extrasezon ar fi ocupat jumătate de rând | ocupă tot rândul (din cod; cazul nu e în capturi) |

Întrebarea de sezon peste Anul Nou, planul „din ce ai aplicat în 2026” și plăcile din extrasezon (cu și fără stoc, cu și
fără butași) arătau bine.

Cu ceasul mutat, caseta vremii rămâne fără zile pentru că prognoza reală e în urma datei simulate.

## §5 Mărunțișuri

- WhatsApp: ambele mesaje cu data comenzii folosesc data comenzii, nu ziua în care s-a scris rândul. La 78 din 383 de
  comenzi reale cele două diferă. La fel „Notată” din istoricul comenzii.
- kg/plantă: aceeași funcție în rapoarte, fișă, profit pe parcelă și export, cu două zecimale.
- Demo: „Combustibil” în loc de „Combustibil / energie”, iar recoltarea de azi e pe Delniwa Sud.

## Verificări, pe codul final

| Verificare | Rezultat |
|---|---|
| `npm run check:critical` | trecut: 321 de fișiere, 2819 teste |
| `npm run check:kit` | trecut: 525 de fișiere, fără abateri |
| `npm run build` (cu paza urmelor) | trecut: 167 de urme, niciun modul lipsă |
| `npm run test:e2e:smoke`, a doua rulare | 147 trecute, 0 picate, 35 sărite (49 min) |
| `npm run test:site` | trecut local și pe caietulfermei.ro |

**Prima rulare de smoke**: 137 trecute, 1 picat, 35 sărite, 9 nerulate. A picat `desktop-36`, „fișa parcelei: profitul
estimat calculat”, din cauza schimbării mele din §5: recoltarea de azi din demo e acum pe Delniwa Sud, iar în ianuarie
prima parcelă din listă (Delniwa Nord) scrie „încă nimic în 2027”. Testul alege acum Delniwa Sud; verificările lui sunt
aceleași. N-am mutat stadiul „După recoltare”, fiindcă pe el se sprijină planul din demo.

Cele 35 sărite cer variabile sau migrări, ca de obicei: capturi la cerere, probe RLS, probe pe server
(`incasare-server`, `registru-43`, `financiar-40` / `41`), teste care fac cont nou (`prima-zi-53`, `lansare-50`) și unul
din `ai-45`. Niciun test nu a fost șters sau sărit de mine.

## De știut

- Unealta de capturi a scris date de probă (o recoltare, o comandă de butași, o ajustare de stoc, capcane scoase) doar în
  demo-urile create de ea.
- `public/sw.js` și `test-results/.last-run.json` apar modificate după build și teste; nu le-am comis.
