Model: Opus 5.5 · Effort: high (planul) → Sonnet 5.5 (implementarea, după aprobare)

# Prompt 50 — Pregătirea lansării beta: paginile legale, contul nou, sursa vizitelor, pâlnia, erorile, feedbackul

## Context

Caietul Fermei (`caietulfermei.ro`). Next.js App Router, TypeScript, Tailwind, shadcn/ui, Supabase (RLS, `current_tenant_id()`), Vercel. Repo `zmeurelOS-admin/zmeurel_os`, producția = `main`. Citește întâi `CLAUDE.md`, `docs/redesign/` și ultimele rapoarte (`raport-45`…`raport-48`). Asociația e pe pauză (promptul 47): nu adăuga nimic pentru ea.

Andrei pornește în ianuarie 2027 un test cu reclamă plătită pe Facebook (300–400 lei), pentru beta gratuită. Azi:
- `/termeni` și `/confidentialitate` arată „Pagina este în construcție”;
- prima pagină are doar „Încearcă fără cont” și „Am deja cont”, niciun buton de cont nou (`/register` → `/login?mode=register` există);
- nu se știe din ce reclamă a venit un cont, nu există pâlnie, erorile din browser nu se văd nicăieri;
- există `@vercel/analytics` și `track()` → tabelul `analytics_events` (`src/lib/analytics/track.ts`, `trackEvent.ts`) și pagina `/admin/analytics`.

Scopul: după test, Andrei să vadă pe un singur ecran câți au venit, din ce reclamă, câți și-au făcut cont, câți au notat ceva, câți au revenit, unde s-au blocat și ce au spus.

**Nu se încasează bani și nu se construiește nimic pentru plăți.** Beta rămâne gratuită.

## Fluxul (obligatoriu)

1. Planul în `docs/redesign/plan-50.md`, pe branch-ul `redesign/50` (din `origin/main`), push și te oprești. Pe secțiuni: ce faci, fișierele, migrările (SQL complet), testele, riscurile. La final **întrebări numerotate, fiecare cu recomandarea ta**.
2. După aprobare: implementare pe `redesign/50`, commit + push pe secțiuni, **fără merge, fără PR**. Migrările le scrii în `supabase/migrations/`, marcate „NEAPLICATĂ la scriere”; **nu le aplici**.
3. Raportul `docs/redesign/raport-50.md`: ce s-a făcut, commit-uri, migrări, teste, ce n-ai putut testa, capturi la 360 px și 1440 px.

## Secțiuni

### §1 Termeni și condiții, Politica de confidențialitate
- Texte complete, în română, pe limba fermierului, structurate pe titluri scurte. Fără „în construcție”.
- **Operatorul** (denumire, CUI, sediu) **nu se știe încă.** Nu inventa nimic. Un singur loc în cod (ex. `src/lib/brand.ts`: `OPERATOR = { denumire, cui, sediu } | null`); cât e `null`, paginile afișează vizibil „Datele operatorului se completează înainte de ieșirea din beta” și restul textului.
- Termeni: ce e serviciul, beta gratuită fără garanții, contul și responsabilitățile, datele fermei rămân ale fermierului (export Excel, ștergere), anunț de minimum o lună înainte de orice abonament, limitarea răspunderii (ex. calculele de doze, pauze, bani sunt ajutor, nu sfat profesional), încetarea, legea română, contact.
- Confidențialitate (GDPR): ce date se colectează (cont, datele fermei, evenimente de folosire, erori tehnice, sursa vizitei, feedback), de ce, temeiul, cât se păstrează, cine le procesează. **Inventariază din cod** furnizorii reali (ex. Supabase, Vercel + Vercel Analytics, Google pentru login/contacte, Anthropic doar pentru ferma din `FERME_AI`, push) și listează-i în plan; nu adăuga unul care nu există. Drepturile persoanei, contact, ANSPDCP.
- Bifă/mențiune la crearea contului: „Prin crearea contului ești de acord cu Termenii și ai citit Confidențialitatea” (cu linkuri).
- Notă în raport: textele trebuie citite de un jurist înainte de ieșirea din beta.

### §2 Contul nou de pe prima pagină
- Buton principal „Fă-ți cont gratuit” (hero, finalul paginii, bara de sus) → `/login?mode=register`; „Încearcă fără cont” rămâne secundar.
- Verifică cap-coadă înregistrarea reală (email + Google, dacă există): cont → onboarding fermă → prima pagină. Repară ce se strică. Pe probe folosești doar conturi demo / test noi.
- Din demo: un rând vizibil „Îți place? Fă-ți contul tău” (fără să atingi bannerul demo existent mai mult decât trebuie).

