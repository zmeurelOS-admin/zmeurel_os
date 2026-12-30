# Raport — promptul 52, reparații mici

Branch: `redesign/52`. Fără merge, fără PR, fără migrări aplicate. În producție am citit doar (SELECT).

## Pe scurt

| § | Ce | Stare |
|---|---|---|
| 1 | Capturile de pe prima pagină | șase capturi noi, cu o zi de 14 iulie; textele din demo corectate |
| 2 | Cronul metricilor | reparat în cod; **cere migrarea** `20261231100000` |
| 3 | Workflow-urile GitHub | toate trei au trecut pe `3502593` |
| 4 | Testele e2e | reparate |
| 5 | Nota despre Google | text ajutător sub butonul cu email |

## §1 Capturile

`scripts/landing-capturi.mjs` creează un demo nou, pune ceasul browserului pe 14 iulie, ora 10, și mută datele din
răspunsurile bazei. Baza și serverul rămân pe azi; nimic mutat nu se scrie înapoi. În demo-ul nou adaugă trei recoltări
de azi (54 kg cal. I, 4 kg cal. II). Se oprește dacă nu e într-un demo creat atunci.

Simulat doar în browser: recoltările strânse între 22 iunie și 13 iulie, comenzile deschise azi / mâine / poimâine,
stadiile „Recoltare” și „Înflorit”, următoarea verificare a capcanelor mâine și prognoza. Numele și culturile vin direct
din demo; scriptul se oprește dacă apare „Zmeure”, „Mega Image” sau „Selgros”. Ascunse: banda de demo, bannerele,
„Îți place? Fă-ți contul tău”.

**În demo (`src/lib/demo/demo-seed-service.ts`), doar pentru demo-urile noi:**

- „Zmeure Delniwa / Maravilla” → „Zmeură Delniwa / Maravilla”; diacritice și la „Roșii”, „Castraveți”, „Răsaduri”,
  „Cireși”, „Grâu”.
- „Mur” de pe card nu venea din demo, care scria deja „Mure”: aplicația arată „Mure” singur drept „Mur” (și „Afine”
  drept „Afin”). De aceea cultura are acum soiul lângă ea: „Mure Thornfree”, „Afine Bluecrop”.
- „Mega Image” → „Magazinul Verde”, „Selgros” → „Depozitul de fructe”.

Demo-urile existente nu s-au modificat, iar codul care recunoaște forma „Zmeure” a rămas. Test nou:
`src/lib/demo/__tests__/seed-texte.test.ts`.

Cifrele sunt cele calculate de aplicație și se leagă între ecrane: stoc 312 kg (Acasă, Comenzi, Stocuri), de livrat azi
69 kg (Acasă, Comenzi), recoltat azi 58 kg (Recoltări, Acasă). Prețurile demo-ului sunt 15–20 lei/kg.

Pe Acasă a rămas cardul „Analiza la fructe · culesul a început”: e al aplicației, nu l-am ascuns.

| Acasă | Recoltări | Comenzi |
|---|---|---|
| <img src="../../public/landing/captura-acasa.webp" width="240"> | <img src="../../public/landing/captura-recoltari.webp" width="240"> | <img src="../../public/landing/captura-comenzi.webp" width="240"> |
| **Tratamente** | **Stocuri** | **Parcele** |
| <img src="../../public/landing/captura-tratamente.webp" width="240"> | <img src="../../public/landing/captura-stocuri.webp" width="240"> | <img src="../../public/landing/captura-parcele.webp" width="240"> |

## §2 Cronul metricilor

- Migrarea `20261231100000_metrici_garda_service_role.sql` (**neaplicată**): funcția primește cererea cu `service_role`
  sau de la un superadmin.
- Ruta are trei pași independenți (curățarea măsurării, metricile, conversațiile AI), fiecare cu eroarea lui; 500 dacă
  pică vreunul. Metricile se scriu pentru **ziua de ieri, după ora României**.
- Ștergerea conversațiilor AI rămâne **oprită**. Nu s-a șters nimic.
- Panoul `/admin/analytics` doar citește.
- Zilele de la 16 iunie 2026 până azi nu se completează.

Probat: `docs/redesign/metrici/proba-52-local.mjs` (PGlite, 11 verificări), testele rutei și testul care compară corpul
funcției cu cel din producție.

**Ce n-am putut proba:** cronul real în producție. După migrare și publicare, se vede a doua zi dimineață:

```sql
select date from public.tenant_metrics_daily order by date desc limit 3;
```

Prima linie trebuie să fie ziua de ieri.

## §3 Workflow-urile

Migrările trec acum toate pe o bază goală (359):

- 13 corecturi de date ies fără să facă nimic când ferma lipsește. Cu ferma prezentă, au același rezultat ca înainte
  (comparat vechi / nou pe o bază de probă). Nu se rulează din nou în producție.
- `20261212090000_aliniere_baza_goala.sql`: ce fusese făcut direct în producție. Un singur bloc `DO`, care iese dacă
  `update_updated_at_column()` există sau dacă e vreo fermă; ambele cazuri sunt probate. **Nu se rulează în producție.**
- Încă trei migrări (`20260625000001`, `20260712100000`, `20260712120000`) trec când politica există deja sau
  produsul n-are preț.
- Proba: `PGLITE_DIR=<folder> node docs/redesign/ci/reluare-migrari.mjs`.

Ce a mai oprit rulările, pe rând:

