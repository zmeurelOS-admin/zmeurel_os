Model: Opus 5.6 · Effort: medium (planul) → Sonnet 5.6 · medium (implementarea, după aprobare)

# Promptul 56 — Paza la publicare, vremea și ecranele neprivite

Caietul Fermei (`caietulfermei.ro`), repo `zmeurelOS-admin/zmeurel_os`, producția = `main`. Citește întâi `CLAUDE.md` și `docs/redesign/raport-55.md`. Doar ce scrie aici: fără module noi, fără refaceri de ecrane, fără pachete noi. Asociația e pe pauză: nu adăuga nimic pentru ea.

## Ce s-a întâmplat

Pe 1 ianuarie 2027, între 16:50 și 20:28, `/start`, Acasă și alte ecrane din cont au răspuns 500 în producție. `src/components/app/LinkLaCerere.tsx` (promptul 54) importa `next/dist/shared/lib/app-router-context.shared-runtime`; pe Vercel, Next îl trimite spre `next/dist/server/route-modules/pages/vendored/contexts/app-router-context`, care nu ajunsese în pachetul funcției. Local, `next start` are tot `node_modules`, deci testele, build-ul și smoke-ul au trecut. Reparat în `97bad352`. Codul stricat e la `c867aa5e`.

## Fluxul

1. Planul în `docs/redesign/plan-56.md`, pe branch-ul `redesign/56` (din `origin/main`), push și te oprești. Scurt: cauza, soluția, fișierele, testele, riscurile. La final, întrebări numerotate, fiecare cu recomandarea ta.
2. După aprobare: implementezi pe `redesign/56`, commit și push pe secțiuni, fără merge și fără PR.
3. Raportul `docs/redesign/raport-56.md`, care începe cu o pagină scurtă pentru Andrei.

## §1 Codul care merge local și cade pe Vercel

- **Regula simplă**: în `src/` (fără teste) nu se importă nimic din `next/dist`. O verificare în `check:critical`, cu mesaj care spune de ce.
- **Verificarea build-ului**: după `npm run build`, un script care găsește modulele cerute la rulare de paginile din `.next/server/app` și care lipsesc din urmele lor (`*.nft.json`), ținând cont de redirecționările pe care le face Next la `require`. Caută tot felul acesta de greșeală, nu doar modulul de mai sus.
- **Dovada**: scriptul pică pe codul de la `c867aa5e` și trece pe `main`. Dacă nu se poate face sigur și fără alarme false, spui în plan ce nu prinde și propui altceva (de exemplu pornirea build-ului doar cu fișierele din urme).
- Spune unde rulează: local și în GitHub. Build-ul în GitHub nu are cheile de producție și nu le primește.

## §2 Proba pe site-ul real, după fiecare publicare

Un workflow GitHub care pornește când Vercel anunță că publicarea în producție a reușit și rulează un test scurt, nou, cu Playwright, pe `https://caietulfermei.ro`:

- paginile publice: prima pagină, `/start`, `/login`, `/termeni`, `/confidentialitate`;
- un demo nou din `/start`, apoi ecranele principale pe telefon (Acasă, Recoltări, Comenzi, Livrări, Tratamente cu toate filele, Parcele, Rapoarte, Raportul anual, Mai mult, Setări) și câteva la 1440 px;
- pentru fiecare: fără 5xx, fără pagina de eroare, fără erori de consolă din aplicație, cu conținutul principal vizibil.

Condiții:

- Nu scrie nimic în demo, în afară de crearea lui. La final iese din cont. Demo-ul îl șterge curățarea de noapte.
- Nu se numără ca vizitator: pune `caiet_nu_numara` înainte de prima pagină și verifică în cod că nu rămâne nimic în `evenimente_vizitatori` și `surse_inscriere`.
- Nu pornește la publicările care schimbă doar `docs/`. Cel mult o rulare odată. Ține cont de limita la demo-uri noi.
- Fără secrete, cu `permissions: contents: read`. Repo-ul e public.
- Când pică, Andrei află prin emailul obișnuit GitHub. Mesajul spune ce ecran și ce eroare, cu captură. O reîncercare pentru rețea, nu mai multe.
- Dacă Vercel blochează browserul din GitHub sau evenimentul nu sosește, spui în plan ce ai găsit și varianta de rezervă. Nu ocoli o protecție.
- Testul se poate rula și de mână, pe o adresă dată, iar local pe `next start`.

