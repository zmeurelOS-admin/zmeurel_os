Model: Opus 5.5 · Effort: high

# Prompt 39 — fișele de desktop pe forma tabelară, carcasa compactă, „Încasează” doar la proprietar și pe server

## Context

Caietul Fermei (`caietulfermei.ro`). Producția = `main` (`8696f6f`, promptul 38). Citește `CLAUDE.md`, `docs/redesign/tokens.md` („Desktop”), `docs/redesign/raport-37.md`, `docs/redesign/raport-38.md` (secțiunea 6, „Ce rămâne”), prototipul `docs/redesign/mockups/desktop-compact-prototip.html`.

Ce a rămas din 38 și intră aici:
1. Fișele de desktop ale aplicării de tratament, grupului de capcane, produsului din magazie, analizei și parcelei folosesc tot `SummaryList` / `ListRow` / `StatHero` (micșorate), nu forma din prototip (`GrilaDetalii` + `CasetaFisa` + `TabelMic`).
2. Bannerul demo și subsolul barei laterale („Cont demo”, „Scrie-mi o problemă…”, „Planul tău”) sunt mai mari decât restul pe desktop.
3. „Încasează” la Comenzi și Vânzări e ascuns operatorului doar în interfață; RPC-urile acceptă și operatorul.
4. Asociația și Admin nu au fost verificate vizual.

Telefonul (sub 1024 px) **nu se schimbă**. Testul de densitate (`e2e/smoke/densitate-desktop.spec.ts`) trebuie să rămână la 0.

## Fluxul (obligatoriu)

1. **Întâi planul** în `docs/redesign/plan-39.md`: pe fiecare secțiune ce faci, fișiere, componente, migrări (SQL complet), teste, riscuri; la §3 **harta completă** a celor care pot încasa azi (proprietar, operator cu „Scrie”, livratorul cu token, „La poartă”, pasul de livrare cu „Încasat / Neîncasat”) și ce se schimbă pentru fiecare. La final, întrebări numerotate cu recomandare. Commit doar cu planul pe `redesign/39` (din `origin/main`), push și **oprește-te**.
2. După aprobare: implementezi pe același branch, commit + push pe secțiuni, **fără merge în `main`**.
3. Raport `docs/redesign/raport-39.md` cu capturi înainte / după la 1440 × 900 pentru fiecare fișă și pentru carcasă, 360 px ca dovadă pentru telefon.

## §1 Fișele pe forma din prototip

Pentru fiecare: capul (`AntetFisa`: nume, stare, context, acțiunile principale + „⋯”), apoi `GrilaDetalii` (2–3 coloane), apoi casete (`CasetaFisa`) cu `TabelMic` / istoric / notă. O înregistrare obișnuită încape fără derulare la 1440 × 900.
- **Aplicarea de tratament:** grila (data, tipul, metoda, parcelele, stadiul, apa la ha, pauza până la cules, cine); tabelul produselor (produs · doza · cantitatea folosită · din magazie / rămas); casetele „Pauza și maximul pe sezon”, „Din plan” (dacă e cazul), nota.
- **Grupul de capcane:** grila (parcela, tipul, bucăți, montat pe, următoarea verificare, schimbul atractantului, pragul); graficul pe săptămâni (rămâne); tabelul verificărilor (data · capturi · pe capcană · peste prag); tabelul tratamentelor parcelei din perioadă.
- **Produsul din magazie:** grila (stocul, unitatea, pragul „pe terminate”, ultima intrare, ultima ieșire; prețul / valoarea doar la proprietar); tabelul mișcărilor (data · tip · cantitate · legat de aplicare / cumpărare); acțiunile „Am cumpărat”, „Corecție”, „Schimbă pragul”.
- **Analiza:** grila (data prelevării, laboratorul, parcelele, verdictul, buletinul, raportul public activ); tabelul substanțelor (substanță · găsit · LMR · stare); casetele istoric și raportul public.
- **Parcela:** grila (cultura, soiul, plante, suprafață, stadiul acum pe lăstari, modul lăstarilor, data culesului, recoltat anul acesta, kg/plantă, profitul estimat — doar proprietar); casetele „Sezonul pe lăstari”, „Jurnal” (`TabelMic`: data · ce · detalii), „Recolta pe săptămâni”, „Analiza sezonului”.
- Aceeași logică și aceleași date ca azi; fără interogări noi decât dacă lipsesc câmpuri (spune în plan).

