# Raportul promptului 51 — pagina de extrasezon și actualizarea Next.js

Branch `redesign/51`, din `origin/main`. Fără merge, fără PR, fără migrări. Scrieri în bază doar în demo-urile create de
teste. Planul: [plan-51.md](plan-51.md).

## Gata de publicat: §4 = `d31e66a`

§4 (Next.js și pachetele) se poate publica singur, până la `d31e66a` inclusiv.

| Commitul | Ce face |
|---|---|
| `b9a7739` | chatul AI: un câmp lipsă din răspunsul modelului rămâne gol și cu `zod` 4.6 |
| `0bc0e2d` | schema trimisă modelului rămâne aceeași și cu `zod` 4.6 |
| `652975c` | doar `package.json` și `package-lock.json` |
| `5f33cbd` | `next dev` nu mai scrie în `AGENTS.md` |
| `d31e66a` | două teste smoke care depindeau de zi și de viteză |

**Anulare:** `git revert 5f33cbd`, apoi `git revert 652975c`. Reparațiile de cod merg și pe versiunile vechi.

### Versiunile

`next` și `eslint-config-next` 16.5.3, `sharp` 0.35.6, `zod` ^4.6.6 (instalat 4.6.7), apoi `npm audit fix` fără `--force`.

| `npm audit --omit=dev` | Total | Critice | Mari | Medii | Mici |
|---|---|---|---|---|---|
| Înainte | 36 | 2 | 17 | 12 | 5 |
| După | 17 | 0 | 7 | 6 | 4 |

Ce rămâne și de ce:
- `ai`, `@ai-sdk/*`, `jsondiffpatch`: cer `ai` 7, o versiune majoră, exclusă de prompt;
- `next-pwa`, `workbox-*`, `rollup-plugin-terser`, `serialize-javascript`: rulează doar la build; înlocuirea e exclusă;
- `googleapis-common`, `gaxios`, `rimraf`, `glob`, `minimatch`, `brace-expansion`: stau adânc sub alte pachete;
- cu tot cu pachetele de dezvoltare mai e o critică, `vite` 8.0.8 (fixat la versiune exactă, folosit doar de teste).

### Ce a ieșit altfel decât în plan

- **Lint:** `eslint-plugin-react-hooks` 7.1.1 raportează 43 de erori în cod neschimbat. L-am ținut la 7.0.1
  (`overrides` în `package.json`), deci regulile sunt cele de azi. N-am oprit nicio regulă și n-am atins ecranele.
- **Schema modelului:** `zod` 4.6 scrie altfel un câmp „sau gol” în schema trimisă la Claude. O aduc la forma veche, deci
  la model pleacă exact ce pleca și înainte (comparat câmp cu câmp).

### Verificările, pe codul din `5f33cbd`

| Verificarea | Rezultatul |
|---|---|
| `check:critical` (cu testele unitare) | trece; 277 de fișiere, 2318 teste; lint 0 erori, 6 avertizări |
| `check:kit` | 497 de fișiere, fără abateri |
| `build` | trece; o avertizare: `preferredRegion` din ruta chatului e depășit |
| Worker-ul (`sw.js`) generat | se instalează, se activează, ține cele 6 fișiere și preia pagina (Chromium) |
| `test:e2e:smoke` întreg | 104 trec, 3 pică, 33 sărite, 7 nerulate |

Cele trei picate, rulate din nou pe același build:

| Testul | Cauza | După |
|---|---|---|
| `parcele-44`, „fără migrare” | migrarea 44 e aplicată în producție; testul nu mai are ce verifica | cu `PARCELE_MIGRAT=1`: 6 trec, 1 sărit |
| `registru-43`, pasul 2 | depinde de zi: la peste 5 cheltuieli în lună, testul completa căutarea din listă | reparat; trece și cu `REGISTRU_MIGRAT=1` |
| `financiar-38` | testul pleca de pe Acasă înainte să se termine cererile; 2 eșecuri din 5 rulări | reparat; 3 din 3 |

N-am avut o rulare întreagă fără eșecuri pe commitul ăsta: cele trei fișiere au fost rulate din nou separat.

## §1–§3: pagina de extrasezon

| Commitul | Ce face |
|---|---|
| `ef8e3ee` | §1: `/comanda` e pagina „Revenim în sezon”, după machetă |
| `08107ce` | §2: șters magazinul vechi (51 de fișiere, ~6 360 de rânduri) |
| `08dd5f8` | §3: `zmeurel.ro` arată pagina; worker-ul vechi e înlocuit |
| `2358f2e` | smoke nou, `extrasezon-51.spec.ts` |

### §1. Pagina

Component static, fără bază, formulare sau JavaScript propriu. Telefonul e în `magazin.ts`, hosturile în
`hosturi.json`. Titlul, descrierea, imaginea de distribuire și manifestul nu mai pomenesc comenzi sau „2026”.
Invitația de instalare a dispărut.

Capturi, identice cu macheta la ambele lățimi: [360](capturi-51/360-pagina.png),
[360, pagina întreagă](capturi-51/360-pagina-intreaga.png), [1440](capturi-51/1440-pagina.png).

### §2. Ce s-a șters

Pagina de comandă, componentele și testele ei, rutele folosite doar de ea (acum 404), grila de preț, campania,
invitația de instalare și șase poze. Înainte de ștergere am verificat că nimic din ce rămâne nu le importă. Neatinse:
`/api/shop/order`, `/magazin/[tenantId]`, `b2c/orders/**`, `b2c/notify/[id]`, ecranele, tabelele, funcțiile și politicile.
Comentariile din migrările vechi care pomenesc fișiere șterse au rămas.

