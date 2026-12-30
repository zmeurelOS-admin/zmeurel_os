# Planul promptului 50 — pregătirea lansării beta

Branch `redesign/50`, din `origin/main` (`d7e83ea`). **Neaprobat încă: niciun rând de cod scris.** După aprobare: commit și
push pe secțiuni, fără merge, fără PR, apoi `docs/redesign/raport-50.md`.

Ce am verificat: promptul, rapoartele 49 și 51, codul, adresele publice (doar GET) și baza de producție (doar citire:
structura și numărători, fără date personale).

## Pe scurt: ce am găsit

1. **Contul nou cu Google sare peste „Cum se cheamă ferma?”.** `tenants.localitate` are în bază valoarea implicită
   „Suceava”, iar aplicația întreabă doar când localitatea lipsește. 15 din cele 18 conturi reale sunt cu Google. Se repară
   în §2 (întrebarea 6).
2. **Sursa reclamei s-ar pierde azi:** `/register?utm_…` duce la `/login?mode=register` fără parametri.
3. **Google refuză autentificarea în browserul din Facebook**, adică exact de unde vine reclama. Emailul trebuie să fie
   prima variantă acolo (întrebarea 5).
4. **Vizitatorii fără cont nu pot intra în `analytics_events`:** tabelul cere utilizator și fermă. Propun un tabel separat
   (întrebarea 1).
5. **Cine a încercat demo-ul nu ajunge la înregistrare:** cu sesiunea demo pornită, `/login?mode=register` îl trimite înapoi
   în demo.
6. **Demo-urile nu se șterg încă:** 599 de ferme demo mai vechi de o zi, deși `/start` spune „Se șterg după o zi”.
   Curățarea e în probă (întrebarea 8).
7. **Linkul „Ajutor” din subsol e rupt** pentru vizitatori: cere autentificare, iar pagina spune „în lucru” (întrebarea 7).
8. **Rândul „Scrie-mi o problemă sau o sugestie” există deja** în Mai mult, ascuns la superadmin. Nimic de adăugat.

**De unde plecăm** (aceleași excluderi ca în pâlnie): 15 conturi reale, 3 cu numele fermei completat, 7 au notat ceva,
5 au revenit în zilele 2–7, 7 au revenit după 7 zile.

**Ordinea propusă:** §2 → §3 → §1 → §6 → §5 → §7 → §4 → §8. Întâi drumul contului, apoi măsurarea, iar ecranul de admin
după ce există date de arătat.

**Migrări:** trei, toate aditive, cu SQL-ul complet la final. Fără ele aplicația merge ca înainte, iar `/admin/lansare`
spune „după actualizarea bazei de date”. **Pachete noi:** niciunul.

---

## §1 Termeni și Confidențialitate

**Ce fac**
- `OPERATOR: { denumire, cui, sediu } | null` în `src/lib/brand.ts`, acum `null`. Cât e `null`, ambele pagini arată sus
  „Datele operatorului se completează înainte de ieșirea din beta”.
- `VERSIUNE_TERMENI` (data textului), scrisă și pe cont, ca să se știe ce text era afișat la înscriere.
- Texte complete, pe titluri scurte, în stilul paginilor publice refăcute.
- La crearea contului: „Prin crearea contului ești de acord cu Termenii și ai citit Confidențialitatea”, cu linkuri. Apare la
  înregistrarea cu email, la Google din `/start` și la „Continuă cu Google” din login, fiindcă și acela poate crea cont.

**Termenii:** ce e serviciul · beta gratuită, fără garanții · contul și operatorii tăi · datele rămân ale tale (Excel,
ștergere) · anunț cu cel puțin o lună înainte de orice abonament · ce nu garantăm (dozele, pauzele, stocul și banii sunt
ajutor, nu sfat profesional; eticheta produsului are întâietate) · încetarea · legea română · contact.

**Confidențialitatea:** cine răspunde · ce date · de ce și pe ce temei · cât se păstrează · cine le prelucrează · ce stă în
browser · drepturile tale · contact · ANSPDCP.

**Furnizorii găsiți în cod**

| Cine | Pentru ce | Când |
|---|---|---|
| Supabase (Stockholm) | baza de date, conturile, fișierele | mereu |
| Vercel (Stockholm) | găzduirea, Web Analytics, Speed Insights | mereu |
| Google | intrarea cu Google | doar dacă o alegi |
| Google Contacts | sincronizarea clienților | doar dacă o conectezi |
| OpenWeather | vremea, după coordonatele fermei | doar cu locația pusă |
| OpenRouteService | ordinea livrărilor, doar coordonate | doar la optimizarea rutei |
| Resend | emailul către fermier la o comandă din magazin | doar cu magazinul folosit |
| Google, Apple, Mozilla (push) | notificările pe telefon | doar dacă le pornești |
| Anthropic, Google Gemini | funcțiile cu AI | doar fermele din `FERME_AI`, azi una |
| Meta | pixelul | doar dacă e configurat și accepți (§8) |

WhatsApp, Google Maps și Waze sunt linkuri pe care le deschide omul. Dictarea folosește serviciul browserului, doar la
fermele cu AI. Sentry nu e instalat, deci nu apare.

**Fișiere:** `src/lib/brand.ts`, `src/app/termeni/page.tsx`, `src/app/confidentialitate/page.tsx`, nou
`src/components/legal/`, `LoginPageClient.tsx`, `StartPageClient.tsx`.
**Teste:** cu `OPERATOR = null` apare avertizarea, cu valori apar datele; nu mai există „în construcție”; mențiunea apare în
toate cele trei locuri.
**Risc:** textul nu e verificat juridic. Raportul va cere citirea de către un jurist înainte de ieșirea din beta.

## §2 Contul nou

**Ce fac**
- „Fă-ți cont gratuit” devine butonul principal în hero, la finalul paginii și în bara de sus. „Încearcă fără cont” rămâne
  secundar, „Am deja cont” rămâne link, iar „Intră” rămâne în bară.
- `/register` păstrează parametrii.
- **Numele fermei:** `esteFermaNoua` nu mai ia „Suceava” drept răspuns la o fermă tocmai creată, iar migrarea scoate valoarea
  implicită. Codul merge și înainte de migrare. Fermele existente nu se schimbă.
- **Din demo la cont:** `/login?mode=register` nu mai trimite înapoi în demo. Înregistrarea închide întâi sesiunea demo și
  golește memoria de fermă și de analytics, ca evenimentele contului nou să nu se scrie pe ferma demo.
- **Rândul din demo:** „Îți place? Fă-ți contul tău”, în Acasă, pe telefon și pe desktop, doar în demo. Bannerul demo rămâne
  neschimbat.
- **În browserul din Facebook sau Instagram:** emailul e primul, iar în locul butonului Google apare „Ca să intri cu Google,
  deschide pagina în Chrome sau Safari”.
- „Ajutor” din subsol duce la WhatsApp (întrebarea 7).

