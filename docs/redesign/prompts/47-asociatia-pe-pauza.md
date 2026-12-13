Model: plan — Opus 5.5 · high; implementare — Sonnet 5.5 · high

# Prompt 47 — Asociația pe pauză: scoasă din interfață, păstrată în cod și în bază

## Context

Caietul Fermei (`caietulfermei.ro`). Producția = `main` (`015882e`, promptul 43). Citește `CLAUDE.md` și `src/lib/navigatie/meniu.ts`.

**Decizia lui Andrei (13.12.2026):** partea de Asociație (asociația de producători, primul client Gustă din Bucovina, și magazinul asociației) se pune **pe pauză**. Nu se folosește acum și probabil magazinul asociației nu va mai fi folosit. Dacă va fi nevoie, se pornește la loc dintr-un singur loc, fără să refacem nimic.

Deci: **dispare din interfață și nu mai e accesibilă**, dar **nu se șterge nimic** — nici cod, nici tabele, nici date, nici funcții SQL, nici politici.

Unde e azi (orientativ; auditul tău decide lista completă): `src/app/(dashboard)/asociatie/`, `src/app/magazin/asociatie/`, `src/app/api/association/`, `src/components/association/`, `src/components/shop/association/`, `src/lib/association/`, `src/lib/shop/association/`, intrările din `src/lib/navigatie/meniu.ts`, `Sidebar.tsx`, Setări (`SetariPageClient.tsx`, `settings/ferma/FermaPageClient.tsx`, „Magazinul tău”), notificările legate de asociație (`src/lib/notifications/`), Admin (rolurile din Asociație), cronurile, `proxy.ts` (rutele publice).

**Nu se atinge:** magazinul lui Andrei (`src/app/comanda/`, `comanda.zmeurel.ro`, `magazin.ts`, `shop_*` folosite de el), comenzile din magazinul lui în Comenzi / Livrări, „Clienți magazin” / „Analiză magazin” (rămân cum sunt azi), datele și schema din bază.

## Fluxul (obligatoriu)

1. **Întâi planul** în `docs/redesign/plan-47.md`: inventarul complet (fiecare rută, componentă, API, notificare, cron, link, text din alte ecrane care duce la Asociație), ce se ascunde și cum, ce rămâne neatins (cu motiv), cum se pornește la loc, teste, riscuri, întrebări numerotate cu recomandare. Commit doar cu planul pe `redesign/47` (din `origin/main`), push și **oprește-te**.
2. După aprobare: implementezi pe `redesign/47`, commit + push pe secțiuni, **fără merge în `main`**.
3. Raport `docs/redesign/raport-47.md` cu capturi (telefon 360, desktop 1440 × 900: meniul, Setări, Mai mult, Admin).

## Ce se face

- **Un singur comutator**, `src/lib/asociatie/activa.ts` (`asociatiaActiva()`), citit din `NEXT_PUBLIC_ASOCIATIE_ACTIVA === '1'`; implicit **oprit**. Fără variabila în Vercel, Asociația e oprită peste tot.
- **Navigația:** intrările Asociației dispar din bara laterală, bara de jos, „Mai mult”, Setări, Acasă, Admin (prin `meniu.ts`, nu prin condiții răspândite).
- **Rutele:** paginile Asociației (din dashboard și publice, inclusiv `/magazin/asociatie/**`) răspund 404 (`notFound()`) cât e oprită; nu redirecționează spre ceva care nu există. Linkurile vechi nu dau eroare de server.
- **API:** rutele `/api/association/**` și cele ale magazinului asociației răspund `404` cât e oprită, înainte de orice citire sau scriere în bază.
- **Notificări și cronuri:** nimic legat de Asociație nu mai pleacă (cronul sare peste partea de asociație; spune exact ce cron / ce cheie).
- **Texte:** orice mențiune a Asociației în alte ecrane (onboarding, „Planul tău”, prima pagină, Setări → Ferma) dispare sau se ascunde cu același comutator.
- **Testele:** testele Asociației rămân și rulează cu comutatorul pornit (în test); adaugă teste că, oprit, meniul nu are intrările, paginile dau 404 și API-ul dă 404.
- **`CLAUDE.md`:** o secțiune scurtă „Asociația (pe pauză, promptul 47)”: ce e oprit, comutatorul, cum se pornește.

## Teste

- `npm run test:critical:unit`, `lint`, `typecheck`, `check:kit`, `check:brand`, `check:critical`, `build`.
- `npm run test:e2e:smoke` complet (densitatea fără rutele Asociației, sau cu ele marcate „oprite”); un smoke nou: meniul fără Asociație pe telefon și desktop, `/asociatie` și `/magazin/asociatie` → 404, `/api/association/…` → 404, magazinul lui Andrei (`/comanda`) merge ca înainte.

## Reguli

- **Nicio migrare.** Nu atingi tabelele, datele, funcțiile SQL, politicile, bucket-urile Asociației.
- Nu ștergi fișiere de cod ale Asociației; le scoți doar din drum.
- Local și preview folosesc baza de **PRODUCȚIE** (`ilybohhdeplwcrbpblqw`). Scrieri doar în ferme demo noi. **Nu atinge** ferma `99485d6b-f186-49db-a379-bb9a12d34968`.
- Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, apelarea cronurilor, cheile secrete, pachete noi.
- Dacă te oprești la limita de utilizare, notează în raport ce e gata și ce rămâne, în ordine.

Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
