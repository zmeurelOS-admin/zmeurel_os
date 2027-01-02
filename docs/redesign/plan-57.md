# Planul promptului 57: ștergeri întregi, curățarea demo-urilor, vremea doar cu cont

Branch `redesign/57`, din `origin/main` (`fea7652d`). Am scris doar acest plan. N-am citit nimic din producție: am reluat
migrările pe o bază goală, în memorie (PGlite), și am reprodus acolo opririle.

## Pe scurt

- Oprirea la comenzile cu rezervare apare pe toate cele trei drumuri și la ștergerea unei singure comenzi.
- **Am găsit încă două opriri la „Șterge contul”**, ambele după ce datele fermei sunt deja șterse (Q2).
- Curățarea durează cam 3,4 s pe fermă: în 240 s încap vreo 70, oricât de mare ar fi limita.
- Alerta de ger poate tăcea azi când OpenWeather refuză: funcția răspunde 200, iar cronul crede că n-are prognoză.
- O migrare mică (Q1) și două funcții Supabase, publicate de auditor în două zile diferite.

## §1 Ștergerile

| Perechea (toate cheile `SET NULL`, `NO ACTION`, `RESTRICT` din migrări) | Oprește ceva? |
|---|---|
| `stock_reservations.comanda_id` → `comenzi` | **Da**: `23514`, la orice stare a rezervării |
| `stock_reservations.shop_order_id` → `shop_orders` | **Da**, unde se șterg și comenzile din magazin: „Șterge contul” și `/api/gdpr/farm` |
| `ai_usage_log` → `tenants` și `auth.users`, fără acțiune | **Da, la „Șterge contul”** (`23503`), dacă ferma a folosit „Din mesaj”. Curățarea demo îl șterge deja |
| `created_by` / `updated_by` → `auth.users`, 24 de coloane | **Da, la „Șterge contul”**, dacă omul are ferma lui și a scris și în alta. Posibil la operatorul intrat cu Google, care are și ferma goală făcută automat |
| `aplicari_tratament.plan_linie_id`, `magazie_miscari.cheltuiala_id` | Nu: `CHECK`-ul acceptă `null` |
| Tratamente și capcane (`RESTRICT`), `shop_order_erp_links`, `shop_orders.tenant_id` | Nu: le acoperă ordinea de azi sau semnele de fermă reală |

**Aplicația nu mai creează rezervări**: nimic din `src/` nu cheamă funcțiile care le scriu. Funcțiile rămân în bază.

**Ce fac**

1. `destructive-cleanup.ts`: `stock_reservations` e primul pas pe toate drumurile, deci și înainte de `shop_orders`.
2. „Șterge contul” (`api/gdpr/account/route.ts`, `account-deletion.ts`): șterge și `ai_usage_log`, după fermă și după utilizator.
   Dacă utilizatorul nu se poate șterge fiindcă a scris în altă fermă, contul se anonimizează, ca azi la operatorul fără fermă.
3. Eroarea spune cauza. Azi scrie „Delete failed for comenzi / Unknown error”.
4. Pentru o singură comandă: migrarea `20270103100000_rezervari_cascada.sql`, ambele chei pe `ON DELETE CASCADE`. Probat local pe
   `comanda_id`: trec și `delete_comanda_atomic`, și curățarea. Merge în orice ordine cu aplicația.

**Teste**: `docs/redesign/stergeri/proba-57-local.mjs` rulează codul real pe cele trei drumuri, pe ferme cu rezervare activă și
consumată, comandă din magazin, tratamente, capcane, magazie și AI, cu și fără migrare; o fermă martor rămâne neatinsă. Ordinea și
erorile intră și în testele unitare din GitHub.

## §2 Curățarea demo-urilor

- **Membrul fără cont**: în `semneFermaReala`, un rând cu `user_id` null nu mai contează. Emailul proprietarului e verificat în
  aceeași funcție, deci regula ține doar la demo-uri. Un cont real rămâne semn, și inactiv. Testul „membru șters din
  farm_members” trece la cazurile fără semn; adaug „null + cont real = semn”.
- **Locurile din lot**: limita numără fermele **șterse**, nu cele încercate. După 10 ferme picate tura se oprește: atunci e o
  problemă comună și n-are rost să lase zeci de ferme golite pe jumătate. Răspunsul spune de ce s-a oprit.
- **Limita**: 150, cu `BUGET_MS` la 240 s. Hotărăște timpul: vreo 70 pe noapte, iar 60 s rămân pentru ferma începută. Cele 833
  pleacă în vreo 12 nopți, mai mult dacă apar altele (Q3).