**Fișiere:** `src/components/landing/{hero,landing-header,landing-footer,beta}.tsx`, `src/app/page.tsx`,
`src/app/register/page.tsx`, `src/proxy.ts`, `LoginPageClient.tsx`, `StartPageClient.tsx`, `src/lib/auth/cont-nou.ts`,
`src/app/api/auth/leave-demo/route.ts`, `src/lib/analytics/{track,trackEvent}.ts`, `src/components/acasa/`, nou
`src/lib/auth/browser-aplicatie.ts`.
**Teste:** unit pentru ferma nouă și pentru recunoașterea browserului din Facebook; e2e email → fermă → Acasă și demo → cont.
**Ce nu pot testa:** intrarea reală cu Google, nici în Chrome, nici în Facebook. Testez callback-ul cu răspuns simulat;
Andrei face o probă pe telefon, din reclamă, înainte de campanie.
**Risc:** se atinge autentificarea. Schimbarea din `proxy.ts` privește doar sesiunile demo și doar `mode=register`.

## §3 Sursa vizitei

**Ce fac**
- La prima pagină publică deschisă se păstrează în `localStorage` (`caiet_sursa`): un id anonim, `utm_source`, `utm_medium`,
  `utm_campaign`, `utm_content`, site-ul de unde a venit (doar adresa de bază), pagina de intrare și data. Ține 90 de zile și
  nu se suprascrie. `fbclid` nu se păstrează.
- `localStorage`, nu cookie: Safari scurtează la cel mult 7 zile cookie-urile puse din pagină.
- Evenimentele publice merg la `POST /api/masurare`, care verifică originea, lista de evenimente și lungimile, apoi scrie cu
  service role: `vizita`, `demo_deschis`, `demo_pornit`, `inregistrare_inceputa`. Cel mult un rând pe zi pentru fiecare.
- La cont nou, sursa se scrie o dată, prin funcția `noteaza_sursa_inscriere`, din `/start/ferma` sau din aplicație. Merge la
  fel pentru email și Google. Se scrie și când nu există UTM, ca „direct” să se deosebească de „necunoscut”.
- **Doar producția scrie.** Local și pe preview ruta răspunde fără să scrie, în afara testului pornit cu `MASURARE_LOCAL=1`.
  Altfel testele smoke ar umple pâlnia.
- Nu se numără: `/a/…`, `/invite/…`, `/livrator/…`, `zmeurel.ro`, roboții cunoscuți și browserul în care a intrat superadminul.

**Două abateri de la prompt**
- Evenimentele fără cont stau în `evenimente_vizitatori`, nu în `analytics_events` (întrebarea 1).
- `surse_inscriere` se scrie printr-o funcție, nu printr-o politică de inserare. Politica ar lăsa un cont vechi să-și pună
  singur o sursă; funcția cere cont real, făcut în ultimele 24 de ore.

**Fișiere:** noi `src/lib/masurare/` (`sursa.ts`, `evenimente.ts`, `trimite.ts`), `src/app/api/masurare/route.ts`,
`src/components/masurare/`; modificate `src/app/layout.tsx`, `src/proxy.ts` (ruta publică), `src/app/(dashboard)/layout.tsx`,
`src/app/(onboarding)/start/ferma/`.
**Teste:** prima vizită rămâne, a doua campanie nu o suprascrie, expiră la 90 de zile, merge cu stocarea blocată, ruta
refuză altă origine și alte evenimente.
**Limite:** dacă omul trece din Facebook în Chrome, sursa se pierde și contul apare ca direct. Reclama se judecă pe
ansamblu, nu pe fiecare cont.

## §4 Pâlnia: `/admin/lansare`

**Recomand pagină separată.** `/admin/analytics` are alte definiții și pornește un calcul pe toate fermele la fiecare
deschidere.

**Ce arată:** perioada, campania și reclama; pâlnia; tabelul pe campanii; conturile noi; „Unde se opresc” (§6); feedbackul
(§7); erorile (§5). Doar superadmin, telefon și desktop compact.

| Pas | De unde vine |
|---|---|
| Vizitatori | id-uri anonime distincte |
| Au deschis demo-ul, au pornit demo-ul | evenimentele de pe `/start` |
| Au început înregistrarea | trimit emailul sau apasă Google la cont nou |
| Cont creat | `auth.users`, nu un eveniment |
| Au dat un nume fermei | numele nu mai e cel pus automat |
| Prima înregistrare reală | recoltare, comandă, cheltuială, tratament sau parcelă; fără demo, manoperă automată, cheltuieli recurente |
| Au revenit în zilele 2–7, după 7 zile | zile distincte de folosire, ora României; „3 din 8 care au avut timp” |

- „Fermă creată” devine „au dat un nume fermei”: baza face ferma singură odată cu contul, deci pasul ar fi mereu 100%
  (întrebarea 4).
- Contul, numele, prima înregistrare și revenirea se citesc din date. De aceea nu adaug `account_created`, `farm_created` și
  `first_record`: s-ar putea pierde și ar contrazice datele.
- Excluse: demo, `exclude_from_analytics`, ferma `99485d6b…`, superadminul și, în plus, operatorii și conturile
  `@example.test`. „Arată conturile de test” le aduce înapoi pe ultimele, pentru probe.
- Vizitatorii se numără în ziua vizitei, conturile în ziua creării. Cine vine luni și își face cont miercuri apare în ambele
  numai dacă perioada le cuprinde pe amândouă; pagina o spune.

**Fișiere:** noi `src/app/(dashboard)/admin/lansare/`, `src/components/admin/lansare/`, `src/lib/lansare/` (suma, filtrul,
procentele, pure); modificate `src/lib/navigatie/meniu.ts`, `scripts/kit-rules.mjs`.
**Teste:** unit pe sumă, filtru și împărțirea la zero; excluderile, pe SQL-ul real, în proba locală; e2e cu UTM.

## §5 Erorile din browser

**Ce fac**
- `captureReactError` trimite și la `POST /api/erori-client`, deci toate `error.tsx` existente și `global-error.tsx` intră
  fără schimbări în fiecare. O componentă din layout ascultă `error` și `unhandledrejection`.
- Curățarea pornește de la `sanitizeForLog` și mai scoate: valorile din `Key (…)=(…)`, textul dintre ghilimele, argumentele
  erorilor React, parametrii din adrese, tokenurile și id-urile din cale (`/a/[token]`, `/parcele/[id]`). Se curăță în
  browser și încă o dată pe server.
- O eroare se trimite o dată pe sesiune și pagină, cel mult 10 pe sesiune; baza ține aceleași limite plus 300 pe oră în total.
- Se ignoră zgomotul: `ResizeObserver`, `Script error.`, extensiile, cererile anulate, scripturile puse de Facebook în pagină.
- Trimiterea nu aruncă niciodată și nu raportează propriile eșecuri.
- „De câte ori” înseamnă în câte sesiuni a apărut.

