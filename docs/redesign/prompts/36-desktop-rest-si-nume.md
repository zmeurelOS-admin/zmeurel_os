Model: Opus 5.5 · Effort: high

# Prompt 36 — restul desktopului + „Zmeurel” scos din cod

## Context

Caietul Fermei (`caietulfermei.ro`). Producția = `main` (`066e1cd`, promptul 35). Citește `CLAUDE.md`, `docs/redesign/` (kitul, `tokens.md`, `raport-35-desktop.md`, `plan-35-desktop.md`, prototipul `docs/redesign/mockups/desktop-prototip.html`).

Două părți: **A** termină desktopul început în 35 (ce a rămas din raport + o problemă văzută în producție); **B** scoate „Zmeurel” din cod fără să strice conturi, sesiuni sau curățarea demo-urilor.

Telefonul (sub 1024 px) nu se schimbă la partea A. Componentele de desktop nu se randează sub 1024 px (regula din 35).

## Fluxul (obligatoriu)

1. **Întâi planul** în `docs/redesign/plan-36.md`: pe fiecare secțiune ce faci, fișiere, date, migrări (SQL complet, doar dacă e nevoie), teste, riscuri; la B, **inventarul complet** al aparițiilor „zmeurel” (grupate: ce vede omul / domenii de conturi / chei de browser / antete / analytics / nume interne care rămân / teste), cu decizia pe fiecare grup. La final **întrebări numerotate, fiecare cu recomandarea ta**. Commit doar cu planul pe branch-ul `redesign/36` (din `origin/main`), push și **oprește-te**.
2. După aprobare: implementezi pe același branch, commit + push după fiecare secțiune, **fără merge în `main`**.
3. La final: raport `docs/redesign/raport-36.md` (pe secțiuni, commit-uri, teste, ce n-ai putut testa, capturi la 1280 / 1440 pentru ecranele de la A + 360 px ca dovadă pentru telefon).

## A. Restul desktopului

### §A1 Fișa comenzii pe desktop
Văzut în producție la 1440 px: acțiunile fișei sunt butoane mari pe toată lățimea, unul sub altul (stil telefon), și ocupă jumătate din ecran. Pe desktop: în capul fișei (`AntetFisa`) un rând compact — acțiunea principală (Pune în livrare / Marchează livrată / Încasează, după stare) + Editează, Mută, WhatsApp; restul (Am livrat-o deja, Prioritară, Anulează, Salvează contactul, Șterge) într-un meniu „⋯”. Detaliile comenzii (cantitate, preț, total, plată, istoric, clientul, livrările de azi) pe două coloane sub antet. Aceleași acțiuni și condiții ca acum (`useComandaFisa`). Verifică același tipar și la celelalte fișe din 35 (Vânzare, Cheltuială, Client, Culegător, Aplicare, Parcelă) și aplică-l unde butoanele sunt la fel.

### §A2 Tratamente: Plan, Capcane, Analize, Magazia ca listă + fișă
Cum era în planul 35 (§7): fiecare filă = `VedereListaDetaliu`, fișa = conținutul scos din pagina / foaia de azi (mutare pură): linia de plan (`LinieFisa`), grupul de capcane (`GrupFisa`), analiza (`RaportAnalizaView`), produsul din magazie (`ProdusFisa`); Magazia ca a cincea filă doar pe desktop. Tabel + CSV unde are sens (Magazia: produs, stoc, unitate, prag, pe terminate; operatorul fără prețuri).

### §A3 Calendarul tratamentelor
A treia vedere în Aplicări (`Listă · Tabel · Calendar`): parcele pe rânduri, săptămânile sezonului pe coloane, un punct pe tip (stropire, fertirigare / la sol, planificat), clic → aplicarea. Funcție pură peste jurnal, testată.

### §A4 Formularele rămase pe o pagină
Cheltuială / Investiție, Tratament, Am cumpărat (Magazia), Analiză nouă, Montează capcane: pe desktop cu `sectiuni` (ca Comanda și Lucrarea în 35). Aceleași reguli: analytics, `clientSyncId`, `closeGuard`, ecranul de reușită neschimbate; test unitar pe fiecare.