### §3 Sursa vizitei (UTM)
- La prima vizită pe orice pagină publică: se păstrează `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `referrer`, pagina de intrare și data (first-touch, cookie first-party sau localStorage, 90 zile; nu se suprascrie).
- La crearea contului: se scrie o singură dată într-un tabel nou (propune numele, ex. `surse_inscriere`: `user_id`, `tenant_id`, câmpurile de mai sus, `created_at`). RLS: inserare doar pentru propriul `user_id`, o dată; citire doar superadmin. Migrare aditivă.
- Evenimentele `analytics_events` de pe paginile publice (fără cont) primesc un id anonim de vizitator, ca pâlnia să lege vizita de cont. Fără date personale în URL.

### §4 Pâlnia (admin, doar superadmin)
- Pagina `/admin/lansare` (sau tab în `/admin/analytics` — recomandarea ta): pe perioadă și pe campanie (`utm_campaign` / `utm_content`):
  vizitatori → au deschis demo-ul → au început înregistrarea → cont creat → fermă creată → **prima înregistrare reală** (recoltare, comandă, cheltuială, tratament sau parcelă) → **au revenit în zilele 2–7** → au revenit după 7 zile.
- Lista conturilor noi: data, sursa, câte înregistrări pe module, ultima intrare, telefon/email pentru contact (doar superadmin).
- Excluse: fermele demo, `exclude_from_analytics`, ferma `99485d6b-f186-49db-a379-bb9a12d34968`, superadminul.
- Calculul pe server sau într-o funcție `SECURITY DEFINER` doar pentru superadmin (`revoke ... from public, anon`, `search_path` fix, verificarea rolului în funcție).
- Evenimentele lipsă le adaugi (propune lista în plan; ex. `demo_start`, `register_start`, `account_created`, `farm_created`, `first_record`).

### §5 Erorile din browser
- Captură în `global-error.tsx`, în error boundary-urile existente, `window.onerror` și `unhandledrejection` → tabel nou (ex. `erori_client`: mesaj trunchiat, stack trunchiat, pagină, build, browser, `user_id`/`tenant_id` dacă există, data). Limită de rată pe sesiune, deduplicare pe mesaj + pagină. Pornește de la `src/lib/monitoring/report-error.ts` (azi doar jurnal, fără Sentry instalat) și de la `sanitizeForLog`: fără date personale sau din fermă în mesaj. **Fără pachete noi** (fără Sentry), dacă nu argumentezi în plan.
- În admin: lista erorilor grupate (de câte ori, câți utilizatori, ultima dată).

### §6 Unde se opresc oamenii
- În `StepForm` (`src/components/kit/lib/step-form.ts` are deja `track`): deschis, pasul atins, salvat, închis fără salvare (cu ultimul pas). În admin: pe formular, % abandon și pasul la care se oprește.

### §7 Feedbackul
- Verifică dacă rândul „Scrie-mi o problemă sau o sugestie” (WhatsApp, `SUPPORT_WHATSAPP_URL`) din promptul 34 §3 există în Mai mult; dacă nu, adaugă-l (ascuns pentru superadmin).
- O întrebare în aplicație, o singură dată, după a 3-a zi distinctă de folosire: „Ce te-a încurcat până acum?” (text liber, opțional „Pot să te sun?” da/nu). Se închide definitiv cu „Nu acum” / „Gata”. Doar conturi reale, nu demo, nu superadmin.
- Tabel nou (ex. `feedback_utilizatori`); inserare doar pentru sine, citire doar superadmin. Lista în admin.

### §8 Pixelul Facebook (opțional, implicit oprit)
- Doar dacă există `NEXT_PUBLIC_META_PIXEL_ID` **și** utilizatorul a acceptat cookie-urile de marketing. Banner de cookie-uri (refolosește ce există în magazin, dacă se poate) care apare doar când pixelul e configurat; implicit „Refuz”. Evenimente: `PageView`, `Lead` (început înregistrare), `CompleteRegistration`. Fără date personale trimise la Meta.
- Fără variabila setată, nimic nu se încarcă și bannerul nu apare.

## Teste
- Unit: păstrarea UTM (first-touch, fără suprascriere), deduplicarea erorilor, regula întrebării de feedback, excluderile din pâlnie.
- e2e (demo / conturi test noi): link cu UTM → înregistrare → fermă → o recoltare → rândul apare în pâlnie cu campania corectă; eroare provocată → apare în admin; formular abandonat → apare la abandon; pixel absent fără variabilă.
- Probe RLS pentru tabelele noi: anonim nu citește, utilizatorul nu citește alți utilizatori, doar superadminul citește.
- `densitate-desktop` și testul de text ieșit din chenar pentru ecranele noi, la 360 px și 1440 px.

## Reguli
- Local și preview folosesc baza de **PRODUCȚIE** (`ilybohhdeplwcrbpblqw`). Scrieri doar în ferme demo noi / conturi test noi.
- Migrări doar aditive, nu le aplici; politicile cu funcții învelite `(select f())`; `SECURITY DEFINER` noi: `revoke ... from public, anon`, grant `authenticated, service_role`, `search_path` fix, verificare internă pe rol.
- Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, apelarea cronurilor în producție, cheile secrete, citirea `.env*`, pachete noi fără motiv scris în plan, orice integrare de plăți.
- Textele în română, pe limba fermierului. Telefonul nu se schimbă în afara celor de mai sus; desktopul compact de la 1024 px.
- Înainte de fiecare push: `npm run test:critical:unit`, `npm run check:critical`, `npm run check:kit`, `npm run build`. La final și `npm run test:e2e:smoke` plus testele noi.
- Dacă te oprești la limita de utilizare, notează în raport ce e gata și ce rămâne.

Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