| Workflow | Oprire | Rezolvare |
|---|---|---|
| Check | memorie la `tsc` | Node 22, `--max-old-space-size=6144` |
| RLS | extragerea cheilor (ghilimele în `bash`) | scriptul în ghilimele simple |
| RLS | comanda din magazin, cu un id de produs scris fix | id-ul se folosește doar dacă produsul există |
| Checkout | Playwright nu are Chromium pe Ubuntu 26.04 | `ubuntu-24.04` |
| Checkout | lipsea `SITE_URL` la build | pus în workflow |

CLI-ul Supabase e fixat la 3.8.0. Testul de checkout rulează acum **doar la cerere** (probează magazinul asociației,
care e pe pauză). Declanșatoarele temporare pe `redesign/52` sunt scoase.

### Politicile: baza de la zero față de producție

Comparat doar prin citire. 342 de politici în repo, 329 în producție; RLS e pornit pe aceleași tabele. N-am ținut cont
de învelișul `(select …)`, care schimbă doar viteza. **N-am reparat nimic.**

Doar în repo (o bază nouă e mai permisivă sau are în plus), 15:

| Tabel | Politici | Observație |
|---|---|---|
| `shop_products` | „authenticated can all shop_products” | **`true` la tot: orice cont** |
| `shop_notify_requests` | select, update pentru `authenticated` | **`true`: orice cont** |
| `parcele` | `parcele_tenant_insert`, `parcele_tenant_update` | doar ferma proprie |
| `analytics_events` | citire superadmin, insert propriu | |
| `meteo_cache` | citire, insert, update după `tenant_id` din token | |
| `storage.objects` | logo-uri și poze de producător (citire publică), trei pe `capcane` | |

Doar în producție, 2: `profiles.profiles_own_select`, `tenants.tenant_owner_policy`.

Diferite, 4:

| Politică | Producție | Repo |
|---|---|---|
| `planuri_template_select`, `reguli_recomandare_select` | `authenticated`, doar `activ = true` | orice rând |
| `planuri_template_linii_select` | doar liniile șabloanelor active | orice rând |
| `shop_notify_requests` „anon can insert” | verifică telefonul și produsul | `true` |

Ce înseamnă: testele RLS de pe GitHub probează regulile din repo. La tabelele pe care le acoperă (parcele, comenzi,
comenzi din magazin, produse, mișcări de stoc, profiluri) au trecut; tabelele din listă, în afară de `parcele`, nu sunt
în teste. Alinierea lor e o treabă separată.

### Găsit pe drum, neschimbat

Funcția din producție `bridge_shop_order_to_comenzi` pune același id de produs (al unei singure ferme) la orice comandă
din magazin. Azi nicio comandă nu are produsul altei ferme (0 din comenzile cu produs). Magazinul e retras; n-am
schimbat funcția.

## §4 Testele e2e

- `operator-partial.spec.ts`, testul 6: pe 30–31 decembrie „peste două zile” cădea în anul următor. Recoltarea de probă
  se oprește acum la 31 decembrie.
- `parcele-44.spec.ts`: scos testul „fără migrare”; scenariile rulează direct, cu scrieri în demo. `PARCELE_SIMULAT=1`
  rămâne la cerere.

Limită găsită în aplicație, neschimbată (`src/lib/analize/cules.ts`, `estimeazaCules`): culesul estimat vine din anul de
dinaintea celui curent, așa că în ultimele zile din decembrie nu se vede un cules din primele zile ale anului următor.

## §5 Nota despre Google

În browserul din Facebook / Instagram, pe `/login` și `/start`: text ajutător sub butonul cu email, fără chenar și fără
„sau”. Textul și condiția sunt aceleași. `lansare-50.spec.ts` verifică și că nota e sub buton.

## Verificări

| Ce | Rezultat |
|---|---|
| `npm run check:critical` | trece: 297 de fișiere, 2488 de teste; lint fără erori (7 avertizări vechi) |
| `npm run check:kit` | trece (514 fișiere) |
| `npm run build` | trece |
| Smoke, setul întreg (`REGISTRU_MIGRAT=1`), înainte de corectura din demo | 135 trecute, 29 sărite, 0 picate |
| Smoke pe demo-ul corectat, 12 fișiere (parcele, stocuri, comenzi, tratamente) | 89 trecute, 1 sărit, 0 picate |
| GitHub (`Check`, `RLS`, `Checkout`) pe `3502593` | toate trec |

Testele sărite cer o variabilă de mediu sau sunt de făcut capturi (`capturi-*`, `incasare-server`, probele RLS,
`financiar-40` / `41`). Fișierele rulate a doua oară: `pasi-principali`, `parcele-44`, `desktop-35`, `36`, `37`, `fise-39`,
`text-in-chenar`, `densitate-desktop`, `inapoi-foi`, `operator-partial`, `ai-45`, `asociatie-pauza-47`.

## De făcut altă dată

1. **Politici mai permisive în repo decât în producție**: `shop_products` („authenticated can all shop_products”, `true`
   la orice) și `shop_notify_requests` (select și update cu `true` pentru orice cont). Producția nu le are, deci nu e o
   problemă acolo; o bază construită din migrări le are. De șters printr-o migrare.
2. **„Mure” și „Afine” scrise singure** apar pe cardul parcelei drept „Mur” și „Afin”, și la fermele reale
   (`CULTURA_ALIASES`, `src/lib/parcele/parcel-form-options.ts`). Neschimbat.

## Ordinea de publicare

1. Migrarea `20261231100000_metrici_garda_service_role.sql`.
2. Publicarea aplicației (merge).
3. A doua zi: interogarea de la §2.

`20261212090000_aliniere_baza_goala.sql` nu se rulează în producție (dacă se rulează, iese fără să schimbe nimic).
