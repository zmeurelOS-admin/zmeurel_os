# Planul promptului 56: paza la publicare, vremea și ecranele neprivite

Branch `redesign/56`, din `origin/main` (`f019042a`). Până acum am scris doar acest plan. Din producție am citit doar
totaluri (numere de rânduri), nimic scris.

## Pe scurt

- **Verificarea build-ului se poate face sigur.** Am probat ideea pe build-ul stricat și pe cel de acum: prinde 69 de
  fișiere pe `c867aa5e` și niciunul pe `main`, în circa 5 secunde.
- **Cel mai bun loc pentru ea e chiar build-ul de pe Vercel.** GitHub rulează în paralel cu publicarea, deci doar te
  anunță. În build, oprește publicarea și rămâne versiunea veche (Q1).
- **Emailul de la GitHub probabil n-ar ajunge la tine** dacă proba pornește de la anunțul Vercel: GitHub scrie celui care a
  pornit rularea, adică robotului Vercel. Propun pornirea la push pe `main`, cu așteptarea publicării (Q2).
- **Vremea de la 0, 0** nu atinge azi nicio fermă reală. Am găsit lângă ea încă trei greșeli, dintre care una la ferme reale:
  vântul din formularul de tratament e afișat de 3,6 ori mai mare.
- **„Combustibil” la „Curent” e doar în demo.** Data din WhatsApp e greșită și la comenzi reale.
- Nu sunt migrări. Se publică două funcții Supabase, de tine.

## §1 Codul care merge local și cade pe Vercel

**Cauza**, confirmată în jurnalele Vercel (25 de erori, 17:36–18:27 UTC): `next/dist/server/require-hook.js` trimite orice
`require` terminat în `.shared-runtime` spre `route-modules/pages/vendored/contexts/…`. Urma paginii (`page.js.nft.json`) are
modulul cerut, dar nu și pe cel spre care e trimis.

**Ce fac**

1. `scripts/check-next-dist.mjs`, în `check:critical`: niciun import, `require` sau `import()` din `next/dist` în `src/`, fără
   teste. Mesajul spune ce s-a întâmplat pe 1 ianuarie. Singurul import de azi e într-un test (`sw-retras.test.ts`).
2. `scripts/check-urme-build.mjs` (`npm run check:urme`): pentru fiecare `*.nft.json` din `.next/server`, ia fișierele din
   urmă, găsește `require`-urile rămase, aplică redirecționarea Next, rezolvă modulul și cere să fie în urma **aceleiași pagini**.

**Dovada**, cu un prototip care nu e în repo:

| Build | Urme verificate | Lipsă | Alarme false |
|---|---|---|---|
| `c867aa5e` | 167 | `app-router-context`, în 69 de fișiere, cu `/start` și Login | 0 |
| `main` | 167 | 0 | 0 |

- Modulul lipsă **este** în `next-minimal-server.js.nft.json`, dar pe Vercel tot a lipsit. De aceea scriptul nu ține cont de
  urmele serverului; altfel ar fi trecut codul stricat.
- Modulele care nu există nici local sunt doar listate, nu pică: `@emotion/is-prop-valid` (opțional) și `sharp` pentru alte
  sisteme. Dacă unul ar fi necesar, ar cădea și local.
- **Ce nu prinde**: `require` cu nume calculat, fișiere citite cu `fs`, redirecționări noi într-o versiune viitoare de Next,
  variabile lipsă pe Vercel. Pe acestea le acoperă §2. Un test verifică dacă redirecționarea din Next s-a schimbat.

**Unde rulează**: local, după `npm run build`; în GitHub, ca job separat în `check.yml`, cu valori inventate pentru cele trei
variabile cerute de `check-env.js`, fără chei. De verificat la implementare că build-ul trece cu ele. În plus, pe Vercel (Q1).

**Fișiere**: cele două scripturi, testele lor, `package.json`, `.github/workflows/check.yml`.

## §2 Proba pe site-ul real

**Ce am găsit**

- Vercel anunță GitHub la fiecare publicare (`Production`, `success`), dar evenimentul nu se poate filtra după fișiere, iar
  rularea e pornită de `vercel[bot]`. Documentația GitHub spune că emailul merge la cine a pornit rularea; despre roboți nu
  spune nimic, deci nu mă bazez pe el.
- Rulările pornite la push pe `main` sunt ale contului `zmeurelOS-admin`, ca și `Check`.
- Starea publicărilor se citește fără chei, repo-ul fiind public.
- Site-ul răspunde 200 la o cerere simplă, fără provocare. Setările firewall-ului nu le-am putut citi (acces refuzat), deci nu
  știu sigur cum tratează un browser din GitHub. Se vede la prima rulare.

