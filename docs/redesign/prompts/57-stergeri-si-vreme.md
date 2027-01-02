Model: Opus 5.6 · Effort: medium (planul) → Sonnet 5.6 · medium (implementarea, după aprobare)

# Promptul 57 — Ștergeri care nu se opresc la jumătate și vremea doar cu cont

Caietul Fermei (`caietulfermei.ro`), repo `zmeurelOS-admin/zmeurel_os`, producția = `main`. Citește întâi `CLAUDE.md` și `docs/redesign/raport-56.md`. Prompt mic: doar ce scrie aici, fără module noi, fără refaceri de ecrane, fără pachete noi. Asociația e pe pauză: nu adăuga nimic pentru ea.

## Fluxul

1. Planul în `docs/redesign/plan-57.md`, pe branch-ul `redesign/57` (din `origin/main`), push și te oprești. Cel mult două pagini: cauza, soluția, fișierele, testele, riscurile. La final, întrebări numerotate, fiecare cu recomandarea ta.
2. După aprobare: implementezi pe `redesign/57`, commit și push pe secțiuni, fără merge și fără PR.
3. Raportul `docs/redesign/raport-57.md`, care începe cu o pagină scurtă pentru Andrei.

Migrările le scrii „NEAPLICATĂ la scriere”; le aplică auditorul. Funcțiile Supabase nu le publici.

## §1 Comanda cu rezervare de stoc nu se poate șterge

Văzut în producție pe 2.01.2027, la curățarea demo-urilor: `DELETE` pe `comenzi` pică cu `23514`, `stock_reservations_source_ref_check`. Cheia `stock_reservations.comanda_id` → `comenzi` e `ON DELETE SET NULL`, iar verificarea cere `comanda_id` la `source_type = 'comanda'`. La fel e perechea `shop_order_id` → `shop_orders`.

Lovește: curățarea demo-urilor, „Golește ferma”, „Șterge contul” (se opresc după ce au șters deja o parte din date) și `delete_comanda_atomic` (ștergerea unei singure comenzi). În producție au rezervări doar ferma Zmeurel (15, niciuna activă, din iunie 2026) și 2 demo-uri; aplicația nu mai creează rezervări, verifică asta.

- Ștergerea unei ferme, pe toate cele trei drumuri, șterge rezervările înaintea comenzilor (`src/lib/tenant/destructive-cleanup.ts`), fără migrare. Ține cont și de `shop_orders` la ștergerea contului.
- Ștergerea unei singure comenzi: propune repararea prin migrare (cheia pe `CASCADE` sau o linie în `delete_comanda_atomic`), cu recomandarea ta. Dacă modifici funcția, pornești de la corpul din producție, cu liniile noi marcate `-- 57:`.
- Caută în schemă, doar citind migrările, și alte perechi de același fel: `ON DELETE SET NULL` spre o coloană cerută de un `CHECK` sau `NOT NULL`, și chei fără acțiune care ar opri cele trei drumuri. Le listezi în plan; le repari doar pe cele care chiar pot opri o ștergere.
- Test care șterge o fermă cu tot felul de rânduri, inclusiv o comandă cu rezervare activă și una consumată, pe o bază locală (PGlite, ca la promptul 50). Nu în producție.

## §2 Curățarea demo-urilor

- **Membrul fără cont.** Ferma demo `c4c079e4…` e sărită în fiecare noapte: are un livrator vechi, `user_id` null și `is_active = false`, numărat ca om real. Un rând din `farm_members` fără cont legat nu e semn de fermă reală când emailul proprietarului e demo. Toate celelalte protecții rămân exact cum sunt; un membru cu un cont real rămâne semn, și inactiv.
- **Fermele care pică nu țin locul altora.** Selecția ia cele mai vechi, deci o fermă sărită sau picată ocupă un loc din lot în fiecare noapte. Propune ceva simplu.
- **Limita.** Acum 50 pe noapte; tura din 2.01 a durat cam 170 s, cu 48 de ferme șterse. Rămân 833 de demo-uri. Propune o limită mai mare, care se oprește tot după timp (`BUGET_MS`, 240 s din 300), cu loc pentru terminarea fermei începute.
- Spune în plan câte demo-uri creează o rulare întreagă de smoke (pe 1.01 s-au făcut 213) și dacă testele pot folosi mai puține fără să depindă unul de altul. Doar propunere, nu implementare.

## §3 Vremea doar cu cont

`fetch-meteo` și `get-meteo` răspund oricui știe identificatorul unei ferme, care e public în `/magazin/<id>`. Din promptul 56 răspunsul fără utilizator nu mai conține locul, dar cererea merge și consumă limita de la OpenWeather, cu orice coordonate.

- Răspund doar la un utilizator autentificat (ca azi) sau la cronul de dimineață, care le cheamă cu cheia de serviciu. Altfel `401`, fără să ajungă la OpenWeather sau la bază.
- Cum recunoști sigur cronul: `get-meteo` are `verify_jwt` oprit, deci nu te poți baza pe ce scrie în token fără să-i verifici semnătura. Comparația cu cheia se face în timp constant. Ține cont că formatul cheii din Vercel poate să nu fie identic cu cel din mediul funcției; spune cum afli asta fără să citești sau să scrii vreo cheie undeva și ce se întâmplă dacă diferă.
- **Alerta de ger nu are voie să tacă.** Dacă apelul cronului e refuzat, cronul raportează eroarea (Sentry, răspunsul JSON), nu o ia ca „fără prognoză”. Verifică dacă e deja așa.
- `get-meteo` n-a fost chemată deloc în ultimele 24 h (`fetch-meteo`: 1.473). Spune dacă merită păstrată ca rezervă.
- CORS și `OPTIONS` rămân cum sunt. Un client cu sesiunea expirată vede ce vede azi când vremea lipsește, nu o eroare.
- Ordinea publicării și ce se vede între pași. Raportul scrie fișierele de publicat și `verify_jwt` pentru fiecare funcție. `meteo-handler.ts` se publică de mână de auditor: schimbă-l cât mai puțin.

## Verificări

`npm run check:critical`, `npm run check:kit`, `npm run build`, smoke întreg și `npm run test:site` local. Raportul spune exact ce a trecut, ce a picat și ce n-ai putut verifica. Nu slăbi și nu sări teste.

## Ce nu faci

- Nu chemi cronurile și nu rulezi curățarea în producție, nici în probă pe ruta reală.
- Nu ștergi demo-uri, fișiere sau rânduri din `meteo_cache` / `stock_reservations`.
- Cele 38 de fișiere rămase în `legal-docs` nu se ating.
- Nu comite `public/sw.js`, nu folosi `git commit -a`, nu citi `.env*`, nu slăbi `.claude/settings.json`.
- Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