**Fișiere:** `src/lib/monitoring/report-error.ts`, noi `src/lib/monitoring/{curata-eroare,trimite-eroare}.ts`,
`src/app/api/erori-client/route.ts`, `src/components/monitoring/AscultaErori.tsx`; `src/proxy.ts`, `next.config` (numărul
build-ului).
**Teste:** curățarea pe exemple cu nume, telefon și email; deduplicarea; limita; zgomotul; e2e cu eroare provocată.
**Risc:** un nume scris liber într-un mesaj de eroare poate scăpa curățării. De aceea păstrarea e scurtă și citește doar
superadminul.

## §6 Unde se opresc oamenii

- `StepForm` trimite deja deschis, salvat, eșuat și închis fără salvare. Adaug `form_step`, la prima ajungere pe fiecare pas.
- Fiecare eveniment primește `deschidere` (id), `formular` și `ecran` (telefon sau desktop). `formular` e nevoie fiindcă
  „Ajustare” și „Pierdere” trimit azi același modul; la fel cele două de la Capcane și cele de la Magazie.
- Pe desktop formularul e o singură pagină, deci acolo ultimul pas e secțiunea atinsă ultima.
- În admin: formular, deschideri, % abandon, pasul la care se opresc; „Conturi reale” sau „Demo”.
- **Limită:** după ce curățarea demo-urilor pornește, abandonul din demo se vede doar pentru ultima zi.

**Fișiere:** `src/components/kit/lib/step-form.ts`, `src/components/kit/StepForm.tsx`, câte un rând în formularele cu modul
comun.
**Teste:** cele existente verifică lista exactă de evenimente și se actualizează; un pas revăzut nu se numără de două ori;
editarea nu trimite nimic.
**Risc:** kitul e folosit de toate formularele. Schimb doar evenimentele, nu navigarea.

## §7 Feedbackul

- Card în Acasă, nu fereastră: „Ce te-a încurcat până acum?”, câmp liber, „Pot să te sun?” Da / Nu. „Gata” trimite,
  „Nu acum” închide. Ambele definitiv, pe orice dispozitiv, fiindcă răspunsul stă în bază.
- Telefonul apare doar la „Da”, completat din profil dacă există (întrebarea 10).
- Apare din a 3-a zi distinctă de folosire, doar proprietarului unei ferme reale. Decide funcția `intreaba_feedback`.
- Dacă salvarea pică, textul rămâne în câmp.

**Fișiere:** noi `src/components/acasa/IntrebareFeedback.tsx`, `src/lib/feedback/`,
`src/lib/supabase/queries/feedback.ts`; `src/components/acasa/Acasa.tsx`.
**Teste:** regula (demo, operator, superadmin, ziua 2, ziua 3, răspuns dat), „Nu acum” nu mai revine, telefon doar la „Da”.

## §8 Pixelul Facebook

- Fără `NEXT_PUBLIC_META_PIXEL_ID` nu se încarcă nimic, bannerul nu apare și CSP rămâne neschimbat.
- Cu ea: banner nou pe kit, cu „Refuz” și „Accept” la fel de vizibile. Fără răspuns înseamnă refuz. Alegerea se schimbă din
  Confidențialitate.
- Bannerul din magazin nu se poate refolosi: are doar „Accept” și e făcut pentru Asociație.
- Evenimente: `PageView`, `Lead`, `CompleteRegistration`, fără niciun parametru al omului. Captarea automată a câmpurilor e
  oprită. Doar pe paginile publice de pe `caietulfermei.ro`, plus `/start/ferma` pentru contul creat.

**Fișiere:** noi `src/lib/marketing/`, `src/components/marketing/`; `src/lib/security/http-headers.js`, `src/app/layout.tsx`.
**Teste:** fără variabilă nu pleacă nicio cerere și CSP e identic; fără acord la fel; după acord, doar cele trei evenimente.
**De știut:** variabila se fixează la build, deci pornirea cere un deploy nou.

---

## Testele și ordinea aplicării

- **Proba SQL locală:** `docs/redesign/lansare/proba-50-local.mjs`, pe PGlite într-un folder temporar, ca la 48 și 49.
  Verifică: migrările de două ori, anularea și reluarea; anonimul și contul obișnuit nu citesc nimic; nimeni nu scrie pentru
  altul; sursa nu se rescrie; excluderile; plafoanele; ștergerea contului ia și rândurile lui.
- **E2e:** `e2e/smoke/lansare-50.spec.ts`. Fără migrare: aplicația merge, pixelul lipsește, UTM se păstrează. Cu
  `LANSARE_MIGRAT=1` și `MASURARE_LOCAL=1`: UTM → cont → fermă → recoltare → rândul din pâlnie; eroare → admin; formular
  abandonat → admin.
- Partea din admin cere contul de superadmin de test (`E2E_SUPERADMIN_EMAIL` / `_PASSWORD`). Fără el se sare, iar raportul o
  spune.
- Probele creează conturi `@example.test` și campanii `test-…` în producție. Nu le șterg și nu apar în cifre.
- `densitate-desktop` și text-în-chenar, la 360 și 1440 px, pe ecranele noi.
- Înainte de fiecare push: `test:critical:unit`, `check:critical`, `check:kit`, `build`. La final `test:e2e:smoke`.

**La lansare** (migrările le aplică cel care a aprobat planul, după publicare, nu Andrei): publicare → cele trei
migrări, în ordine → `/admin/lansare` → o intrare de pe telefon dintr-un link cu UTM → abia apoi pornește reclama. Linkurile reclamei:
`https://caietulfermei.ro/?utm_source=facebook&utm_medium=cpc&utm_campaign=beta-ianuarie&utm_content=poza-1`.

## Riscuri generale

| Risc | Ce fac |
|---|---|
| Măsurarea fără acord poate cere consimțământ | întrebarea 2, de lămurit înainte de reclamă |
| Cineva inundă rutele publice | verificarea originii și plafoane în bază; peste plafon se pierd vizite, nu cade aplicația |
| Blocatoarele de reclame ascund vizitatori | conturile vin din bază, deci rămân exacte |
| Măsurarea strică o pagină | toate apelurile sunt fără așteptare și nu aruncă |
| Migrările blochează `tenants` | doar schimbarea valorii implicite, cu `lock_timeout` 3 s |

---

## Migrările (SQL complet)

**Stadiul SQL-ului:** interogările care calculează conturile, revenirea și abandonul au fost rulate pe producție, doar citire,
și merg. Tabelele, politicile și funcțiile **nu au fost rulate nicăieri**; proba locală e primul pas după aprobare, iar ce
iese de acolo se corectează în migrări și se notează în raport.

### `supabase/migrations/20261230100000_lansare_sursa_vizitei.sql`

