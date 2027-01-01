Model: Opus 5.6 · Effort: medium (diagnosticul) → Sonnet 5.6 · medium (reparațiile, după aprobare)

# Promptul 55 — Aplicația în ianuarie: cele 8 teste picate

Caietul Fermei, repo `zmeurelOS-admin/zmeurel_os`, producția = `main`. Citește întâi `CLAUDE.md` și „Verificări” din `docs/redesign/raport-54.md`. Asociația e pe pauză: nu adăuga nimic pentru ea. Doar ce scrie aici: fără module noi, fără refaceri de ecrane, fără pachete noi.

Pe 1 ianuarie 2027 pică 8 teste smoke, la fel și pe codul de dinainte de promptul 54:

- `pasi-principali`: 1 (Acasă), 8 (Capcane, „peste prag”), 9 (Plan, „E timpul pentru…”)
- `parcele-44`: estimarea; profitul pe ani
- `desktop-36`: profitul estimat pe fișa parcelei
- `financiar-38`: raportul anual (4 pagini în loc de 5)
- `operator-partial`: 3 (tratament din plan)

Bănuiala e trecerea anului, dar cauza s-a văzut doar la „Acasă”. Nu o lua de bună.

## Fluxul

1. Diagnosticul în `docs/redesign/plan-55.md`, pe branch-ul `redesign/55` (din `origin/main`), push și te oprești. La final, întrebări numerotate, fiecare cu recomandarea ta.
2. După aprobare: reparațiile pe `redesign/55`, commit și push pe secțiuni, fără merge și fără PR. O migrare, dacă nu se poate altfel, se scrie „NEAPLICATĂ la scriere” și nu se aplică.
3. Raportul `docs/redesign/raport-55.md`, care începe cu o pagină scurtă pentru Andrei.

## §1 Diagnosticul

Un tabel cu un rând pe test: ce așteaptă, ce a primit, cauza dovedită (fișier și linie), verdictul:

- **aplicația**: fermierul vede în ianuarie ceva greșit sau gol;
- **demo-ul**: datele de probă nu se potrivesc cu data de azi;
- **testul**: aplicația și demo-ul sunt bune, testul presupune alt sezon.

Dovada: rulează cu ceasul mutat (octombrie 2026, ianuarie, martie și iulie 2027), nu doar din citirea codului. Mută tot ce contează: serverul, browserul și datele demo-ului; spune ce ia data din bază (`current_date`, `now()`) și nu se poate muta. Un test poate avea două cauze.

## §2 Ce vede un fermier în ianuarie

Pentru o fermă cu date doar din 2026 și nimic în 2027, verifică: Acasă, Rapoarte, Raportul anual și PDF-ul, registrul, profitul pe parcele, fișa parcelei (estimarea, „Anii”), Planul, Capcanele, Stocurile, Materialul săditor (sezonul trece peste An Nou).

- Datele din 2026 trebuie să se găsească ușor, iar un an gol să spună că e gol, nu să arate zerouri ca rezultat.
- Stocul, banii de încasat, comenzile de butași și pauzele de tratament nu se pierd și nu se resetează la 1 ianuarie.
- Ce e greșit intră în plan, cu reparația propusă. Ce ține de gust devine întrebare, nu schimbare.

## §3 Reparațiile

- Greșelile din aplicație se repară la cauză, cu test unitar pe dată fixă.
- Demo-ul trebuie să arate bine în orice lună: datele lui vin față de ziua de azi. Nu modifica demo-urile existente.
- Testele nu mai depind de ziua rulării. Nu slăbi, nu sări și nu șterge un test ca să treacă.

## Verificări

`npm run check:critical`, `npm run check:kit`, `npm run build`, `npm run test:e2e:smoke` întreg pe build-ul final. Scrii exact ce a trecut, ce s-a sărit și ce a picat.

## Reguli

- Local folosești baza de producție: scrii doar în demo-uri noi. Fără conturi noi.
- Ferma lui Andrei se poate doar citi. Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.
- Nu comiți `public/sw.js`, nu folosești `git commit -a` sau `git add -A`, nu citești `.env*`, nu cauți chei, nu slăbești `.claude/settings.json`, nu apelezi cronurile.
- AI-ul rămâne doar pentru `FERME_AI`.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
