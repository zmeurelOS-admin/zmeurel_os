Model: Opus 5.5 · Effort: high

# Prompt 45 — Factura din poză → Magazia și asistentul cu mai multe înregistrări dintr-o frază

## Context

Caietul Fermei (`caietulfermei.ro`). Producția = `main` (`39fa7ae`, promptul 41). Citește `CLAUDE.md` (în special „Magazia”, „AI Chat Widget”, „Din mesaj”, idempotența, drepturile operatorilor), `docs/ai-chat-widget.md`, `src/lib/ai/paste-to-x-handler-factory.ts`, `src/app/api/chat/`, `src/app/api/paste-to-*/`, `src/lib/bonuri/`, `src/lib/magazie/`, `src/components/magazie/` („+ Am cumpărat”), `docs/redesign/raport-28-magazia.md`, `docs/redesign/raport-poza-bon.md`.

Prompturile 42, 43 și 44 sunt înaintea ta: pornește de pe `origin/main` de atunci. Versiunile tale de migrare: `20261216100000` … `20261216199999`. Politicile RLS noi folosesc forma `(select public.current_tenant_id())` (regula din 42). Dacă 43 a adăugat `document_tip` / `document_nr` (verifici prin `schema-features`), le completezi; altfel le sari.

**Regula de bază pentru amândouă:** AI-ul **nu scrie nimic** în bază. Propune; omul vede fiecare rând, îl corectează sau îl scoate, și apasă „Salvează”. Salvarea trece prin drumurile existente (aceleași RPC-uri / query-uri, aceleași chei `client_sync_id`, aceleași drepturi).

## Fluxul (obligatoriu)

1. **Întâi planul** în `docs/redesign/plan-45.md`: pe secțiuni ce faci, schema răspunsului AI (Zod), ce date pleacă la model, limitele de cost, ecranele (telefon + desktop), migrarea (dacă e), teste, riscuri, întrebări numerotate cu recomandare. Commit doar cu planul pe `redesign/45` (din `origin/main`), push și **oprește-te**.
2. După aprobare: implementezi pe `redesign/45`, commit + push pe secțiuni, **fără merge în `main`**.
3. Raport `docs/redesign/raport-45.md` cu capturi (telefon 360, desktop 1440 × 900) și 5 exemple reale de frază / poză → propunere.

## §1 Factura / bonul din poză → Magazia (și cheltuiala)

- Intrare: în Magazia „+ Am cumpărat” → „Din poză”, și în Cheltuieli „+ Poză bon” → „Completează din poză”. Poza se micșorează ca la bonuri (`prepareBonImage`), apoi o rută nouă (`/api/factura-din-poza`) o trimite la Gemini (modelul din `AI_GEMINI_MODEL`, ieșire structurată).
- Ce se extrage: furnizorul, data, felul și numărul documentului, rândurile (denumire, cantitate, unitate, preț unitar, total), totalul. Fără date de-ale fermei trimise la model în afara pozei.
- **Potrivirea cu produsele** se face local, nu în model: funcție pură (normalizare de diacritice, prescurtări, mărimi „1 L”, „5 kg”) peste `magazie_produse` + catalogul `produse_fitosanitare`, cu încredere; sub prag: „Alege produsul” sau „Produs nou”. Unitatea pe stocul produsului (ml → l, g → kg, ambalaje „5 × 1 L”).
- Ecranul de verificare: fiecare rând cu produsul potrivit, cantitatea în unitatea stocului, prețul; totalul citit față de suma rândurilor (avertisment la diferență); categoria cheltuielii (Tratamente / Îngrășăminte / altele, după produs); bifa „Trece și la cheltuieli” (implicit pornită pentru proprietar). Salvare: intrările în Magazie + cheltuiala (o cheltuială pe categorie sau una singură — întrebare în plan), poza în `bonuri/<tenant>/…`, chei derivate din cheia formularului (`cheieDerivata`), fără dublare la reîncercare.
- Drepturi: proprietarul tot; operatorul cu „Scrie” pe Tratamente doar intrările, **fără prețuri și fără cheltuială** (ca acum la Magazia). Limita AI: `check_and_log_ai_usage` cu `feature = 'factura_poza'`, mai strictă decât textul (spune cât). Erori: poza necitibilă, nu e factură, timeout → mesaj clar și „Completez de mână”.