### §3. Adresele

| Hostul | `/` | Restul |
|---|---|---|
| `zmeurel.ro`, `www` | pagina, cu sau fără flag | cu flag: `308` pe `caietulfermei.ro`; fără: ca pe platformă |
| `comanda.zmeurel.ro` | pagina | ca înainte; nu trimite nicăieri |
| `app.zmeurel.ro` | cu flag: `308` pe `caietulfermei.ro` | la fel |

Pe primele trei, `/sw.js` e `public/sw-retras.js`; pe `caietulfermei.ro` și `localhost` rămâne cel obișnuit (testat).

**Trecerea de la worker-ul vechi**, probată în Chromium pe `https://zmeurel.ro` simulat local, pe build-ul real:

| Pasul | Încărcări | Rezultatul |
|---|---|---|
| worker-ul vechi instalat, cu pagini în memorie | | platforma |
| prima deschidere după publicare | 2 (una cerută, una automată) | pagina nouă, memoria golită |
| următoarele două deschideri | 1 și 1 | fără alte reîncărcări |
| vizitator nou | 1 | fără reîncărcare |

Testul unitar `ServiceWorkerRegister.test.tsx` fixează aceeași regulă: cel mult o reîncărcare pe pagină.

### Ce a ieșit altfel decât în plan

- **`ServiceWorkerRegister` e neschimbat.** Planul spunea să nu mai înregistreze pe cele trei hosturi, dar `next-pwa`
  înregistrează oricum `/sw.js`, iar componenta asta face reîncărcarea de o singură dată.
- Regula pentru `/sw.js` stă în `src/lib/pwa/rescrieri-sw.js`, ca s-o poată testa și citi `next.config.js`.
- Secțiunea despre magazin din `AGENTS.md` era în urmă (ecranul de clasament nu mai exista); am rescris-o.

### Două greșeli ale mele pe parcurs

- **`08107ce` luat singur nu trece de `check:brand`** (un comentariu în testul nou). Verificarea se uită doar la fișierele
  urmărite de git, iar testul era încă nou când am rulat-o. Reparat în `08dd5f8`; capătul branch-ului trece.
- La proba hosturilor pe serverul local (care folosește baza de producție) am cerut din greșeală și
  `/api/cron/demo-tenant-cleanup`, fără secret. Ruta refuză asta din prima linie, înainte de bază, iar jurnalul serverului
  nu are nicio rulare. Nimic citit sau șters.

## Verificările la capătul branch-ului

| Verificarea | Rezultatul |
|---|---|
| `test:critical:unit`, `check:critical` | trec; 282 de fișiere, 2396 de teste; lint 0 erori, 6 avertizări |
| `check:kit` | 497 de fișiere, fără abateri |
| `build` | trece |
| `test:e2e:smoke` întreg, cu `PARCELE_MIGRAT=1` și `REGISTRU_MIGRAT=1` | **122 trecute, 29 sărite, 0 picate** (58 min) |
| `npm audit --omit=dev` | 17 (0 critice), față de 36 (2 critice) la început |

Cele două variabile spun testelor că migrările 43 și 44 sunt aplicate, cum sunt în producție. Cu ele, scenariile
simulate „fără migrare” se sar (cel din registru trecuse separat, fără variabile). Smoke-ul a rulat pe codul din
`08dd5f8`; după el s-au adăugat doar un test și raportul.

## Ce n-am putut testa și pașii pentru Andrei

**La publicare (Vercel)**
1. Domains → `zmeurel.ro`: scoate redirecționarea spre `www`. Ambele adrese rămân servite direct. Până atunci, worker-ul
   vechi de pe `zmeurel.ro` nu se poate înlocui.
2. Lasă `REDIRECT_OLD_DOMAIN=1`. Variabile noi nu sunt. `SHOP_TENANT_ID` nu mai e citită și o poți scoate.
3. Dacă ai `SHOP_DOMAIN` și o schimbi, e nevoie de un deploy nou.

**După publicare**
1. Deschide pe telefon `zmeurel.ro`, `www.zmeurel.ro` și `comanda.zmeurel.ro`: același „Revenim în sezon”.
2. Apasă „Anunță-mă când începe”: se deschide WhatsApp cu mesajul scris.
3. Deschide `zmeurel.ro/sw.js`: începe cu „Service worker-ul domeniilor retrase”. `caietulfermei.ro/sw.js`: nu.
4. Deschide un link vechi, de exemplu `zmeurel.ro/login`: ajunge pe `caietulfermei.ro`.

**Telefoane cu aplicația instalată**
1. Magazinul instalat: deschide iconița. La net slab poate apărea o dată pagina veche; închide și redeschide.
2. Platforma instalată de pe `zmeurel.ro`: vede pagina nouă sau ajunge pe `caietulfermei.ro` cu bara browserului. Se
   instalează din nou de pe `caietulfermei.ro`. Notificările vin în continuare.

**Chatul real** (testele simulează modelul)
1. Scrie în chat „am plătit 200 lei motorină”: formularul de cheltuială se deschide completat.
2. „Notează dintr-o frază”: scrie o recoltare cu kg și verifică rândul propus.

## De știut, în afara promptului

- Extragerea structurată din chat trimite la Gemini o schemă goală (`ai` 4 nu citește schemele `zod` 4). Era așa și
  înainte; n-am schimbat.
- Cele 43 de observații ale regulilor noi `react-hooks` pot fi o sarcină separată.
- `vite` (doar pentru teste) are o avertizare critică; se rezolvă ridicând versiunea fixată.