**Soluția** (`.github/workflows/proba-site.yml`)

- Pornește la push pe `main` cu `paths-ignore: docs/**` și de mână, cu o adresă. Așteaptă ca publicarea commitului să
  reușească, cel mult 20 de minute. Dacă publicarea eșuează sau nu apare, rularea pică și spune asta.
- O rulare odată. Dacă vin mai multe publicări la rând, rămâne cea mai nouă, care conține și restul.
- `permissions: contents: read`, fără secrete, `ubuntu-24.04` (ca la `e2e-checkout.yml`).

**Testul** (`e2e/site/site.spec.ts`, `playwright.site.config.ts`, `npm run test:site`)

- Cele 5 pagini publice, un demo nou, ecranele cerute la 360 px și Acasă, Comenzi, Parcele, Tratamente, Rapoarte la 1440 px.
- Pentru fiecare: niciun răspuns 5xx (site sau Supabase), fără pagina de eroare, fără erori de consolă, conținutul vizibil.
  Ecranele se verifică toate, apoi se scrie lista: „Acasă: 500 la /dashboard”, cu captură.
- O singură reîncercare, doar la eroare de rețea. Un 5xx nu se reîncearcă: ar ascunde chiar ce căutăm.
- Fără `trace`: ar conține sesiunea, iar fișierele unei rulări dintr-un repo public se pot descărca. Rămân capturile din demo.
- Un demo pe rulare; limita e 40 pe oră de la aceeași adresă. La final iese din cont, și când pică.
- **Nu se numără**: `caiet_nu_numara` se pune înainte de prima pagină. Din cod: `noteazaEveniment` se oprește, iar
  `noteazaSursaCont` iese la emailurile demo, deci nimic în `evenimente_vizitatori` și `surse_inscriere`. Testul pică dacă
  pleacă vreo cerere spre `/api/masurare`.
- Deschiderea ecranelor scrie, ca la orice demo, în `analytics_events`; cifrele platformei exclud demo-urile.

**Nu acoperă**: o revenire la altă versiune sau o variabilă schimbată din panoul Vercel, fără push. Atunci se pornește de mână.
Dacă Vercel blochează browserul, mă opresc și îți spun. Rezerva e aceeași comandă, rulată de pe calculatorul tău.

## §3 Vremea

**Cauza**: cea din prompt. `meteo-forecast.ts` are deja varianta corectă a lui `asFiniteNumber`; handlerul folosește o copie
greșită. Azi: 186 de rânduri la 0, 0, toate la demo-uri și conturi de test; nicio fermă reală cu setări fără loc.

**Găsite lângă ea**

| Unde | Ce e greșit |
|---|---|
| `computeSprayAdvice` | Temperatura lipsă devine 0, deci „Temperatură prea scăzută”. Ploaia sau vântul lipsă devin 0, deci „bun de stropit”. |
| `TratamentStepForm.tsx:403` | Vântul vine deja în km/h și se mai înmulțește cu 3,6: la 10 km/h scrie 36. Greșit și la fermele reale. În Acasă s-a reparat la promptul 33. |
| `useLocFerma` | Citește direct `tenant_settings`. Un operator fără Parcele nu vede nici setările, nici parcelele, deci pare „fără loc” la o fermă care are. |

**Ce fac**

- **Funcția**: o singură `asFiniteNumber` (și pentru text cu spații). Un loc e valid doar cu ambele valori, în limite și nu 0, 0
  (regula din `livrari/route.ts`). Alegerea locului devine funcție pură, testată: setări → parcelă comercială → altă parcelă.
  Rândurile din `meteo_cache` la 0, 0 se ignoră, nu se șterg. Fără temperatură, ploaie sau vânt: niciun sfat.
- **Aplicația**: `useMeteo` tratează un răspuns la 0, 0 ca „fără loc”, deci e corectă și înainte de publicarea funcțiilor.
  Tratamente cere vremea doar cu loc; fără loc, proprietarul vede în pasul „Când” „Pune locul fermei ca să vezi vremea ta”,
  operatorul nu vede nimic. `useLocFerma` folosește `are_loc` din `setari_pentru_module()` la operator. Vântul se repară.
- **0 scris de om**: formularul parcelei refuză 0, 0; locurile care citesc un loc (fișa parcelei, Setări, Notificări) la fel.
- **Cronul de dimineață**: cere deja loc salvat; adaug excluderea lui 0, 0. O fermă cu loc doar pe parcelă nu primește nici azi
  alerta de ger; rămâne așa.
