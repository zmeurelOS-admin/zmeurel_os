Model: Opus 5.5 · Effort: high

# Prompt 38 — trecere completă prin desktop: nimic cu „feel de mobil”

## Context

Caietul Fermei (`caietulfermei.ro`). Producția = `main` (`aab0fdb`, promptul 37). Citește `CLAUDE.md`, `docs/redesign/tokens.md` (secțiunea „Desktop”), `docs/redesign/raport-37.md`, prototipul `docs/redesign/mockups/desktop-compact-prototip.html`.

Andrei, după 37: **„unele pagini încă au feel-ul de mobil, cu butoane mari etc.”** Raportul 37 a lăsat deja pe kitul de telefon: formularele din Setări, „De făcut azi” din Acasă, fișa unei aplicări de tratament, cardurile din fișa parcelei, pașii panoului de formular. Dar Andrei vede și altele. Vrem o trecere **completă și verificată automat** prin tot ce se poate deschide pe desktop.

**Regula:** pe desktop (≥ 1024 px) nu rămâne nimic la mărimea de telefon — nici pe pagini, nici în fișe, foi, dialoguri, panouri de formular, meniuri, stări goale, ecrane de reușită, pagini de setări, sub-pagini (fișa parcelei, planul întreg, fișa grupului de capcane, fișa produsului din magazie, raportul analizei, Echipa, Actele fermei, Contul tău, Notificări, Planul tău, Asociația, Admin). Telefonul (sub 1024 px) **nu se schimbă**.

## Fluxul (obligatoriu)

1. **Întâi inventarul + planul** în `docs/redesign/plan-38.md`:
   - Scrie **întâi testul automat de densitate** (§1) și rulează-l pe codul de acum, pe un demo nou, la 1440 × 900. Pune în plan **lista completă a încălcărilor găsite**, grupată pe ecran / fereastră, cu componenta vinovată (fișier) — aceasta e lista de lucru.
   - Plus ce găsești citind codul și nu prinde testul (ex. foi deschise doar dintr-o acțiune).
   - Pe fiecare grup: ce înlocuiești cu ce (componenta de desktop din `kit/desktop/` sau una nouă), riscuri, teste.
   - La final, întrebări numerotate cu recomandare.
   - Commit doar cu planul + testul (marcat `test.fixme` / „așteptat să pice”) pe `redesign/38` (din `origin/main`), push și **oprește-te**.
2. După aprobare: implementezi pe același branch, commit + push pe grupuri, **fără merge în `main`**.
3. La final: raport `docs/redesign/raport-38.md` cu: lista încălcărilor de la început → ce s-a reparat → ce a rămas (cu motiv), capturi la 1440 × 900 pentru **fiecare** ecran / fereastră reparată (înainte / după), 360 px ca dovadă pentru telefon.

## §1 Testul automat de densitate (paznicul)

`e2e/smoke/densitate-desktop.spec.ts`, la 1440 × 900 (și 1280 × 800), pe un demo nou:
- Deschide **toate** rutele de desktop din `src/lib/navigatie/meniu.ts` + sub-paginile (prima fișă din fiecare listă, `?id=` primul element, fișa parcelei, planul întreg, fișa capcanei, fișa produsului din magazie, raportul unei analize, Setări cu toate sub-paginile, Echipa, Actele fermei, Contul, Notificări, Planul tău, Asociația dacă e vizibilă).
- Deschide **fiecare fereastră** pornită din acțiunea principală a paginii și din acțiunile fișei (formularul nou, editarea, „Încasează”, „Mută”, „Marchează livrată”, „Stadiul”, „Verifică acum”, „Am cumpărat”, filtrele, meniul „⋯”, selectorul de sezon), apoi o închide fără salvare (Esc).
- Pe fiecare ecran / fereastră, în zona de conținut (nu bannerul demo), pică dacă găsește:
  - un buton / link-buton / câmp / select / filă vizibil(ă) cu **înălțimea > 36 px** (excepții explicite: zona de tastare a unui `textarea`, graficele);
  - text de interfață (butoane, etichete, rânduri de listă, celule) cu **font-size > 15 px**, în afara titlului paginii (18), titlului fișei (20), cifrelor din bandă (15) și a cifrelor mari din tablouri (listă scurtă de excepții, fiecare cu selector și motiv);
  - un element din kitul de telefon randat pe desktop: clasele `h-touch`, `h-touch-lg`, `text-[17px]`, `min-h-touch` etc., `NumericKeypad`, `BottomSheet` în forma de foaie de jos (pe desktop trebuie să fie dialog / panou), `StatTile` / `ActionCard` / `ListRow` / `Tile` mari (un atribut `data-kit="telefon"` pe componentele de telefon, pus de tine, ca testul să le poată găsi).
  - padding de card > 16 px sau un rând de listă > 72 px.
