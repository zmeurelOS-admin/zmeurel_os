Model: Opus 5.5 · Effort: high

# Prompt 48 — Operatorul citește doar ce îi trebuie: recoltările, tratamentele aplicate, setările fermei, produsele, stocul

## Context

Caietul Fermei (`caietulfermei.ro`). Producția = `main` (`cbcfe96`, promptul 45). Migrările promptului 46 sunt aplicate: operatorul citește tabelele modulelor lui prin `operator_can_read('<modul>')`, iar ecranele care au nevoie de tabelul altui modul îl citesc prin drumul minim (`citesteDupaDrepturi`, `src/lib/supabase/drum-minim.ts`, ales după drepturi). Asociația e pe pauză (promptul 47): nu adăuga nimic pentru ea.

Citește `CLAUDE.md` (drepturile operatorilor, „Operatorul citește doar ce i s-a dat”, regula din 42 pentru politici, „Banii doar proprietarul”, Magazia), `docs/redesign/raport-46.md` (secțiunea „Pentru un prompt separat”), `docs/redesign/plan-46.md`, migrările `20261213200000` … `20261213240000` și anulările lor, `e2e/smoke/rls-proba-46.spec.ts`, `e2e/smoke/operator-partial.spec.ts`, `src/lib/farm-members/access.ts`.

Versiunile tale de migrare: `20261217100000` … `20261217199999`. Politicile noi sau modificate folosesc forma `(select public.current_tenant_id())` / `(select public.operator_can_read('…'))` (`politici-noi.test.ts` trebuie să treacă).

### Ce e azi în producție (citit 14.12.2026)

Toate politicile de citire de mai jos sunt doar `tenant_id = (select current_tenant_id())`: **orice operator activ citește tot**, indiferent de module. Scrierile sunt deja bune.

| Tabelul | Citirea azi | Scrierea azi | Ce e sensibil |
|---|---|---|---|
| `recoltari` | toată ferma | Recoltări (write), ștergerea proprietarul | culegătorul, tariful, plata pe zi |
| `aplicari_tratament`, `aplicari_tratament_produse` | toată ferma | Tratamente (write), ștergerea proprietarul | puțin (pauza față de cules) |
| `tenant_settings` | toată ferma | doar proprietarul | prețurile standard, pragurile de preț, locația fermei |
| `produse` | toată ferma | Produse (write) | `pret_unitar`, `association_price` |
| `ajustari_stoc` | toată ferma | prin RPC | cantități, motivele pierderilor |
| `miscari_stoc` | toată ferma | doar proprietarul | cantități |
| `stock_reservations` | toată ferma | Comenzi (write) | cantități, legătura cu comenzile |

În plus, pe `produse` există politica `association_members_read_products` (rolul `public`): orice membru al unei asociații citește produsele **tuturor** fermelor, cu prețuri. Nu o schimba; spune în plan ce propui (Asociația e pe pauză, decizia o iau eu).

## Fluxul (obligatoriu)

1. **Întâi planul** în `docs/redesign/plan-48.md`: harta (mai jos), migrările (SQL complet, cu garda de amprente ca în 46), anulările, ce se schimbă în aplicație, teste, riscuri, întrebări numerotate cu recomandare. Commit doar cu planul pe `redesign/48` (din `origin/main`), push și **oprește-te**.
2. După aprobare: implementezi pe `redesign/48`, commit + push pe secțiuni, **fără merge în `main`**.
3. Raport `docs/redesign/raport-48.md`, cu proba „înainte” și coloana „după” (ce verifică testul).

## §1 Harta (audit întâi, doar citire)

Pentru fiecare tabel din listă: **cine îl citește în aplicație** (fiecare fișier din `src/` care face `from('<tabel>')`, fiecare RPC / vedere / trigger / funcție `security definer` care îl citește, rutele API, cronurile), pentru ce modul și ce coloane folosește. Apoi:

- cine trebuie să citească **rândul întreg** (recomandare: proprietarul + operatorul cu drept pe modulul tabelului);
- cine are nevoie doar de o parte (alt modul) → drum minim (funcție `security definer` cu verificarea modulului și doar coloanele necesare, prin `citesteDupaDrepturi`), sau RPC-ul existent, sau citire întreagă cu motiv scris;
- ce funcții `security definer` existente îl citesc și nu sunt atinse de politici (stocul: `get_sellable_cal1_stock_summary`, `stoc_cal1_pe_cultura`, Magazia, manopera, registrul, raportul anual, profitul pe parcele) — confirmă că rezultatul lor nu se schimbă pentru nimeni.

Propunerile mele, de confirmat sau de contrazis cu argumente din cod:

- **`recoltari`**: rândul întreg la proprietar și la operatorul cu „Citește” / „Scrie” pe Recoltări sau pe Culegători (plata culegătorilor). Tratamentele (pauza față de cules), Parcele (kg pe parcelă, progresul estimării) și Acasă primesc doar ce le trebuie (data, parcela, cultura, kg), **fără culegător, tarif și bani**.
- **`aplicari_tratament*`**: rândul întreg la proprietar și la Tratamente. Recoltări și Parcele primesc doar pauza (parcela, data aplicării, zilele de pauză / ziua de la care se poate culege, numele produsului).
- **`tenant_settings`**: rândul întreg doar la proprietar. Operatorul primește prin funcție doar ce folosește ecranul lui (de ex. `prag_capcane` la Tratamente, perioada / extrasezonul pentru Acasă, locația doar unde e nevoie pentru Livrări). **Prețurile standard și pragurile de preț**: spune unde le folosește un operator (comanda nouă la operatorul cu „Scrie” pe Comenzi?) și propune: le primește, le primește doar Comenzi, sau nu le primește.
- **`produse`**: rândul întreg la proprietar și la Produse. Comenzi / Livrări / stocul primesc produsul fără câmpuri inutile; prețul doar unde comanda îl cere, cu aceeași regulă ca la `tenant_settings`.
- **`ajustari_stoc`, `miscari_stoc`, `stock_reservations`**: cine vede pagina Stocuri azi (ce modul)? Recomandare: rândul întreg doar la proprietar și la modulul care deschide Stocuri; cifrele de stoc pentru ceilalți rămân prin RPC-urile `security definer`. Rezervările: Comenzi / Livrări doar dacă aplicația le citește direct.

Pentru fiecare tabel spune cum arată ecranele operatorului cu „Nu” pe modulul lui, înainte și după.

## §2 Migrările

- `alter policy` pe politicile `*_select`, nu `drop` / `create`; garda de dinainte (amprentele de azi) și de după, ca în 46; idempotente; `lock_timeout`.
- Funcțiile minime: `security definer`, `search_path` fix, verificarea fermei și a modulului înăuntru, `revoke … from public, anon`, `grant … to authenticated, service_role`; filtrele aplicației se repetă pe rezultat, ca în 46.
- O anulare pentru fiecare migrare, în `docs/redesign/rls/anulare-48-*.sql`, probată local (politicile ies exact ca azi).
- **Nu le aplici.** Scrie „NEAPLICATĂ la scriere”. Le aplic eu după verificare.

## §3 Aplicația

- Ecranele care citesc aceste tabele pentru alt modul trec pe drumul minim, cu drumul ales **după drepturi** (`getDrepturiSesiune`), niciodată după „lista a venit goală”. Proprietarul și operatorul cu drept nu observă nicio schimbare.
- Aplicația merge la fel **înainte și după** migrări (fără funcții: se citește tabelul, ca azi; altă eroare se arată).
- Nu schimba ce vede operatorul cu drept pe modul. Nu adăuga ecrane noi.
- Actualizează `CLAUDE.md` (secțiunea din 46) cu tabelele noi și funcțiile minime.

## §4 Proba

- Extinde `rls-proba-46` sau fă `rls-proba-48` (`RLS_PROBA=48-inainte|48-dupa`), pe aceiași patru operatori ca în 46 (A: „Scrie” pe Comenzi și Tratamente, „Citește” pe Recoltări; op. Recoltări; op. Tratamente; op. Produse) plus un operator cu „Scrie” doar pe Culegători. Pentru fiecare tabel: câte rânduri și ce coloane vede fiecare, cifră cu cifră față de proprietar.
- Stocul: răspunsul RPC-urilor de stoc la fiecare operator = al proprietarului, înainte și după, ca în 46.
- Cap-coadă din aplicație, cu starea de după simulată în browser (ca `OPERATOR_SIMULAT=1`): op. Recoltări face o recoltare (cu pauza vizibilă), op. Tratamente face un tratament (cu pauza față de cules), operatorul A face o comandă cu prețul cerut. Simularea arată că aplicația nu întreabă niciun tabel închis.
- „Înainte” și „după” diferă **doar** în rândurile așteptate, listate în raport.

## Teste

- `npm run test:critical:unit`, `lint`, `typecheck`, `check:kit`, `check:brand`, `check:critical`, `build`.
- `npm run test:e2e:smoke` complet, `operator-partial`, `rls-proba-46` cu `RLS_PROBA=46-dupa` (trebuie să rămână `0 neașteptate`), proba nouă „înainte”, `incasare-server` (`INCASARE_SERVER=1`).
- Teste unitare pentru drumurile minime noi (proprietar, operator cu drept, operator fără drept, funcția lipsă, lista goală).

## Reguli

- Local și preview folosesc baza de **PRODUCȚIE** (`ilybohhdeplwcrbpblqw`). Scrieri doar în ferme demo noi, create de tine. **Nu atinge** ferma `99485d6b-f186-49db-a379-bb9a12d34968`.
- Migrări doar `alter policy` / funcții noi; **nu le aplici**. Fără `drop policy`, fără schimbări de coloane, fără date atinse.
- Asociația e pe pauză: nimic nou pentru ea.
- Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, apelarea cronurilor, citirea `.env*`, cheile secrete, pachete noi fără motiv scris în plan.
- Dacă te oprești la limita de utilizare, notează în raport ce e gata și ce rămâne, în ordine.

Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
