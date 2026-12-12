Model: Opus 5.5 · Effort: high

# Prompt 42 — RLS mai rapid (`(select current_tenant_id())`), funcțiile magazinului închise, `check:server-supabase-boundaries` verde

## Context

Caietul Fermei (`caietulfermei.ro`). Producția = `main` (`39fa7ae`, promptul 41). Citește `CLAUDE.md`, `docs/redesign/raport-39.md` (§3, banii doar la proprietar), `docs/redesign/raport-41.md`, `supabase/migrations/20261211100000_incasare_doar_proprietar.sql` (comentariul despre `deliver_shop_order_atomic`).

După tine urmează, pe rând, prompturile 43, 44 și 45. Versiunile tale de migrare: `20261213100000` … `20261213199999`.

Starea din producție (citită 12.12, doar SELECT):
- `pg_policies` în `public`: **301 politici pe 83 de tabele**. **197** cheamă `current_tenant_id()` direct, fără `(select …)`, deci funcția rulează **pe fiecare rând**, nu o dată pe interogare. 4 cheamă `auth.uid()` direct. 156 cheamă funcții ajutătoare (`operator_can_read('…')`, `operator_can_write('…')`, `is_tenant_owner…` etc.).
- Politicile din `storage.objects` (bucket-urile `bonuri`, `analize`, `capcane`) au aceeași formă.
- `deliver_shop_order_atomic(uuid, text)` și `deliver_shop_order_atomic_partial(…)` sunt `SECURITY DEFINER`, cu `EXECUTE` la `authenticated`: un operator cu „Scrie” pe Livrări le poate chema și ocolește regula „banii doar la proprietar” (promptul 39). Aplicația fermierului nu le mai cheamă (de verificat în tot `src/`, inclusiv magazinul `src/app/comanda/` și `src/app/api/shop/`).
- `npm run check:server-supabase-boundaries` pică și pe `main`.

## Fluxul (obligatoriu)

1. **Întâi planul** în `docs/redesign/plan-42.md`: pe secțiuni ce faci, fișiere, migrări (SQL complet sau generatorul + un extras), cum dovedești că nimic nu se schimbă la drepturi, riscuri, întrebări numerotate cu recomandare. Commit doar cu planul pe `redesign/42` (din `origin/main`), push și **oprește-te**.
2. După aprobare: implementezi pe `redesign/42`, commit + push pe secțiuni, **fără merge în `main`**.
3. Raport `docs/redesign/raport-42.md`.

## §1 RLS: funcțiile o dată pe interogare, nu pe rând

- Inventar (doar citire, din `pg_policies` + `pg_proc`): fiecare politică din `public` și `storage`, cu expresiile `qual` / `with_check`, ce funcții cheamă și ce argumente primesc.
- Pentru fiecare funcție chemată în politici spune dacă e sigur s-o învelești în `(select …)`: da, când rezultatul nu depinde de rândul curent (`current_tenant_id()`, `auth.uid()`, `operator_can_read('tratamente')` cu argument constant, `is_superadmin()` …); **nu**, când primește o coloană a rândului (ex. `user_can_access_tenant(tenant_id)`): acelea rămân cum sunt, cu motivul în plan. Verifică și volatilitatea (`provolatile`), `SECURITY DEFINER`, `search_path`.
- Migrarea: `alter policy … using (…) with check (…)` pe fiecare politică, **nu** `drop` / `create`, cu expresia identică în afară de învelire. Generează textul dintr-un script (`scripts/rls-inveleste.mjs`, doar citire din bază, scrie fișierul SQL), apoi citește fișierul; în migrare rămâne SQL-ul simplu, verificabil. Un singur fișier sau câteva pe grupe de tabele; spune în plan.
- **Dovada că drepturile nu se schimbă:** un script `scripts/rls-proba.ts` (doar citire) care, cu sesiunea unui proprietar demo, a unui operator demo cu drepturi parțiale și a unui utilizator din altă fermă demo, numără rândurile vizibile în fiecare tabel cu RLS și încearcă câte o inserare / modificare **doar în ferma demo creată de el** (fără commit acolo unde se poate, altfel în ferma demo nouă). Îl rulezi înainte (rezultatul în `docs/redesign/rls-proba-inainte.json`); după ce aplic eu migrarea îl rulez eu din nou și comparăm. Plus un test unitar care compară, pe fișierul de migrare, fiecare expresie nouă cu cea din producție fără `(select …)` (textul trebuie să fie același).
- Măsurătoare: `EXPLAIN (ANALYZE, BUFFERS)` pe 3–4 interogări grele din aplicație (lista de recoltări pe un sezon, vânzările, cheltuielile, Raportul anual) pe o fermă demo mare, înainte; după aplicare le repet eu. Numere în raport.
- Indexuri: listează (doar citire) tabelele cu RLS pe `tenant_id` fără index pe `tenant_id` (sau cu index compus care nu începe cu el). Propune indexurile lipsă, `create index if not exists`, fără `concurrently` în migrare dacă nu se poate; spune mărimea tabelelor.
- Politicile noi scrise de 43–45 trebuie să folosească forma învelită: adaugă regula în `CLAUDE.md` („Database Migrations”) și un test care pică la o politică nouă din `supabase/migrations/` cu `current_tenant_id()` / `auth.uid()` neînvelit (de la versiunea ta încolo).

## §2 Funcțiile magazinului închise pentru operator

- Citește din producție definițiile `deliver_shop_order_atomic` și `deliver_shop_order_atomic_partial` și toți cei care le cheamă în `src/` (fermier, magazin, livrator, cron). Raportează.
- Dacă nimic din aplicație nu le cheamă cu sesiunea unui utilizator: `revoke execute … from authenticated` (rămân la `service_role`). Dacă le cheamă ceva: verificare internă „doar proprietarul fermei” (ca `mark_comanda_incasata` din 39), corpul pornit de la cel din producție, liniile schimbate marcate `-- 42:`.
- Test unitar pe fișierele SQL: nicio migrare de după a ta nu redă `EXECUTE` la `authenticated` pe ele și pe `deliver_order_atomic`.

## §3 `check:server-supabase-boundaries`

- Rulează-l pe `main`, listează fiecare abatere și repar-o în cod (clientul greșit pe server / în browser, service role unde nu trebuie). **Nu** slăbi scriptul; o excepție nouă doar cu motiv scris, ca la `check:brand`.
- La final `npm run check:critical` trece întreg.

## Teste

- `npm run test:critical:unit`, `lint`, `typecheck`, `check:kit`, `check:brand`, `check:critical`, `build`.
- `npm run test:e2e:smoke` complet (telefon, desktop, densitate, `fise-39`, `financiar-40`, `financiar-41`); `incasare-server` (`INCASARE_SERVER=1`) obligatoriu, fiindcă §2 atinge livrarea.

## Reguli

- Local și preview folosesc baza de **PRODUCȚIE** (`ilybohhdeplwcrbpblqw`). Scrieri doar în ferme demo noi, create de tine. **Nu atinge** ferma `99485d6b-f186-49db-a379-bb9a12d34968`.
- Migrări doar `alter policy` / `create index if not exists` / `create or replace` cu aceeași semnătură / `revoke`; **nu le aplici**, le aplic eu după verificare.
- Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, apelarea cronurilor, cheile secrete, pachete noi fără motiv scris în plan.
- Dacă te oprești la limita de utilizare, notează în raport ce e gata și ce rămâne, în ordine.

Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
