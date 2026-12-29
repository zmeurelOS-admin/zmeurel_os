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