- **Demo-urile din smoke**: 24 la o rulare întreagă (18 comune pe fișier, 6 făcute în teste), plus câte unul când un test pică și
  Playwright repornește fișierul. Cele 213 din 1.01 înseamnă cam 9 rulări.
- **Propunere, neimplementată**: vreo 13 fișiere par doar să privească ecranele și ar putea folosi un singur demo; cele care scriu
  îl păstrează pe al lor. Ar fi cam 12 în loc de 24. Întâi trebuie verificat fiecare că nu scrie nimic.

Fișiere: `demo-cleanup.ts`, `route.ts` din `demo-tenant-cleanup`, testele lor, `CLAUDE.md`.

## §3 Vremea doar cu cont

**Cine primește răspuns**: cheia de serviciu sau un utilizator confirmat de Supabase Auth, ca azi. Altfel `401`, înainte de orice
cerere la bază sau la OpenWeather. `OPTIONS` și CORS nu se schimbă.

**Cum recunosc cronul**: un fișier nou, `_shared/meteo-acces.ts`, compară `apikey` și `Authorization` cu cheile din mediul
funcției, prin amprente SHA-256, în timp constant. Accept `SUPABASE_SERVICE_ROLE_KEY` și cheile din `SUPABASE_SECRET_KEYS`, deci
ambele formate: Supabase anunță retragerea celui vechi la începutul lui 2027. În `meteo-handler.ts` se schimbă cam 10 rânduri.

**Dacă cheia din Vercel diferă**: ar fi una veche, înlocuită între timp. Se vede la publicare (pasul 3), fără să apară vreo cheie:
la refuz, funcția scrie în jurnal doar forma (`jwt`, `sb`, `lipsă`, `alta`). Andrei o copiază din nou din Supabase în Vercel.

**Alerta de ger**: un `401` ajunge deja în Sentry și în `erori`, dar fără cod. Un 200 cu `available: false` și eroare (OpenWeather
401 / 429) trece azi drept „fără prognoză”. Repar amândouă în `notificari-dimineata/route.ts`. Răspunsul primește
`meteoPrinRezerva` (ferme servite de `get-meteo`) și se scrie și în jurnalul Vercel. `fara_loc` nu e eroare.

**Sesiunea expirată**: azi vremea vine cu cheia publică; după, `401`, pe care `useMeteo` îl arată ca vreme lipsă, fără mesaj de
eroare. `useMeteo` nu se schimbă.

| Pasul | Ce se vede |
|---|---|
| 1. Merge (aplicația) | nimic nou; cronul raportează mai clar |
| 2. `fetch-meteo`, după tura de la 05:00 UTC, `verify_jwt` `true` | în aplicație, la fel; fără cont mai răspunde doar `get-meteo` |
| 3. A doua zi, auditorul citește jurnalul cronului | `meteoPrinRezerva: 0` și `fermeCuMeteo` = `fermeCuLoc` (peste 0): cheia e bună. Altfel alerta a plecat prin `get-meteo`, iar pasul 4 așteaptă |
| 4. `get-meteo`, `verify_jwt` `false` | fără cont, vremea e închisă de tot |

Fișierele fiecăreia: `index.ts`, `_shared/meteo-handler.ts`, `meteo-acces.ts` (nou), `meteo-forecast.ts`, `meteo-loc.ts`.

**Teste**: fără cont, cu cheia publică sau cu token inventat → `401` și zero cereri; cheia de serviciu în ambele formate și
antete → vremea, fără loc; utilizatorul → ca azi; cronul cu refuz, cu rezervă și cu OpenWeather picat.

## Riscuri

- Curățarea șterge ferme întregi. Singura protecție schimbată e membrul fără cont.
- Migrarea blochează scurt `stock_reservations`, `comenzi` și `shop_orders`. Rezervarea dispare odată cu comanda.
- Cât Supabase Auth nu răspunde, și un utilizator real vede vremea lipsă.

## Întrebări

1. **Ștergerea unei comenzi: cheia pe `CASCADE` sau o linie în `delete_comanda_atomic`?** Recomand `CASCADE`: acoperă orice drum
   și nu atinge funcția.
2. **Repar și cele două opriri noi de la „Șterge contul”?** Recomand da: altfel omul rămâne fără date, cu contul neșters și cu o
   eroare.
3. **O fermă pe rând (vreo 70 pe noapte) sau trei deodată (vreo 200, estimat)?** Recomand pe rând: nu e grabă, iar o problemă
   comună strică mai puține ferme.
4. **Scoatem `get-meteo`?** Ca rezervă nu merită: același cod, aceeași cheie OpenWeather, zero apeluri. Recomand s-o publicăm
   închisă acum, fiindcă e plasa de la pasul 3, și s-o scoatem într-un prompt viitor, întâi din aplicație, apoi din Supabase.