## §2 Carcasa de desktop compactă

- **Bannerul demo** pe desktop: o bandă de 32 px, text 13 px, butonul „Creează-ți ferma” `d`, „×” `d-icon`.
- **Subsolul barei laterale:** „Planul tău”, „Setări”, „Scrie-mi o problemă…”, contul — rânduri de 32 px, text 13.5 px, avatar 24 px, ca restul barei.
- Orice alt element din carcasă (clopoțelul, căutarea, banda de instalare dacă apare pe desktop) verificat cu aceeași regulă.
- Extinde testul de densitate să măsoare și bara laterală și bannerul (azi măsoară doar `main` și ferestrele).

## §3 „Încasează” doar la proprietar, și pe server

- Regula: **banii doar proprietarul** (decizia lui Andrei). Azi la Comenzi și Vânzări încasarea e ascunsă operatorului doar în interfață; `mark_comanda_incasata`, `adauga_plata_vanzare` (și orice altă cale de încasare găsită) acceptă și operatorul cu „Scrie”.
- În plan: harta completă (cine poate încasa azi, pe ce cale: RPC, update direct pe tabel prin RLS, livratorul cu token, „La poartă” livrată pe loc, pasul de livrare cu „Încasat / Neîncasat”). **Atenție:** livratorul și operatorul care livrează marchează azi „Încasat” la livrare — decide în plan, cu recomandare, dacă la livrare încasarea rămâne permisă (banii primiți de livrator la ușă) sau se înregistrează doar „Livrat”, iar proprietarul confirmă încasarea. Nu strica fluxul livratorului.
- Migrare aditivă: `create or replace` pe funcțiile de încasare, cu aceeași semnătură și același `SECURITY`, care cer `is_tenant_owner(current_tenant_id())` (cu excepția decisă pentru livrare); dacă încasarea se poate face și prin `UPDATE` direct pe `comenzi` / `vanzari`, politica se schimbă cu `alter policy` sau cu un trigger care refuză schimbarea câmpurilor de plată pentru cine nu e proprietar (spune în plan ce alegi și de ce). **Nu o aplici tu.**
- Teste: unitare pentru regula din aplicație; în plan, scenariile de verificat pe server după aplicare (proprietar da, operator nu, livrator după decizie).

## §4 Asociația și Admin, verificare vizuală

- Dacă există în `.env.local` un cont de test de superadmin (`E2E_SUPERADMIN_EMAIL` / `PASSWORD`, vezi `e2e/admin-access.spec.ts`), fă capturi la 1440 × 900 pe paginile Admin și pe paginile Asociației vizibile superadminului și rulează testul de densitate pe ele. Dacă nu există, spune în plan și propune cum (un cont demo de asociație, creat doar în demo).
- Repară ce găsești, cu aceleași reguli.

## Teste

- Testul de densitate la 1280 / 1440: 0 încălcări, acum și pe bara laterală și banner.
- Testele de desktop 35–38, „text în chenar” la 1280 / 1440 / 1920: trec.
- Telefonul: smoke (19), `inapoi-foi`, `text-in-chenar` la 360: neschimbate; capturile de la 360 la fel ca în 38.
- Fișele: e2e la 1440 × 900 — prima aplicare, primul grup de capcane, primul produs din magazie, prima parcelă din demo încap fără derulare.

## Reguli

- Local și preview folosesc baza de **PRODUCȚIE** (`ilybohhdeplwcrbpblqw`). Scrieri doar în ferme demo. Nu atinge ferma reală `99485d6b-f186-49db-a379-bb9a12d34968`.
- Migrări doar cea de la §3, în `supabase/migrations/`, **nu le aplica tu**; politici cu `alter policy`; `SECURITY DEFINER` cu `revoke ... from public, anon`.
- Tokenii canonici, zi și noapte, `check:kit` și `check:brand` trec.
- Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, apelarea cronurilor, cheile secrete, pachete noi.
- Înainte de fiecare push: `npm run test:critical:unit`, `npm run lint`, `npm run typecheck`, `npm run check:kit`, `npm run check:brand`, `npm run build`. La final `npm run test:e2e:smoke` + testele noi.
- Dacă te oprești la limita de utilizare, notează în raport ce e gata și ce rămâne, în ordine.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