```sql
-- Promptul 50, §2 + §3: sursa vizitei și evenimentele vizitatorilor fără cont.
-- NEAPLICATĂ la scriere. Doar aditivă, se poate rula de mai multe ori. Fără ea, aplicația merge ca înainte.
-- Anulare: docs/redesign/lansare/anulare-50.sql.

begin;
set local lock_timeout = '3s';

-- Fermele noi nu mai primesc „Suceava” din oficiu: din cauza valorii implicite, contul nou cu Google sare peste
-- întrebarea „Cum se cheamă ferma?”. Fermele existente nu se schimbă.
alter table public.tenants alter column localitate drop default;

-- Conturile ascunse (demo, operatori din link), pe domeniile noi și pe cele vechi. Oglinda lui `domenii-ascunse.ts`.
create or replace function public.email_cont_ascuns(p_email text)
returns boolean
language sql immutable set search_path = ''
as $f$
  select split_part(lower(btrim(coalesce(p_email, ''))), '@', 2) in (
    'demo.caietulfermei.local', 'demo.zmeurel.local', 'operator.caietulfermei.local', 'operator.zmeurel.local'
  );
$f$;
revoke execute on function public.email_cont_ascuns(text) from public, anon;
grant execute on function public.email_cont_ascuns(text) to authenticated, service_role;

create table if not exists public.evenimente_vizitatori (
  vizitator_id uuid not null,
  eveniment text not null
    constraint evenimente_vizitatori_eveniment_check
    check (eveniment in ('vizita', 'demo_deschis', 'demo_pornit', 'inregistrare_inceputa')),
  zi date not null default ((now() at time zone 'Europe/Bucharest')::date),
  pagina text constraint evenimente_vizitatori_pagina_check check (char_length(pagina) <= 200),
  utm_source text constraint evenimente_vizitatori_source_check check (char_length(utm_source) <= 100),
  utm_medium text constraint evenimente_vizitatori_medium_check check (char_length(utm_medium) <= 100),
  utm_campaign text constraint evenimente_vizitatori_campaign_check check (char_length(utm_campaign) <= 100),
  utm_content text constraint evenimente_vizitatori_content_check check (char_length(utm_content) <= 100),
  referrer text constraint evenimente_vizitatori_referrer_check check (char_length(referrer) <= 200),
  created_at timestamptz not null default now(),
  primary key (vizitator_id, eveniment, zi)
);
create index if not exists evenimente_vizitatori_zi_idx on public.evenimente_vizitatori (zi);
create index if not exists evenimente_vizitatori_created_at_idx on public.evenimente_vizitatori (created_at);
comment on table public.evenimente_vizitatori is
  'Vizitatorii paginilor publice, fără cont: id anonim din browser, cel mult un rând pe eveniment și zi. Fără IP, nume, email.';

create table if not exists public.surse_inscriere (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tenant_id uuid references public.tenants (id) on delete set null,
  vizitator_id uuid,
  utm_source text constraint surse_inscriere_source_check check (char_length(utm_source) <= 100),
  utm_medium text constraint surse_inscriere_medium_check check (char_length(utm_medium) <= 100),
  utm_campaign text constraint surse_inscriere_campaign_check check (char_length(utm_campaign) <= 100),
  utm_content text constraint surse_inscriere_content_check check (char_length(utm_content) <= 100),
  referrer text constraint surse_inscriere_referrer_check check (char_length(referrer) <= 200),
  pagina_intrare text constraint surse_inscriere_pagina_check check (char_length(pagina_intrare) <= 200),
  prima_vizita timestamptz,
  termeni_versiune text constraint surse_inscriere_termeni_check check (char_length(termeni_versiune) <= 20),
  created_at timestamptz not null default now()
);
create index if not exists surse_inscriere_tenant_idx on public.surse_inscriere (tenant_id);
comment on table public.surse_inscriere is
  'De unde a venit contul (prima vizită). Un rând pe cont, scris o singură dată prin noteaza_sursa_inscriere().';

alter table public.evenimente_vizitatori enable row level security;
alter table public.surse_inscriere enable row level security;
revoke all on public.evenimente_vizitatori, public.surse_inscriere from anon, authenticated;
grant select on public.evenimente_vizitatori, public.surse_inscriere to authenticated;

drop policy if exists evenimente_vizitatori_select_superadmin on public.evenimente_vizitatori;
create policy evenimente_vizitatori_select_superadmin on public.evenimente_vizitatori
  for select to authenticated using ((select public.is_superadmin()));

drop policy if exists surse_inscriere_select_superadmin on public.surse_inscriere;
create policy surse_inscriere_select_superadmin on public.surse_inscriere
  for select to authenticated using ((select public.is_superadmin()));

-- Chemată doar de ruta /api/masurare, cu service role. Plafonul pe oră ține și când cineva inundă ruta.
create or replace function public.noteaza_eveniment_vizitator(p_vizitator uuid, p_eveniment text, p_date jsonb default '{}'::jsonb)
returns boolean
language plpgsql security definer set search_path = ''
as $f$
begin
  if p_vizitator is null then
    return false;
  end if;
  if (select count(*) from public.evenimente_vizitatori e where e.created_at > now() - interval '1 hour') >= 3000 then
    return false;
  end if;
  insert into public.evenimente_vizitatori
    (vizitator_id, eveniment, pagina, utm_source, utm_medium, utm_campaign, utm_content, referrer)
  values (
    p_vizitator, p_eveniment,
    left(nullif(p_date ->> 'pagina', ''), 200),
    left(nullif(p_date ->> 'utm_source', ''), 100),
    left(nullif(p_date ->> 'utm_medium', ''), 100),
    left(nullif(p_date ->> 'utm_campaign', ''), 100),
    left(nullif(p_date ->> 'utm_content', ''), 100),
    left(nullif(p_date ->> 'referrer', ''), 200)
  )
  on conflict do nothing;
  return found;
end;
$f$;
revoke execute on function public.noteaza_eveniment_vizitator(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.noteaza_eveniment_vizitator(uuid, text, jsonb) to service_role;

-- Contul își notează singur sursa: doar pentru el, o singură dată, doar în primele 24 de ore și doar un cont real.
create or replace function public.noteaza_sursa_inscriere(p_sursa jsonb default '{}'::jsonb)
returns boolean
language plpgsql security definer set search_path = ''
as $f$
declare
  v_uid uuid := (select auth.uid());
  v_creat timestamptz;
  v_email text;
  v_ferma uuid;
  v_vizitator uuid;
  v_prima timestamptz;
begin
  if v_uid is null then
    return false;
  end if;
  select u.created_at, u.email into v_creat, v_email from auth.users u where u.id = v_uid;
  if v_creat is null or v_creat < now() - interval '24 hours' or public.email_cont_ascuns(v_email) then
    return false;
  end if;
  select t.id into v_ferma from public.tenants t where t.owner_user_id = v_uid order by t.created_at limit 1;
  if v_ferma is null then
    return false;
  end if;
  begin
    v_vizitator := nullif(p_sursa ->> 'vizitator_id', '')::uuid;
  exception when others then
    v_vizitator := null;
  end;
  begin
    v_prima := nullif(p_sursa ->> 'prima_vizita', '')::timestamptz;
    if v_prima > now() or v_prima < now() - interval '91 days' then
      v_prima := null;
    end if;
  exception when others then
    v_prima := null;
  end;
  insert into public.surse_inscriere
    (user_id, tenant_id, vizitator_id, utm_source, utm_medium, utm_campaign, utm_content, referrer, pagina_intrare,
     prima_vizita, termeni_versiune)
  values (
    v_uid, v_ferma, v_vizitator,
    left(nullif(p_sursa ->> 'utm_source', ''), 100),
    left(nullif(p_sursa ->> 'utm_medium', ''), 100),
    left(nullif(p_sursa ->> 'utm_campaign', ''), 100),
    left(nullif(p_sursa ->> 'utm_content', ''), 100),
    left(nullif(p_sursa ->> 'referrer', ''), 200),
    left(nullif(p_sursa ->> 'pagina_intrare', ''), 200),
    v_prima,
    left(nullif(p_sursa ->> 'termeni_versiune', ''), 20)
  )
  on conflict (user_id) do nothing;
  return found;
end;
$f$;
revoke execute on function public.noteaza_sursa_inscriere(jsonb) from public, anon;
grant execute on function public.noteaza_sursa_inscriere(jsonb) to authenticated, service_role;

notify pgrst, 'reload schema';
commit;
```