### §A5 Restul modulelor cu listă + fișă / Tabel
Lucrări (listă + fișă + Tabel), Recoltări (Tabel pe toată lățimea + fișa zilei / culegătorului), Material săditor (listă + fișă + Tabel), Notificări (listă + detaliu), Asociația (doar carcasa, rămâne cum e — confirmă în plan). Ca în tabelul §10 din planul 35.

### §A6 Profitul estimat pe fișa parcelei
Aceeași funcție ca în Bani (`profit-parcela.ts`), cu „estimat” în titlu și regula dedesubt; doar la proprietar.

## B. „Zmeurel” scos din cod

Decizia lui Andrei (28.11): în cod nu mai rămâne „Zmeurel” acolo unde nu e nevoie. Regulile:

### §B1 Ce vede omul
Texte, emailuri trimise, mesaje WhatsApp, PDF-uri, exporturi (registre, CSV), metadate, titluri, `manifest`, notificări push, numele expeditorului: tot prin `src/lib/brand.ts` (`APP_NAME`, `APP_SHORT_NAME` …). **Excepții care rămân:** magazinul `comanda.zmeurel.ro` (`src/app/comanda/`, iconițele `shop-*`), ferma lui Andrei (date din bază), adresa `contact@zmeurel.ro` (până la `NEXT_PUBLIC_CONTACT_EMAIL` nouă, deja prin `CONTACT_EMAIL`), redirecționările din `redirect-domeniu.ts` (trebuie să cunoască `zmeurel.ro`).

### §B2 Domeniile conturilor ascunse
- Conturile **noi**: `@demo.caietulfermei.local` (demo) și `@operator.caietulfermei.local` (operatorul din link).
- Codul recunoaște **ambele** domenii peste tot: detectarea demo (inclusiv `demo-cleanup.ts` — regula „o fermă e demo doar dacă emailul proprietarului se termină în …”), operatorul din link, „aplicația nu trimite email la …”, afișarea în Echipa, testele. O singură sursă: constante + funcții `esteEmailDemo(email)`, `esteEmailOperator(email)` într-un fișier (ex. `src/lib/auth/domenii-ascunse.ts`), testate cu ambele domenii.
- **Conturile existente nu se rescriu** (nicio modificare în `auth.users` sau `profiles`).
- Verifică în plan funcțiile SQL / politicile / triggerele care compară emailul cu `@demo.zmeurel.local` sau `@operator.zmeurel.local` (citire `pg_get_functiondef` din migrări). Dacă există, migrare aditivă care acceptă **ambele** domenii (`create or replace` doar pe funcții, aceleași semnături, același `SECURITY`, cu `revoke`/`grant` ca înainte); nu o aplici tu.
- Curățarea demo-urilor: test că o fermă cu proprietar pe domeniul vechi și una pe domeniul nou sunt amândouă demo; că un email real (ex. `ion@gmail.com`) nu e demo; că `@operator.*` nu e semn de fermă reală, pe ambele domenii.

### §B3 Chei în browser, cookie-uri, antete, analytics
- **Chei `localStorage` / `sessionStorage`** `zmeurel_*` / `zmeurel:*`: nume noi (`caiet_*` / `caiet:*`, propune), cu citirea cheii vechi la prima folosire (dacă noua lipsește și veche există → copiezi, ștergi veche). Helper unic (ex. `src/lib/storage/chei.ts`), testat. **Excepție:** cheile magazinului (`zmeurel_c_*` din `src/app/comanda/`) rămân.
- **Cookie-uri** cu `zmeurel` în nume (dacă există, altele decât cel Supabase `sb-…`): la fel, citire veche → scriere nouă; **nu atinge cookie-ul de sesiune Supabase**. Nimeni nu trebuie deconectat.
- **Antetele interne** `x-zmeurel-*` (proxy → pagină, `src/lib/auth/proxy-headers.ts`): redenumite dintr-o dată în `x-caiet-*` (propune), cu ștergerea la intrare a **ambelor** prefixe venite din browser (regula de securitate din `proxy()` rămâne), test pe proxy-headers.
- **Evenimentele analytics** (`analytics_events.event_name`, `module`): **nu le redenumi** (istoricul ar deveni incomparabil) — doar dacă un nume conține „zmeurel”, spune în plan și recomandă.
- **Service worker / push**: tag-uri, nume de cache cu „zmeurel” → noi, fără să atingi `public/sw.js` (se generează); dacă un nume de cache se schimbă, cache-ul vechi se curăță la activare (în sursa din care se generează), spune în plan.