- **Solarul**: cere vremea doar cu coordonate, dar funcția le ignoră și răspunde cu vremea fermei. Nu schimb.

**Teste**: cele patru cazuri din prompt, rândul vechi din cache, sfatul cu valori lipsă, vântul, operatorul fără Parcele.

**Publicarea**: întâi aplicația, apoi `fetch-meteo`, apoi `get-meteo`. Ordinea inversă merge și ea.

## §4 Ecranele neprivite

Un script lângă `docs/redesign/ianuarie/ferma-2026.cjs`, cu `ceas.cjs`, pe demo-uri noi, la 360 și 1440 px, zi și noapte. Mă uit
la fiecare captură și repar ce nu arată bine.

| Ecran | Cum ajung la el |
|---|---|
| „Mai sunt montate?” (Acasă, Capcane, fișă) | demo cu ceasul mutat la peste 30 de zile după verificarea scadentă; un grup, apoi mai multe |
| Acasă în extrasezon | ianuarie–februarie; cu și fără stoc, cu și fără butași, cu un singur card pe rând |
| „Fă planul pe 2027…” și „Plan nou” | demo făcut în toamna lui 2026, privit în ianuarie |
| Întrebarea de sezon | același demo, la peste 30 de zile de la ultima recoltare |

Scriu doar în aceste demo-uri, prin interfață. Capturile merg în `docs/redesign/capturi-56/`.

## §5 Mărunțișuri

- **Combustibil la „Curent”**: demo-ul scrie „Combustibil / energie”, nume care nu e în mapare, iar cuvântul „energie” e căutat
  înaintea lui „combustibil”. În producție, numele ăsta există doar în demo-uri (2.522 de rânduri). Cele 14 rânduri reale sunt
  „Combustibil și energie” și se văd corect la „Combustibil”. Demo-ul va scrie „Combustibil” (Q3 pentru demo-urile vechi).
- **Delniwa Nord**: recoltarea de azi se pune pe prima parcelă, care are „După recoltare” de acum 10 zile. O mut pe Delniwa Sud,
  care n-are stadiu și nici pauză. Planul demo-ului are nevoie de stadiul de pe Nord, deci acela rămâne.
- **0 kg/plantă**: Rapoarte și exportul rotunjesc la o zecimală, fișa la două. Folosesc peste tot două: 0,03.
- **WhatsApp**: mesajul ia `created_at` (când s-a scris rândul), fișa ia `data_comanda`. Diferă la 78 din cele 383 de comenzi
  ale fermelor reale, deci repar la toate: `data_comanda`, iar `created_at` doar dacă lipsește.

## Ordinea și verificările

§1 → §3 → §5 → §2 → §4, commit și push pe fiecare. La final, verificările din prompt, plus dovada §1 refăcută cu scriptul
final pe un build din `c867aa5e`, într-un worktree separat.

## Riscuri

- Proba din §2 pe evenimentul real se vede abia după merge: până atunci o rulez local și de mână pe `caietulfermei.ro`.
- O probă care pică din altă cauză (Supabase lent) dă email degeaba. De aceea așteptări largi și o singură reîncercare de rețea.
- Cu Q1, o alarmă falsă ar opri o publicare. Pe cele două build-uri n-a fost niciuna; ieșirea rapidă e scoaterea unui rând.
- Job-ul nou din `check.yml` adaugă un build la fiecare push, în paralel cu restul.

## Văzut în treacăt, în afara promptului

`get-meteo` merge fără cont și primește `tenant_id` din cerere: cine știe identificatorul unei ferme îi poate citi vremea și
coordonatele. Cronul folosește același drum, deci reparația trebuie gândită separat (Q4).

## Întrebări

1. **Verificarea urmelor să ruleze și în build-ul de pe Vercel (`postbuild`), ca un build stricat să nu se publice?**
   Recomand da. E singura variantă care ar fi oprit problema de pe 1 ianuarie, nu doar ar fi anunțat-o.
2. **Proba pornește la push pe `main` și așteaptă publicarea, în loc să pornească de la anunțul Vercel?** Recomand da: emailul
   ajunge la tine și sare singură peste `docs/`. Pierdem pornirea automată la schimbările făcute din panoul Vercel.
3. **Regula care caută „energie” înaintea lui „combustibil” rămâne cum e?** Recomand da: nicio cheltuială reală nu e atinsă.
   Demo-urile de acum rămân cu „Curent” până le șterge curățarea de noapte.
4. **`get-meteo` fără cont: îl reparăm acum sau separat?** Recomand separat, ca prompt mic, fiindcă atinge și alerta de ger.