### `supabase/migrations/20261230110000_lansare_erori_feedback.sql`

```sql
-- Promptul 50, §5 + §7: erorile din browser și întrebarea de feedback.
-- NEAPLICATĂ la scriere. Doar aditivă, se poate rula de mai multe ori. Se aplică după 20261230100000.
-- Anulare: docs/redesign/lansare/anulare-50.sql.

begin;
set local lock_timeout = '3s';

create table if not exists public.erori_client (
  id uuid primary key default gen_random_uuid(),
  amprenta text not null constraint erori_client_amprenta_check check (char_length(amprenta) <= 64),
  sesiune text not null constraint erori_client_sesiune_check check (char_length(sesiune) <= 64),
  sursa text not null constraint erori_client_sursa_check check (sursa in ('ecran', 'fereastra', 'promisiune')),
  mesaj text not null constraint erori_client_mesaj_check check (char_length(mesaj) <= 300),
  stack text constraint erori_client_stack_check check (char_length(stack) <= 2000),
  pagina text not null default '' constraint erori_client_pagina_check check (char_length(pagina) <= 200),
  build text constraint erori_client_build_check check (char_length(build) <= 40),
  browser text constraint erori_client_browser_check check (char_length(browser) <= 80),
  user_id uuid references auth.users (id) on delete set null,
  tenant_id uuid references public.tenants (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint erori_client_o_data_pe_sesiune unique (sesiune, amprenta, pagina)
);
create index if not exists erori_client_created_at_idx on public.erori_client (created_at);
create index if not exists erori_client_user_idx on public.erori_client (user_id);
create index if not exists erori_client_tenant_idx on public.erori_client (tenant_id);
comment on table public.erori_client is
  'Erorile din browser, curățate de date personale înainte de scriere. O dată pe sesiune pentru aceeași eroare și pagină.';

create table if not exists public.feedback_utilizatori (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tenant_id uuid references public.tenants (id) on delete set null,
  stare text not null constraint feedback_utilizatori_stare_check check (stare in ('raspuns', 'nu_acum')),
  mesaj text constraint feedback_utilizatori_mesaj_check check (char_length(mesaj) <= 1000),
  pot_suna boolean,
  telefon text constraint feedback_utilizatori_telefon_check check (char_length(telefon) <= 30),
  created_at timestamptz not null default now(),
  constraint feedback_utilizatori_nu_acum_gol
    check (stare = 'raspuns' or (mesaj is null and pot_suna is null and telefon is null)),
  constraint feedback_utilizatori_telefon_doar_cu_acord check (telefon is null or pot_suna is true)
);
create index if not exists feedback_utilizatori_tenant_idx on public.feedback_utilizatori (tenant_id);
comment on table public.feedback_utilizatori is
  'Răspunsul la „Ce te-a încurcat până acum?”: un rând pe cont, o singură dată. `nu_acum` = nu mai întrebăm.';

alter table public.erori_client enable row level security;
alter table public.feedback_utilizatori enable row level security;
revoke all on public.erori_client, public.feedback_utilizatori from anon, authenticated;
grant select on public.erori_client to authenticated;
grant select, insert on public.feedback_utilizatori to authenticated;

drop policy if exists erori_client_select_superadmin on public.erori_client;
create policy erori_client_select_superadmin on public.erori_client
  for select to authenticated using ((select public.is_superadmin()));

drop policy if exists feedback_utilizatori_select_superadmin on public.feedback_utilizatori;
create policy feedback_utilizatori_select_superadmin on public.feedback_utilizatori
  for select to authenticated using ((select public.is_superadmin()));

drop policy if exists feedback_utilizatori_insert_propriu on public.feedback_utilizatori;
create policy feedback_utilizatori_insert_propriu on public.feedback_utilizatori
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_tenant_owner(tenant_id));

-- Chemată doar de ruta /api/erori-client, cu service role.
create or replace function public.noteaza_eroare_client(p_eroare jsonb, p_user uuid default null, p_tenant uuid default null)
returns boolean
language plpgsql security definer set search_path = ''
as $f$
declare
  v_sesiune text := left(coalesce(p_eroare ->> 'sesiune', ''), 64);
begin
  if v_sesiune = '' or coalesce(p_eroare ->> 'amprenta', '') = '' then
    return false;
  end if;
  if (select count(*) from public.erori_client e where e.created_at > now() - interval '1 hour') >= 300
     or (select count(*) from public.erori_client e where e.sesiune = v_sesiune) >= 10 then
    return false;
  end if;
  insert into public.erori_client
    (amprenta, sesiune, sursa, mesaj, stack, pagina, build, browser, user_id, tenant_id)
  values (
    left(p_eroare ->> 'amprenta', 64), v_sesiune, p_eroare ->> 'sursa',
    left(coalesce(nullif(p_eroare ->> 'mesaj', ''), '(fără mesaj)'), 300),
    left(nullif(p_eroare ->> 'stack', ''), 2000),
    left(coalesce(p_eroare ->> 'pagina', ''), 200),
    left(nullif(p_eroare ->> 'build', ''), 40),
    left(nullif(p_eroare ->> 'browser', ''), 80),
    p_user, p_tenant
  )
  on conflict (sesiune, amprenta, pagina) do nothing;
  return found;
end;
$f$;
revoke execute on function public.noteaza_eroare_client(jsonb, uuid, uuid) from public, anon, authenticated;
grant execute on function public.noteaza_eroare_client(jsonb, uuid, uuid) to service_role;

-- Întrebăm? Doar proprietarul unei ferme reale, fără răspuns dat, din a 3-a zi distinctă de folosire (ora României).
create or replace function public.intreaba_feedback()
returns boolean
language plpgsql stable security definer set search_path = ''
as $f$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or public.is_superadmin() then
    return false;
  end if;
  if exists (select 1 from public.feedback_utilizatori f where f.user_id = v_uid)
     or exists (select 1 from public.farm_members m where m.user_id = v_uid and m.role = 'operator' and m.is_active)
     or not exists (select 1 from public.tenants t where t.owner_user_id = v_uid and not t.is_demo)
     or exists (select 1 from auth.users u where u.id = v_uid and public.email_cont_ascuns(u.email)) then
    return false;
  end if;
  return (
    select count(distinct (e.created_at at time zone 'Europe/Bucharest')::date) >= 3
    from public.analytics_events e
    where e.user_id = v_uid
  );
end;
$f$;
revoke execute on function public.intreaba_feedback() from public, anon;
grant execute on function public.intreaba_feedback() to authenticated, service_role;

notify pgrst, 'reload schema';
commit;
```