- Raportul testului: pe fiecare încălcare — ruta, fereastra, selectorul, mărimea găsită. Testul **pică** la orice încălcare care nu e în lista de excepții (fișier separat, fiecare excepție cu motiv).
- Testul intră în `test:e2e:smoke` și rămâne ca paznic pentru prompturile următoare.

## §2 Reparațiile

Pe toată lista din §1 + citirea codului. Cel puțin:
- **Panoul de formular pe desktop** (toate formularele, inclusiv cele pe pași: recoltarea pe culegători, comanda de butași, tratamentul din plan, analiza nouă, montarea capcanelor, setările fermei): câmpuri, alegeri (plăci → butoane-segment compacte sau select), butoane, notițe, ecranul de reușită — toate pe densitatea de desktop. Tastatura numerică din aplicație nu apare pe desktop (câmp normal cu tastatura fizică). Pașii rămân pași dacă logica o cere, dar arată compact.
- **Foi și dialoguri** deschise din acțiuni (`BottomSheet` pe desktop = dialog centrat sau panou lateral compact; conținutul lor pe componente de desktop).
- **Setări** (toate sub-paginile): formulare pe două coloane, câmpuri 32 px, comutatoare compacte, rânduri de setare ~44–48 px.
- **Acasă**: „De făcut azi”, „Primii pași”, cardurile de extrasezon, vremea, memento-urile — compacte.
- **Fișe**: fișa aplicării de tratament, cardurile din fișa parcelei (stadiul, jurnalul, sezonul pe lăstari, analiza), fișa capcanei, a produsului, a analizei, a clientului, a culegătorului — pe `GrilaDetalii` / `CasetaFisa` / `TabelMic`.
- **Stări goale, încărcare, erori** pe desktop: compacte (fără ilustrații de telefon la mărime mare).
- Asociația și Admin: cel puțin carcasa și controalele pe densitatea de desktop (spune în plan ce rămâne).
- Aceeași logică, aceleași date, aceleași validări — doar aspectul. Nicio logică de formular dublată; dacă o componentă trebuie să arate diferit pe desktop, varianta de desktop stă în `kit/desktop/` și se alege la randare (regula din 35: componentele de desktop nu se randează sub 1024 px).

## §3 Din raportul 37, rămase

- La Comenzi și Vânzări, „Încasează” doar la proprietar (azi și operatorul cu „Scrie” poate). Întrebare în plan, cu recomandare (recomandarea mea: doar proprietarul, ca regula „banii doar proprietarul”).
- Tabelul `vanzari_butasi_plati`: `authenticated` are `INSERT/UPDATE/DELETE` din privilegiile implicite (RLS le blochează, fiindcă există doar politica de select). Migrare mică: `revoke insert, update, delete on public.vanzari_butasi_plati from authenticated;` — nu o aplici tu.

## Teste

- §1 trece pe codul final la 1280 × 800 și 1440 × 900, fără excepții în afara listei motivate.
- „Text în chenar” la 1280 / 1440 / 1920, testele de desktop 35 / 36 / 37 trec (actualizate doar unde s-a schimbat aspectul).
- Telefonul: smoke (19), `inapoi-foi`, `text-in-chenar` la 360 trec neschimbate; capturile de la 360 arată la fel ca în 37.

## Reguli

- Local și preview folosesc baza de **PRODUCȚIE** (`ilybohhdeplwcrbpblqw`). Scrieri doar în ferme demo. Nu atinge ferma reală `99485d6b-f186-49db-a379-bb9a12d34968`.
- Migrări doar cea de la §3, în `supabase/migrations/`, **nu le aplica tu**.
- Tokenii canonici, zi și noapte, `check:kit` și `check:brand` trec.
- Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, apelarea cronurilor, cheile secrete, pachete noi fără motiv scris în plan.
- Înainte de fiecare push: `npm run test:critical:unit`, `npm run lint`, `npm run typecheck`, `npm run check:kit`, `npm run check:brand`, `npm run build`. La final `npm run test:e2e:smoke` + testele noi.
- Dacă te oprești la limita de utilizare, notează în raport ce e gata și ce rămâne, în ordine.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