## §3 Vremea de la coordonatele 0, 0

Cauza, verificată: în `supabase/functions/_shared/meteo-handler.ts`, `asFiniteNumber(null)` dă `0`, fiindcă `Number(null)` e `0`. O fermă care are rând în `tenant_settings`, dar fără loc, primește vremea de la 0, 0 (28° în ianuarie), iar coordonatele parcelelor nu mai sunt citite. În producție, 186 de rânduri din `meteo_cache` sunt așa, toate la demo-uri și conturi de test; o fermă reală nouă ar păți la fel de îndată ce are un rând în `tenant_settings` (de exemplu după ce își pune prețul).

- Repară cauza (`null`, text gol și `undefined` înseamnă „lipsă”) și caută același tipar în restul funcției și în alte locuri unde un loc sau o valoare lipsă devine 0.
- Un rând din `meteo_cache` scris la 0, 0 nu se mai folosește. Nu șterge rândurile vechi.
- `useMeteo()` se cheamă în Tratamente fără să se uite dacă ferma are loc. Verifică toate locurile care îl folosesc: fără loc, niciun sfat de stropit și nicio temperatură, ci „Pune locul fermei ca să vezi vremea ta”, unde e cazul. Caută și în cronul de dimineață (alerta de ger).
- Teste: setări fără loc + parcelă cu loc; fără niciunul; cu amândouă; 0 scris chiar de om (loc nevalid).
- Funcțiile `fetch-meteo` și `get-meteo` nu le publici tu: scrii în raport ce se publică și în ce ordine față de aplicație.

## §4 Ecranele pe care nu le-a privit nimeni

Cu ceasul mutat (`docs/redesign/ianuarie/ceas.cjs`), pe un demo nou, la 360 și 1440 px, zi și noapte. Te uiți la capturi, nu doar le faci:

- „Mai sunt montate?” în Acasă, în Tratamente → Capcane și în fișa grupului, cu un grup și cu mai multe;
- Acasă în extrasezon: cu stoc, fără stoc, cu și fără butași, cu un singur card pe rând;
- „Fă planul pe … din ce ai aplicat în …” și „Plan nou” deschis de acolo;
- întrebarea de sezon peste Anul Nou („Ultima recoltare: … 2026”).

Repari ce nu arată bine. În raport: capturile și ce ai schimbat.

## §5 Mărunțișuri văzute în demo, pe site-ul real

- Cheltuiala „Combustibil pentru tractor” apare la „Curent”. Vezi dacă e doar demo-ul sau greșesc și categoriile unei ferme reale („Combustibil / energie”); dacă atinge cheltuielile reale, întrebi, nu schimbi.
- Delniwa Nord are „După recoltare”, dar și o recoltare de azi.
- În Rapoarte, 68 kg la 2.500 de plante apare ca „0 kg/plantă”; fișa parcelei scrie 0,03. Aceeași regulă în ambele.
- O comandă „notată 16 dec. 2026” are în mesajul WhatsApp „comanda dvs. din 1 ianuarie 2027”. Spune ce dată se folosește și de ce; repară dacă e greșit și la comenzile reale.

## Verificări

`npm run check:critical`, `npm run check:kit`, `npm run build`, verificarea nouă a build-ului, `npm run test:e2e:smoke` întreg pe build-ul final. Scrii exact ce a trecut, ce s-a sărit și ce a picat. Nu slăbi, nu sări și nu șterge un test ca să treacă.

## Reguli

- Local folosești baza de producție: scrii doar în demo-uri noi. Fără conturi noi.
- Nu comiți `public/sw.js`, nu folosești `git commit -a` sau `git add -A`, nu citești `.env*`, nu cauți chei, nu slăbești `.claude/settings.json`, nu apelezi cronurile, nu publici funcții Supabase.
- AI-ul rămâne doar pentru `FERME_AI`.
- Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
