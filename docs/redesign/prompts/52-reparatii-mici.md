Model: Opus 5.5 · Effort: high (planul) → Sonnet 5.5 · medium (implementarea, după aprobare)

# Promptul 52 — Reparații mici înainte de fermierii invitați

Caietul Fermei (`caietulfermei.ro`), repo `zmeurelOS-admin/zmeurel_os`, producția = `main`. Citește întâi `CLAUDE.md`, `docs/redesign/raport-50.md` și `raport-51.md`. Asociația e pe pauză: nu adăuga nimic pentru ea. Doar ce scrie aici: fără refaceri și fără pachete noi.

## Fluxul

1. Planul în `docs/redesign/plan-52.md`, pe branch-ul `redesign/52` (din `origin/main`), push și te oprești. Scurt: pe secțiuni, fișierele, SQL-ul complet, testele, riscurile. La final, întrebări numerotate, fiecare cu recomandarea ta.
2. După aprobare: implementezi pe `redesign/52`, commit și push pe secțiuni, fără merge și fără PR. Migrarea o scrii marcată „NEAPLICATĂ la scriere”; nu o aplici.
3. Raportul `docs/redesign/raport-52.md`: ce s-a făcut, commit-uri, teste, ce n-ai putut proba.

## §1 Capturile de pe prima pagină

Capturile din `public/landing/captura-*.webp` (făcute cu `scripts/landing-capturi.mjs`, dintr-un demo) arată iarna („Începem extrasezonul?”, −1°, vânt 93 km/h) și banda „Ești în modul demo. Datele vor fi șterse”. Un fermier venit din reclamă poate crede că i se șterg datele.

- Refă toate cele șase, la aceleași mărimi și nume, ca într-o zi de iulie, în plin cules: recoltări, comenzi, stoc și lucrări de sezon, vreme de vară. Zi, nu noapte.
- Fără banda de demo, bannerul de notificări, „Primii pași” sau alte mesaje trecătoare. Le ascunzi **doar în script**, nu în aplicație.
- Datele rămân ale unui demo nou, niciodată ale unei ferme reale. Scriptul spune la început ce simulează.
- Serverul și baza merg cu data de azi, deci ceasul browserului singur nu ajunge. Propune în plan cum obții ziua de vară fără să schimbi aplicația sau date din afara demo-ului (de exemplu ceasul din Playwright plus răspunsuri mutate în timp, doar în browser) și ce cifre ar putea ieși nepotrivite.
- Textul „Capturi din aplicație, dintr-o fermă demo.” rămâne.
- În raport pui cele șase capturi, ca să le văd înainte de publicare.

## §2 Cronul metricilor

`/api/cron/admin-metrics-daily` pică în fiecare noapte cu `FORBIDDEN`: `refresh_tenant_metrics_daily(date)` cere `auth.uid()` de superadmin, iar cronul vine cu service role. În producție funcția are `EXECUTE` doar pentru `service_role`, deci nici apelul din `src/components/admin/AnalyticsDashboard.tsx`, făcut cu sesiunea omului, nu poate merge. Ultima zi scrisă în `tenant_metrics_daily` e 16 iunie 2026.

- Migrare care schimbă doar garda: trec `service_role` și superadminul, oricine altcineva primește `FORBIDDEN`. Pornești de la corpul din producție (md5 al `prosrc`: `781c767f9c1a759770671a81378dc03e`); dacă ultima migrare din repo diferă, spune în plan. Liniile schimbate se marchează `-- 52:`. Drepturile rămân doar `service_role`.
- Apelul din `AnalyticsDashboard.tsx`: mută-l pe un drum care merge, după verificarea de superadmin, sau scoate-l dacă ajunge cronul. Recomandă în plan.
- Pașii cronului sunt independenți: o eroare la metrici nu oprește curățările și invers; fiecare eroare se raportează cu pasul ei; răspunsul rămâne 500 dacă a picat vreunul.
- Zilele lipsă din iunie până azi **nu** se completează.
- **Conversațiile AI:** azi sunt 159, toate mai vechi de 90 de zile (martie–aprilie 2026), din care 130 ale fermei Zmeurel. Când cronul își revine, ștergerea lor pornește singură în prima noapte. Hotărârea e a lui Andrei. Până o dă, pasul acesta **nu șterge**: îl lași oprit explicit în cod, cu motivul, și întrebi în plan. Corectează și `CLAUDE.md`, care spune că ștergerea merge.

## §3 Verificările din GitHub

Pe `main` pică:

- **`Check`**, uneori: `tsc --noEmit` rămâne fără memorie (în jur de 2 GB, `exit code 134`), pe Node 20. Dă-i memorie destulă și urcă Node la versiunea folosită de Vercel sau spune de ce nu; acțiunile vechi avertizează și ele despre Node 20.
- **`RLS Tenant Isolation Tests`** și **`E2E Checkout Tests`**, mereu: `supabase start` reia migrările pe o bază goală și se oprește la `20260622104101_add_comenzi_evada_plaisir_16iun.sql`, care scrie rânduri pentru ferma Zmeurel, inexistentă acolo (`23503`).
  - Migrările de date (corecturi pe rândurile unei ferme) trebuie să nu facă nimic când ferma lipsește. Caută-le pe toate, nu doar pe prima.
  - Sunt aplicate deja în producție: schimbi doar fișierul, cu o gardă, fără să-i schimbi numele, versiunea sau efectul acolo unde ferma există. **Nu se rulează din nou în producție.**
  - După ele pot apărea alte opriri. Du lanțul până la capăt, dacă ai Docker local; altfel pe branch, prin rulările din GitHub (vezi întâi dacă pornesc; dacă nu, propune în plan un declanșator manual). Dacă după trei opriri diferite tot nu merge, te oprești și scrii ce ai găsit.
  - Dacă testele RLS pornesc și pică din motive reale de izolare între ferme, **asta e prioritatea**: scrii în raport ce tabel și ce rol, fără să slăbești testul.
  - `E2E Checkout Tests` probează magazinul asociației, care e pe pauză. Recomandă în plan: rulare doar la cerere sau rămâne la fiecare push.

## §4 Teste care pică din cauza datei sau a migrărilor aplicate

- `operator-partial` 6: greșeala de dată care apare pe 30–31 decembrie. Repari testul; dacă greșeala e în aplicație, spui.
- `parcele-44` „fără migrare”: migrarea 44 e aplicată în producție, testul nu mai are ce proba. Scoate-l sau leagă-l de simulare.

## §5 Nota despre Google în browserul din Facebook

La „Cont nou” deschis din Facebook, nota „Ca să intri cu Google, deschide pagina în Chrome sau Safari.” atrage atenția mai mult decât emailul, deși în Facebook omul nu poate folosi Google. O faci text ajutător, sub butonul principal, fără casetă. Condiția în care apare nu se schimbă.

## Verificări

`npm run check:critical`, `npm run build`, `npm run test:e2e:smoke` pe build-ul nou (ce pică se rulează din nou separat și se scrie), proba locală a migrării cu PGlite, ca la 49 și 50: `service_role` trece, superadminul trece, un cont obișnuit și `anon` nu.

## Reguli

- Nu comiți `public/sw.js`, nu folosești `git commit -a`, nu citești `.env*`, nu cauți chei, nu slăbești `.claude/settings.json`, nu apelezi cronurile în producție.
- Local folosești baza de producție: scrii doar într-un demo nou.
- Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
