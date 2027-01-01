Model: Opus 5.6 · Effort: high (planul) → Sonnet 5.6 · medium (implementarea, după aprobare)

# Promptul 54 — Ștergerile să curețe tot, ecranele grele să se deschidă repede

Caietul Fermei (`caietulfermei.ro`), repo `zmeurelOS-admin/zmeurel_os`, producția = `main`. Citește întâi `CLAUDE.md`, `docs/redesign/raport-52.md` și `raport-53.md`. Doar ce scrie aici: fără module noi, fără refaceri de ecrane, fără pachete noi. Asociația e pe pauză: nu adăuga nimic pentru ea.

## Fluxul

1. Planul în `docs/redesign/plan-54.md`, pe branch-ul `redesign/54` (din `origin/main`), push și te oprești. Scurt: cauza găsită, soluția, fișierele, SQL-ul complet, testele, riscurile. La final, întrebări numerotate, fiecare cu recomandarea ta.
2. După aprobare: implementezi pe `redesign/54`, commit și push pe secțiuni, fără merge și fără PR. Migrările le scrii marcate „NEAPLICATĂ la scriere” și nu le aplici.
3. Raportul `docs/redesign/raport-54.md`, care începe cu o pagină scurtă pentru Andrei.

## §1 Fișierele rămase după ștergere

Curățarea de noapte a demo-urilor șterge doar fișierele din `bonuri`. Fiecare demo are însă un fișier și în `legal-docs`, care rămâne după ce ferma dispare. Pe 1 ianuarie erau 38 rămase și alte 660 la demo-uri care urmează să fie șterse. La conturile reale e mai rău: Confidențialitatea recunoaște că pozele și actele nu dispar odată cu contul.

- Un singur ajutor comun care șterge fișierele unei ferme din toate bucketurile cu fișiere pe fermă. Găsește-le din cod și din politicile de stocare, cu forma drumului pentru fiecare; nu presupune că primul folder e mereu ferma.
- Îl folosesc: curățarea demo-urilor, „Șterge contul” și „Golește ferma”. La golirea fermei, hotărăște din ce șterge ea azi din bază ce fișiere nu mai au rost; ce rămâne în bază își păstrează fișierele.
- Ordinea și eșecurile: ferma să nu rămână pe jumătate, iar un fișier care nu se poate șterge se raportează și nu se pierde fără urmă. Explică în plan.
- Un om nu poate șterge niciodată fișierele altei ferme: verifică drumul înainte de ștergere, cu teste (`..`, prefix parțial, id gol).
- **Cele 38 rămase deja** nu le ștergi. Scrii un script care doar le numără și le listează; ștergerea o hotărăște Andrei. Fișierele din `producer-logos` și `producer-photos` pot avea altă formă de drum: nu le socoti rămase până nu dovedești.
- Textul din Confidențialitate se schimbă abia ca să spună ce face codul, cu `VERSIUNE_TERMENI`.

## §2 Conversațiile AI vechi

Andrei a hotărât pe 1 ianuarie 2027: conversațiile AI mai vechi de 90 de zile se șterg, inclusiv cele ale fermei lui (144 în total, 130 ale Zmeurel).

- Pornești pasul existent din `/api/cron/admin-metrics-daily` (`STERGE_CONVERSATIILE_AI`), cu comentariul, testul, `CLAUDE.md` și Confidențialitatea aduse la zi. Răspunsul cronului spune câte a șters.
- Testele dovedesc că șterge doar din `ai_conversations` și doar ce e mai vechi de 90 de zile.
- Aceasta e singura ștergere aprobată. O face cronul, după publicare. **Tu nu ștergi nimic și nu chemi cronul.**

## §3 Ecranele grele: Magazia, Capcanele, Analizele

La proba 53 s-au deschis în peste 3,5 secunde. În producție, `magazie_stoc()` durează în medie 300 ms, cu vârfuri de aproape 8 secunde, la tabele aproape goale, și a fost chemată de peste 6.000 de ori. `magazie_iesiri_aplicari()` are în medie 220 ms, iar citirea analizelor 116 ms.