### `supabase/migrations/20261230120000_lansare_admin.sql`

```sql
-- Promptul 50, §4 + §5 + §6 + §7: ce citește /admin/lansare. Numai funcții, nicio tabelă nouă.
-- NEAPLICATĂ la scriere. Se poate rula de mai multe ori. Se aplică după 20261230110000.
-- Funcțiile lansare_* chemate de pagină verifică singure superadminul. Cele două ajutătoare (`lansare_conturi_baza`,
-- `lansare_fapte`) nu verifică nimic, deci nu le poate chema niciun utilizator.
-- Anulare: docs/redesign/lansare/anulare-50.sql.

begin;
set local lock_timeout = '3s';

-- Conturile care se numără: proprietari reali. Afară: demo, operatori, superadminul, ferma lui Andrei și, fără
-- `p_cu_test`, conturile excluse din analytics și cele @example.test.
create or replace function public.lansare_conturi_baza(p_cu_test boolean)
returns table (user_id uuid, tenant_id uuid, email text, creat timestamptz)
language sql stable security definer set search_path = ''
as $f$
  select u.id, t.id, u.email::text, u.created_at
  from auth.users u
  join lateral (
    select x.id, x.is_demo, x.exclude_from_analytics
    from public.tenants x where x.owner_user_id = u.id order by x.created_at limit 1
  ) t on true
  left join public.profiles p on p.id = u.id
  where not coalesce(p.is_superadmin, false)
    and not public.email_cont_ascuns(u.email)
    and not t.is_demo
    and t.id <> '99485d6b-f186-49db-a379-bb9a12d34968'::uuid
    and not exists (select 1 from public.farm_members m where m.user_id = u.id and m.role = 'operator')
    and (
      p_cu_test
      or (
        not coalesce(p.exclude_from_analytics, false)
        and not t.exclude_from_analytics
        and lower(coalesce(u.email, '')) not like '%@example.test'
      )
    );
$f$;
revoke execute on function public.lansare_conturi_baza(boolean) from public, anon, authenticated;
grant execute on function public.lansare_conturi_baza(boolean) to service_role;

-- Un rând pe cont creat în perioadă: sursa, ce a notat, dacă a revenit. Ziua 1 = ziua contului, ora României.
create or replace function public.lansare_fapte(p_de date, p_pana date, p_cu_test boolean)
returns table (
  user_id uuid, tenant_id uuid, email text, creat timestamptz, sursa text, campanie text, continut text,
  ferma_numita boolean, recoltari integer, comenzi integer, cheltuieli integer, tratamente integer, parcele integer,
  revenit_2_7 boolean, pot_2_7 boolean, revenit_dupa_7 boolean, pot_dupa_7 boolean, ultima_folosire timestamptz
)
language sql stable security definer set search_path = ''
as $f$
  with cont as (
    select b.*, (b.creat at time zone 'Europe/Bucharest')::date as zi_cont,
      (now() at time zone 'Europe/Bucharest')::date as azi
    from public.lansare_conturi_baza(p_cu_test) b
    where (b.creat at time zone 'Europe/Bucharest')::date between p_de and p_pana
  )
  select
    c.user_id, c.tenant_id, c.email, c.creat,
    case when s.user_id is null then '(necunoscută)' else coalesce(s.utm_source, '') end,
    coalesce(s.utm_campaign, ''), coalesce(s.utm_content, ''),
    not (btrim(t.nume_ferma) in ('', 'Ferma mea') or t.nume_ferma ~ '''s Farm$'),
    (select count(*) from public.recoltari r where r.tenant_id = c.tenant_id and r.demo_seed_id is null)::integer,
    (select count(*) from public.comenzi o where o.tenant_id = c.tenant_id and o.demo_seed_id is null)::integer,
    (select count(*) from public.cheltuieli_diverse h
      where h.tenant_id = c.tenant_id and h.demo_seed_id is null
        and not coalesce(h.is_auto_generated, false) and h.regula_recurenta_id is null)::integer,
    (select count(*) from public.aplicari_tratament a where a.tenant_id = c.tenant_id)::integer,
    (select count(*) from public.parcele q where q.tenant_id = c.tenant_id and q.demo_seed_id is null)::integer,
    f.zile_2_7, c.azi - c.zi_cont >= 1, f.dupa_7, c.azi - c.zi_cont >= 7, f.ultima
  from cont c
  join public.tenants t on t.id = c.tenant_id
  left join public.surse_inscriere s on s.user_id = c.user_id
  cross join lateral (
    select
      coalesce(bool_or((e.created_at at time zone 'Europe/Bucharest')::date - c.zi_cont between 1 and 6), false) as zile_2_7,
      coalesce(bool_or((e.created_at at time zone 'Europe/Bucharest')::date - c.zi_cont >= 7), false) as dupa_7,
      max(e.created_at) as ultima
    from public.analytics_events e where e.user_id = c.user_id
  ) f;
$f$;
revoke execute on function public.lansare_fapte(date, date, boolean) from public, anon, authenticated;
grant execute on function public.lansare_fapte(date, date, boolean) to service_role;

-- Pâlnia, un rând pe sursă, campanie și reclamă. Totalul și filtrul le face pagina.
create or replace function public.lansare_palnie(p_de date, p_pana date, p_cu_test boolean default false)
returns table (
  sursa text, campanie text, continut text, vizitatori integer, demo_deschis integer, demo_pornit integer,
  inregistrare_inceputa integer, conturi integer, ferma_numita integer, prima_inregistrare integer,
  revenit_2_7 integer, pot_2_7 integer, revenit_dupa_7 integer, pot_dupa_7 integer
)
language plpgsql stable security definer set search_path = ''
as $f$
#variable_conflict use_column
begin
  if not public.is_superadmin() then
    raise exception 'DOAR_SUPERADMIN' using errcode = '42501';
  end if;
  return query
  with viz as (
    select coalesce(e.utm_source, '') as s, coalesce(e.utm_campaign, '') as c, coalesce(e.utm_content, '') as k,
      count(distinct e.vizitator_id) as n,
      count(distinct e.vizitator_id) filter (where e.eveniment in ('demo_deschis', 'demo_pornit')) as deschis,
      count(distinct e.vizitator_id) filter (where e.eveniment = 'demo_pornit') as pornit,
      count(distinct e.vizitator_id) filter (where e.eveniment = 'inregistrare_inceputa') as inceput
    from public.evenimente_vizitatori e
    where e.zi between p_de and p_pana and (p_cu_test or coalesce(e.utm_campaign, '') not like 'test-%')
    group by 1, 2, 3
  ), ct as (
    select f.sursa as s, f.campanie as c, f.continut as k,
      count(*) as n,
      count(*) filter (where f.ferma_numita) as numite,
      count(*) filter (where f.recoltari + f.comenzi + f.cheltuieli + f.tratamente + f.parcele > 0) as notat,
      count(*) filter (where f.revenit_2_7) as r2, count(*) filter (where f.pot_2_7) as p2,
      count(*) filter (where f.revenit_dupa_7) as r7, count(*) filter (where f.pot_dupa_7) as p7
    from public.lansare_fapte(p_de, p_pana, p_cu_test) f
    group by 1, 2, 3
  )
  select coalesce(viz.s, ct.s), coalesce(viz.c, ct.c), coalesce(viz.k, ct.k),
    coalesce(viz.n, 0)::integer, coalesce(viz.deschis, 0)::integer, coalesce(viz.pornit, 0)::integer,
    coalesce(viz.inceput, 0)::integer, coalesce(ct.n, 0)::integer, coalesce(ct.numite, 0)::integer,
    coalesce(ct.notat, 0)::integer, coalesce(ct.r2, 0)::integer, coalesce(ct.p2, 0)::integer,
    coalesce(ct.r7, 0)::integer, coalesce(ct.p7, 0)::integer
  from viz full join ct on viz.s = ct.s and viz.c = ct.c and viz.k = ct.k
  order by 4 desc, 8 desc;
end;
$f$;

create or replace function public.lansare_conturi(p_de date, p_pana date, p_cu_test boolean default false)
returns table (
  user_id uuid, creat timestamptz, ferma text, localitate text, email text, telefon text, sursa text, campanie text,
  continut text, recoltari integer, comenzi integer, cheltuieli integer, tratamente integer, parcele integer,
  ultima_intrare timestamptz
)
language plpgsql stable security definer set search_path = ''
as $f$
#variable_conflict use_column
begin
  if not public.is_superadmin() then
    raise exception 'DOAR_SUPERADMIN' using errcode = '42501';
  end if;
  return query
  select f.user_id, f.creat, t.nume_ferma::text, t.localitate, f.email,
    coalesce(nullif(btrim(q.telefon), ''), nullif(btrim(t.contact_phone), ''), nullif(btrim(p.phone), '')),
    f.sursa, f.campanie, f.continut, f.recoltari, f.comenzi, f.cheltuieli, f.tratamente, f.parcele,
    greatest(f.ultima_folosire, u.last_sign_in_at)
  from public.lansare_fapte(p_de, p_pana, p_cu_test) f
  join auth.users u on u.id = f.user_id
  join public.tenants t on t.id = f.tenant_id
  left join public.profiles p on p.id = f.user_id
  left join public.feedback_utilizatori q on q.user_id = f.user_id
  order by f.creat desc;
end;
$f$;

-- „De câte ori” = în câte sesiuni a apărut (aceeași eroare se scrie o dată pe sesiune și pagină).
create or replace function public.lansare_erori(p_de date, p_pana date)
returns table (
  amprenta text, mesaj text, stack text, pagini text[], ori integer, utilizatori integer, build text,
  browsere text[], prima timestamptz, ultima timestamptz
)
language plpgsql stable security definer set search_path = ''
as $f$
#variable_conflict use_column
begin
  if not public.is_superadmin() then
    raise exception 'DOAR_SUPERADMIN' using errcode = '42501';
  end if;
  return query
  select e.amprenta,
    (array_agg(e.mesaj order by e.created_at desc))[1],
    (array_agg(e.stack order by e.created_at desc))[1],
    (array_agg(distinct e.pagina))[1:5],
    count(distinct e.sesiune)::integer,
    count(distinct e.user_id)::integer,
    (array_agg(e.build order by e.created_at desc))[1],
    (array_agg(distinct e.browser))[1:5],
    min(e.created_at), max(e.created_at)
  from public.erori_client e
  where (e.created_at at time zone 'Europe/Bucharest')::date between p_de and p_pana
  group by e.amprenta
  order by max(e.created_at) desc
  limit 200;
end;
$f$;

-- Pe formular și ecran. Se numără doar deschiderile cu id (`deschidere`), puse din promptul 50 încolo.
-- `opriri` = ultimul pas al deschiderilor nesalvate: {"cantitate": 4, "client": 1}.
create or replace function public.lansare_formulare(p_de date, p_pana date, p_demo boolean default false, p_cu_test boolean default false)
returns table (formular text, ecran text, deschise integer, salvate integer, nesalvate integer, opriri jsonb)
language plpgsql stable security definer set search_path = ''
as $f$
#variable_conflict use_column
begin
  if not public.is_superadmin() then
    raise exception 'DOAR_SUPERADMIN' using errcode = '42501';
  end if;
  return query
  with oameni as (
    select b.user_id from public.lansare_conturi_baza(p_cu_test) b where not p_demo
    union
    select t.owner_user_id from public.tenants t join auth.users u on u.id = t.owner_user_id
    where p_demo and split_part(lower(u.email), '@', 2) in ('demo.caietulfermei.local', 'demo.zmeurel.local')
  ), ev as (
    select e.event_name, e.created_at, e.event_data ->> 'deschidere' as d,
      coalesce(e.event_data ->> 'formular', e.module) as f, coalesce(e.event_data ->> 'ecran', '') as x,
      e.event_data ->> 'step' as pas
    from public.analytics_events e
    join oameni o on o.user_id = e.user_id
    where e.event_name in ('open_create_form', 'form_step', 'create_success', 'form_abandoned')
      and e.event_data ->> 'deschidere' is not null
      and (e.created_at at time zone 'Europe/Bucharest')::date between p_de and p_pana
  ), des as (
    select ev.d, min(ev.f) as f, min(ev.x) as x,
      bool_or(ev.event_name = 'create_success') as salvat,
      (array_agg(ev.pas order by (ev.event_name = 'form_abandoned') desc, ev.created_at desc)
        filter (where ev.pas is not null))[1] as ultim
    from ev group by ev.d
  ), pasi as (
    select des.f, des.x, coalesce(des.ultim, '(necunoscut)') as pas, count(*) as n
    from des where not des.salvat group by 1, 2, 3
  )
  select des.f, des.x, count(*)::integer, (count(*) filter (where des.salvat))::integer,
    (count(*) filter (where not des.salvat))::integer,
    coalesce((select jsonb_object_agg(p.pas, p.n) from pasi p where p.f = des.f and p.x = des.x), '{}'::jsonb)
  from des
  group by des.f, des.x
  order by 5 desc, 3 desc;
end;
$f$;

create or replace function public.lansare_feedback(p_cu_test boolean default false)
returns table (
  user_id uuid, creat timestamptz, ferma text, stare text, mesaj text, pot_suna boolean, telefon text, email text
)
language plpgsql stable security definer set search_path = ''
as $f$
#variable_conflict use_column
begin
  if not public.is_superadmin() then
    raise exception 'DOAR_SUPERADMIN' using errcode = '42501';
  end if;
  return query
  select q.user_id, q.created_at, t.nume_ferma::text, q.stare, q.mesaj, q.pot_suna, q.telefon, b.email
  from public.feedback_utilizatori q
  join public.lansare_conturi_baza(p_cu_test) b on b.user_id = q.user_id
  join public.tenants t on t.id = b.tenant_id
  order by q.created_at desc;
end;
$f$;

revoke execute on function
  public.lansare_palnie(date, date, boolean), public.lansare_conturi(date, date, boolean),
  public.lansare_erori(date, date), public.lansare_formulare(date, date, boolean, boolean),
  public.lansare_feedback(boolean) from public, anon;
grant execute on function
  public.lansare_palnie(date, date, boolean), public.lansare_conturi(date, date, boolean),
  public.lansare_erori(date, date), public.lansare_formulare(date, date, boolean, boolean),
  public.lansare_feedback(boolean) to authenticated, service_role;

-- Curățarea tabelelor tehnice (întrebarea 9): chemată din cronul zilnic al metricilor, doar cu service role.
-- Nu atinge nicio dată a fermelor și niciun cont.
create or replace function public.curata_masurarea()
returns jsonb
language plpgsql security definer set search_path = ''
as $f$
declare
  v_vizite integer;
  v_erori integer;
begin
  delete from public.evenimente_vizitatori where created_at < now() - interval '12 months';
  get diagnostics v_vizite = row_count;
  delete from public.erori_client where created_at < now() - interval '90 days';
  get diagnostics v_erori = row_count;
  return jsonb_build_object('vizite', v_vizite, 'erori', v_erori);
end;
$f$;
revoke execute on function public.curata_masurarea() from public, anon, authenticated;
grant execute on function public.curata_masurarea() to service_role;

notify pgrst, 'reload schema';
commit;
```