### §B4 Ce rămâne intenționat
Numele tabelelor, funcțiilor și politicilor din bază, bucket-urile, repo-ul, proiectul Vercel, variabilele de mediu existente, numele de pachet din `package.json` (dacă e `zmeurel*`, întrebare în plan), magazinul. Fișierele de migrare vechi nu se ating.

### §B5 Verificarea automată
`check:brand` (`npm run check:critical`) pică la orice „zmeurel” (fără diferență de majuscule) în `src/`, `scripts/`, `e2e/`, `public/` (fără `sw.js`), cu o listă scurtă de **excepții explicite** (magazinul, `redirect-domeniu.ts`, `domenii-ascunse.ts` pentru domeniile vechi, helperul de chei pentru cheile vechi, testele care verifică compatibilitatea, `brand.ts` pentru `CONTACT_EMAIL` implicit). Fiecare excepție cu un comentariu „de ce”. Documentează în `CLAUDE.md` (secțiunea „Numele platformei”).

## Teste

- A: e2e la 1280 / 1440 pentru fiecare ecran nou (lista + fișa, `?id=`, Tabel / CSV unde există, calendarul, formularele pe o pagină se deschid și se închid fără salvare), „text în chenar” la 1280 / 1440; telefonul: smoke (19), `inapoi-foi`, `text-in-chenar` la 360 neschimbate.
- B: unitare pentru `domenii-ascunse`, helperul de chei (veche → nouă, o singură dată), `proxy-headers` (ambele prefixe șterse la intrare), curățarea demo pe ambele domenii; smoke-ul creează un demo nou → verifică în test că emailul e pe `@demo.caietulfermei.local` și că aplicația îl tratează ca demo (bannerul apare).
- `check:brand` trece pe codul final și pică pe un „zmeurel” nou pus intenționat într-un test de verificare (sau dovedit în raport).

## Reguli

- Local și preview folosesc baza de **PRODUCȚIE** (`ilybohhdeplwcrbpblqw`). Scrieri doar în ferme demo. Nu atinge ferma reală `99485d6b-f186-49db-a379-bb9a12d34968`. Nu rescrie emailuri, profiluri sau apartenențe existente.
- Migrări doar dacă sunt absolut necesare (§B2), doar aditive / `create or replace` pe funcții cu aceeași semnătură, în `supabase/migrations/`, **nu le aplica tu**; politici modificate cu `alter policy`. `SECURITY DEFINER`: `revoke ... from public, anon` ca înainte.
- Kitul: tokenii canonici, `check:kit` trece; zi și noapte.
- Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, apelarea cronurilor în producție (inclusiv curățarea demo), cheile secrete, pachete noi fără motiv scris în plan.
- Înainte de fiecare push: `npm run test:critical:unit`, `npm run lint`, `npm run typecheck`, `npm run check:kit`, `npm run build` (+ `check:brand` după §B5). La final `npm run test:e2e:smoke` + testele noi.
- Ordinea propusă: §A1 → §B (B2, B3, B1, B4, B5) → §A2 → §A4 → §A3 → §A5 → §A6. Partea B devreme, ca să fie testată de toate rulările de după. Dacă te oprești la limita de utilizare, notează în raport ce e gata și ce rămâne, în ordine.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