- Măsoară întâi, pe un demo: câte cereri pleacă la fiecare ecran, în ce ordine, ce așteaptă după ce, ce se cere de două ori. Tabel înainte / după.
- Întrebări de lămurit: de ce costă atât funcțiile (verificările de drepturi, planul, triggerele, pornirea la rece), cine cheamă `magazie_stoc()` și de pe ce ecrane, dacă se poate cere o singură dată sau abia la deschiderea filei.
- Repară cauza, nu cu schelete mai frumoase. Cifrele, drepturile operatorului și regulile RLS rămân aceleași. O funcție SQL schimbată pornește de la corpul din producție, cu liniile marcate `-- 54:`, și se probează că dă exact același rezultat.
- Țintă: fiecare dintre cele trei ecrane utilizabil sub 2 secunde, pe build local, cu o singură pagină deschisă. Dacă nu se poate, spui ce te oprește.
- Aceeași măsurătoare, fără reparații mari, pentru Acasă, Comenzi și Recoltări: acolo intră omul zilnic.

## §4 Produsul și Actele fermei

Baza nu lasă un produs activ fără Actele fermei (`enforce_produse_requires_legal_docs`, md5 al `prosrc` în producție `567449e579b63f81303f09e9e636af6a`). Regula a fost făcută pentru magazinul asociației, care e pe pauză, iar fermierul nou nu înțelege de ce produsul lui e inactiv.

- Migrare: produsul activ nu mai cere actele; `association_listed = true` le cere în continuare. Nimic altceva nu se schimbă.
- Înainte, caută tot ce se bazează pe „activ înseamnă acte complete”: magazinul public, API-ul, rapoartele, politicile. Dacă un produs activ ar deveni vizibil public fără acte, oprești și spui în plan.
- Aplicația: după migrare, produsul culturii și cel scris de om se creează active; fără migrare, rămâne purtarea de acum. Produsele inactive existente nu le modifici; spui în raport câte sunt la fermele ne-demo.

## §5 Cifrele fără demo-uri

`tenant_metrics_daily` și panoul `/admin/analytics` numără și demo-urile, fiindcă `exclude_from_analytics` e `false` la toate cele ~660. Andrei vede 62 de ferme active într-o zi cu o singură fermă reală.

- Demo-urile și conturile `@example.test` nu se mai numără, nici în funcția SQL, nici în panou, cu aceeași regulă ca `esteEmailDemo`. Fără scrieri în `tenants`: regula se calculează la citire.
- `refresh_tenant_metrics_daily` pornește de la corpul din producție (md5 `0be591a63414852b288c23ac19c74ac9`), cu garda și drepturile neschimbate. Zilele deja scrise rămân.

## §6 Mărunțișuri

- `src/lib/masurare/__tests__/trimite.test.ts` caută „abc” într-un text cu un UUID la întâmplare și pică uneori (așa a picat `Check` pe 1 ianuarie). Folosește o valoare care nu poate apărea într-un UUID. Caută același tip de test în restul suitei.
- Cultura solarului la operatorul care citește parcelele prin `parcele_pentru_module()` nu se completează (rămasă din 53). Repari, cu migrare doar dacă nu se poate altfel.

## Verificări

`npm run check:critical`, `npm run check:kit`, `npm run build`, `npm run test:e2e:smoke` întreg pe build-ul final, `docs/redesign/ci/reluare-migrari.mjs`, probă PGlite pentru fiecare migrare. Ce pică se rulează din nou separat; scrii exact ce a trecut, ce s-a sărit și ce a picat. Nu slăbi și nu șterge un test ca să treacă.

## Reguli

- Local folosești baza de producție: scrii doar în demo-uri noi. Fără conturi noi.
- Nu comiți `public/sw.js`, nu folosești `git commit -a` sau `git add -A`, nu citești `.env*`, nu cauți chei, nu slăbești `.claude/settings.json`, nu apelezi cronurile.
- AI-ul rămâne doar pentru `FERME_AI`.
- Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