### `docs/redesign/lansare/anulare-50.sql`

```sql
-- Anularea promptului 50. Întâi se publică aplicația fără el. Tabelele rămân, ca să nu se piardă ce s-a strâns.
begin;
set local lock_timeout = '3s';
drop function if exists public.lansare_palnie(date, date, boolean);
drop function if exists public.lansare_conturi(date, date, boolean);
drop function if exists public.lansare_erori(date, date);
drop function if exists public.lansare_formulare(date, date, boolean, boolean);
drop function if exists public.lansare_feedback(boolean);
drop function if exists public.lansare_fapte(date, date, boolean);
drop function if exists public.lansare_conturi_baza(boolean);
drop function if exists public.curata_masurarea();
drop function if exists public.intreaba_feedback();
drop function if exists public.noteaza_eroare_client(jsonb, uuid, uuid);
drop function if exists public.noteaza_sursa_inscriere(jsonb);
drop function if exists public.noteaza_eveniment_vizitator(uuid, text, jsonb);
drop function if exists public.email_cont_ascuns(text);
alter table public.tenants alter column localitate set default 'Suceava';
notify pgrst, 'reload schema';
commit;
```

---

## Întrebări

1. **Vizitatorii fără cont: tabel separat sau `analytics_events`?** Recomand tabelul separat. În `analytics_events` ar trebui
   slăbite regulile (utilizator și fermă obligatorii) pe care se bazează restul statisticilor.