## §2 Mai multe înregistrări dintr-o frază

- Exemple care trebuie să meargă: „azi Alex 40 kg, Paula 35 și Maria 28 la Maravilla”; „ieri am stropit parcela 2 cu Switch 1 kg/ha și am cumpărat 3 saci de îngrășământ cu 450 lei”; „am vândut 20 kg lui Ion cu 30 lei, a plătit cash, și 10 kg la poartă”. Și dictat (Web Speech, cum e acum).
- Unde: asistentul (chat) și „Din mesaj”. Rezultatul e o **listă de propuneri** pe tipuri (recoltare, tratament, cheltuială, vânzare / comandă, lucrare), fiecare cu câmpurile ei, parcela / culegătorul / clientul potrivite local cu ce există (sau „nou” / „alege”), câmpurile neclare marcate, nu ghicite.
- Ecranul: lista, fiecare rând deschide formularul lui obișnuit completat (fără ferestre peste `StepForm`; regula din `CLAUDE.md`), „Scoate”, apoi „Salvează toate (N)”. Fiecare salvare cu cheia ei (`client_sync_id` derivat din cheia listei și indexul), pe drumul existent (`create_recoltare_idempotent`, comenzile, tratamentele, cheltuielile); la o eroare, celelalte rămân salvate, rândul căzut rămâne cu eroarea și „Încearcă din nou”, fără dublare.
- Regulile casei rămân: tariful la recoltare („Ce tarif are X?”), prețul obligatoriu la vânzare, kg nu se inventează, banii doar proprietarul (operatorul nu primește propuneri pe module la care nu are „Scrie”; propunerea apare cu „Nu ai drept”, nu se salvează).
- Limita: aceeași ca „Din mesaj”; cât costă o frază în tokeni (estimare în raport). Nu mări `AI_CHAT_MAX_OUTPUT_TOKENS` global; răspunsul structurat are limita lui.

## §3 Ecranele și testele

- **Telefon:** kitul de telefon, ținte 48 / 56 px, camera prin `<input capture>`; **desktop:** panoul lateral, kitul de desktop, testul de densitate la 0.
- Teste unitare: potrivirea produselor (20+ denumiri reale de pe facturi agricole românești, inventate de tine ca exemple, cu diacritice și prescurtări), conversia unităților, despărțirea frazei în propuneri (cu răspunsuri AI simulate), cheile derivate, drepturile operatorului.
- `npm run test:critical:unit`, `lint`, `typecheck`, `check:kit`, `check:brand`, `build`, `npm run test:e2e:smoke` complet; un smoke nou cu răspunsul AI simulat (fără apel real): poză → 3 rânduri → salvare → Magazia arată stocul; frază → 3 recoltări salvate o singură dată la dublu click.

## Reguli

- Local și preview folosesc baza de **PRODUCȚIE** (`ilybohhdeplwcrbpblqw`). Scrieri doar în ferme demo noi. **Nu atinge** ferma `99485d6b-f186-49db-a379-bb9a12d34968`.
- Apelurile reale la Gemini doar pentru exemplele din raport (puține); testele folosesc răspunsuri simulate.
- Migrări doar aditive; **nu le aplici**. Fără chei secrete în cod; `GOOGLE_GENERATIVE_AI_API_KEY` din mediu.
- Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, apelarea cronurilor, pachete noi fără motiv scris în plan.
- Dacă te oprești la limita de utilizare, notează în raport ce e gata și ce rămâne, în ordine.

Dacă modificarea afectează arhitectura, actualizează incremental `CLAUDE.md` și `docs/ai-chat-widget.md` (doar secțiunile relevante).

Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