2. **Numărăm vizitatorii fără să le cerem acordul?** Promptul cere banner doar pentru pixel. Citită strict, legea
   cookie-urilor (506/2004) poate cere acord și pentru id-ul anonim din browser. Recomand: ca în prompt, cu „Nu mă număra” în
   Confidențialitate, dar întreabă un jurist **înainte de reclamă**. Dacă spune nu, același banner cere acordul și pentru
   măsurare, iar cifra vizitatorilor va fi mai mică.
3. **Pagină separată `/admin/lansare`?** Recomand da.
4. **„Fermă creată” devine „au dat un nume fermei”?** Recomand da: altfel pasul e mereu 100%.
5. **În browserul din Facebook punem emailul primul și ascundem Google?** Recomand da. Altfel omul apasă Google și vede o
   eroare.
6. **Scoatem „Suceava” ca localitate implicită pentru fermele noi?** Recomand da. Fermele existente rămân cum sunt.
7. **Linkul „Ajutor” din subsol?** Recomand să ducă la WhatsApp-ul de suport. Pagina `/ajutor` rămâne cum e.
8. **Pornești ștergerea demo-urilor înainte de campanie?** Recomand da: citești proba din jurnalele Vercel, apoi pui
   `DEMO_CLEANUP_MODE=sterge`. Se șterg cel mult 50 pe zi, deci cele 599 cer cam 12 zile. Până atunci, „Se șterg după o zi”
   de pe `/start` nu e adevărat, iar Confidențialitatea nu poate promite asta.
9. **Cât păstrăm?** Recomand vizitele anonime 12 luni și erorile 90 de zile, curățate automat din cronul zilnic al
   metricilor. Funcția șterge doar din aceste două tabele noi. Dacă nu vrei ștergere automată, o scot, iar textul spune altfel.
10. **Întrebarea de feedback: chiar în a 3-a zi sau din a 4-a? Cerem și telefonul?** Recomand în a 3-a zi, fiindcă puțini
    ajung la a 4-a. Telefonul doar la „Da”: conturile cu Google nu au număr, deci altfel n-ai cum să suni.
11. **Tabelul vechi `feedback`** (un rând, din martie, nefolosit de cod) cere notă de la 1 la 5. Recomand să rămână neatins și
    să folosim tabelul nou.
12. **Ascundem tokenurile din adresele trimise la Vercel Analytics?** Azi pagini ca `/invite/<token>` pot ajunge acolo cu
    adresa întreagă. Recomand da: câteva rânduri în `src/app/layout.tsx`.
13. **Adresa din textele legale:** azi e `contact@zmeurel.ro`. Recomand o adresă pe `caietulfermei.ro`, pusă în
    `NEXT_PUBLIC_CONTACT_EMAIL` înainte de reclamă. Tot tu marchezi cu `exclude_from_analytics` conturile tale de probă, ca să
    nu intre în cifre.
