# Planul promptului 47 — Asociația pe pauză

Branch `redesign/47`, din `origin/main` (`46b9656`). Acest commit conține **doar planul**. După aprobare implementez pe
același branch, commit + push pe secțiuni, **fără merge în `main`**, apoi raportul `docs/redesign/raport-47.md`.
Nicio migrare, niciun fișier șters, nimic scris în bază.

Ce am citit: promptul, `CLAUDE.md`, tot codul care pomenește Asociația și, din **producție, doar citire** (numărători,
13.12.2026), ce date există.

## Pe scurt

Un singur comutator, `asociatiaActiva()`. Oprit (implicit), Asociația dispare din trei locuri centrale:

1. **rolul** din asociație se citește ca „niciunul”, deci meniul, bara de jos, „Mai mult” și linkurile o pierd deodată;
2. **paginile** (17) răspund 404;
3. **API-ul** (14 fișiere, 25 de metode) răspunde 404 înainte de bază.

Restul sunt texte, două cronuri și testele.

**Ce am găsit în plus față de prompt:**

- **Rezumatul săptămânal e în întregime al Asociației.** Cronul de luni (`farmer-weekly-summary`) numără doar vânzările
  din magazinul asociației. Cât e oprită, nu are ce trimite. Îl opresc întreg.
- **Comutatorul „Săptămâna ta” din Notificări ține doar de acel rezumat**, deși textul lui promite „încasat, livrat,
  cheltuit” (întrebarea 2).
- **Un test din GitHub cumpără din magazinul asociației** (`e2e-checkout.yml`, la fiecare PR și la push pe `main`).
  Fără comutator pornit în el, ar pica la primul PR.
- **Telefonul oricărui proprietar încarcă în avans șase pagini ale Asociației**, chiar dacă nu e membru. Oprit, ar cere
  șase pagini 404 la fiecare intrare. Le scot.

**Ce date există în producție** (rămân toate neatinse):

| Ce | Câte |
|---|---|
| Membri ai asociației | 3, toți administratori |
| Ferme aprobate în magazinul asociației | 5, niciuna demo |
| Produse listate | 3 |
| Comenzi din magazinul asociației | 0 |
| Oferte către asociație | 0 |
| Notificări vechi cu link spre `/asociatie` | 49 (25 necitite), ultima din 15.05.2026 |

Nu rămâne deci nicio comandă sau ofertă deschisă pe care cineva să n-o mai vadă.

---

## §1 Comutatorul

`src/lib/asociatie/activa.ts`:

```ts
export function asociatiaActiva(): boolean {
  return process.env.NEXT_PUBLIC_ASOCIATIE_ACTIVA === '1'
}
```

- Funcție, nu constantă: testele o pot porni pe fișier.
- Orice altă valoare decât `1` (lipsă, `0`, `true`) înseamnă oprit.
- Valoarea se fixează **la build**. Schimbarea variabilei în Vercel cere un deploy nou.

Lângă ea, `src/lib/asociatie/garda.ts`, doar pentru server:

- `cereAsociatiaActiva()` → `notFound()` cât e oprită, pentru pagini;
- `raspunsAsociatieOprita()` → răspuns JSON `404` cât e oprită, altfel `null`, pentru rutele API.

## §2 Navigația

Rolul și aprobarea fermei se opresc la sursă, așa că ecranele nu primesc condiții proprii:

- `getAssociationRole` și `getAssociationRoleForUserId` întorc `null` fără să întrebe baza;
- layout-ul dashboardului trimite `associationShopApproved = false`.

| Unde | Azi | Oprit |
|---|---|---|
| `meniu.ts` | grupul „Asociația” în `meniuDesktop` | funcție nouă `meniuAsociatie(ctx)`, singura sursă; întoarce gol |
| `MaiMultPageClient` | rândul „Gustă din Bucovina”, scris de mână; lista din `?spatiu=asociatie` | rândul vine din `meniuAsociatie`; `?spatiu=asociatie` arată „Mai mult” obișnuit |
| `Sidebar` | schimbătorul Fermă / Asociație și bara asociației pe `/asociatie/*` | dispar (bara asociației cere și rolul, nu doar adresa) |
| `BottomTabBar` | taburile asociației; încarcă în avans 6 pagini `/asociatie/*` | taburile dispar; încărcarea în avans rămâne doar pentru membri |
| Căutarea globală (Ctrl K) | ia intrările din `meniu.ts` | dispare singură |
| `useLastDashboardContext` | un membru revine din Acasă pe `/asociatie` | rămâne în Acasă |
| Acasă | nu are nimic al Asociației | neschimbat |

## §3 Paginile

**Din dashboard (9):** `/asociatie`, `/comenzi`, `/comenzi/[orderId]`, `/livrari`, `/membri`, `/oferte`, `/producatori`,
`/produse`, `/setari`. Toate trec deja prin `requireAssociationAccess()`, în layout și în pagină. Garda intră acolo, ca
prim pas, înainte de sesiune și bază.

**Publice (8):** `/magazin/asociatie`, `/produse`, `/producatori`, `/producatori/[tenantId]`, `/despre`, `/termeni`,
`/confidentialitate`, `/cookies`. Garda intră în layout (azi citește catalogul), în fiecare pagină și în
`generateMetadata` a producătorului, care citește și ea baza.

Detalii:

- **Codul 404 adevărat.** Next răspunde `200` dacă `notFound()` vine după ce pagina a început să se trimită. Garda din
  layout e deasupra lui `loading.tsx`, deci codul trebuie să iasă 404. Testul verifică **codul**, nu doar textul. Dacă
  iese 200, mut oprirea în `proxy.ts`.
- **Titlul paginii** („Gustă din Bucovina — Administrare”) nu rămâne pe pagina 404.
- **Fără sesiune**, `/asociatie` duce la `/login`, iar operatorul ajunge la primul lui modul, ca la orice adresă care nu
  există. Nu schimb regula asta din `proxy.ts`.
- **Pagina 404.** Aplicația nu are una generală: se vede cea implicită din Next, în engleză (întrebarea 1).

`/magazin` (pagina generală) și `/magazin/[id-fermă]` (magazinul fiecărei ferme) rămân. Din prima dispare doar butonul
„Gustă din Bucovina — magazin asociație”.

## §4 API

| Ruta | Oprit |
|---|---|
| `/api/association/**` (14 fișiere, 25 de metode) | 404 |
| `POST /api/shop/order` cu `channel: 'association_shop'` sau `checkoutContext: 'association'` | 404, după citirea cererii, înainte de bază |
| `POST /api/shop/order` pentru magazinul unei ferme | neschimbat |
| `POST /api/admin/tenant-association` (bifa din Admin) | 404 |
| `/api/shop/b2c/**`, `/api/shop/campaign/**` (magazinul lui Andrei) | neatinse |

La `/api/association/**` garda stă în două locuri:

- în `proxy.ts`, înainte de sesiune. Altfel un vizitator fără cont ar primi redirecționare la login, nu 404;
- în fiecare metodă, ca prim rând, ca ruta să fie închisă și dacă cineva schimbă `proxy.ts`.

Un test citește toate fișierele `route.ts` din folder și cere 404 de la fiecare metodă exportată. O rută nouă fără gardă
pică testul.

## §5 Notificări și cronuri

| Ce | Oprit |
|---|---|
| `/api/cron/farmer-weekly-summary` (luni, 04:00 UTC), tipul `weekly_sales_summary` | răspunde „oprit” și nu mai cheamă `generate_farmer_weekly_summary` |
| `/api/cron/farmer-legal-docs-check` (luni, 04:30 UTC) | **proprietarul primește în continuare** „Atestatul expiră / a expirat”. Se sar: delistarea produselor (`association_listed`) și „Atestat expirat la producător” către administratori |
| `createNotificationsForAssociationAdmins`, `sendPushToAssociationAdmins` | ies imediat, fără bază |
| Emailul „Comandă nouă din Magazinul Gustă din Bucovina” | nu mai poate pleca: comanda e refuzată la §4 |
| Notificările de membru, ofertă, listare, producător, livrare | nu mai pot pleca: vin doar din `/api/association/**` |
| Atingerea unei notificări vechi a Asociației | deschide lista de notificări, nu o pagină 404 |

Celelalte șase cronuri nu au nimic al Asociației. `vercel.json` rămâne neschimbat. `demo-tenant-cleanup` citește în
continuare membrii și fermele aprobate: sunt **protecții** la ștergere și nu depind de comutator.

## §6 Textele

| Unde | Azi | Oprit |
|---|---|---|
| Prima pagină | „Pentru asociații: în curând.” | rândul dispare |
| Setări → Actele fermei | „Formularul pentru vânzarea prin asociație” | „Forma juridică, atestatul și contactul” |
| Actele fermei, complete | „Pot fi folosite la magazin și la asociație.” | „Pot fi folosite la magazin.” |
| Actele fermei, jos | „Folosite la magazin și la asociație, când revin.” | „Folosite la magazin, când revine.” |
| Actele fermei, telefon | „Apare la magazin și la asociație, lângă produsele tale.” | „Apare la magazin, lângă produsele tale.” |
| Actele fermei, confirmarea | „Când magazinul și asociația revin, public apar doar…” | „Când magazinul revine, public apar doar…” |
| Setări → Ferma → „Magazinul tău online” | la cele 5 ferme aprobate duce la vitrina asociației | duce la pagina fermei, ca la toate celelalte |
| Admin → Tenanți | coloana „Magazin asociație” și mențiunea din descriere | dispar; valoarea din bază rămâne |
| Descrierea pentru Google (`head.tsx`) | „pentru fermieri și asociații de producători” | „pentru fermieri” |

Textele vechi rămân în cod și revin cu comutatorul pornit.

Am căutat și în onboarding, „Planul tău”, Ajutor, Termeni, Confidențialitate și asistentul AI: nu pomenesc Asociația.
Am căutat și „Rolurile din Asociație” în Admin: nu există acolo, se dau din `/asociatie/membri`, care se închide.

## §7 Ce rămâne neatins

- **Codul Asociației**: `components/association`, `components/shop/association`, `lib/association`, `lib/shop/association`,
  componentele nefolosite din Produse, imaginile din `public/images`.
- **Baza**: tabelele, datele, funcțiile SQL, triggerele, politicile, bucket-urile.
- **Filtrul din Comenzi** care ascunde fermierului comenzile magazinului asociației. Nu există niciuna, iar fără filtru
  una viitoare ar apărea greșit la fermier.
- **Magazinul lui Andrei**: `/comanda`, comenzile lui în Comenzi și Livrări, „Clienți magazin”, „Analiză magazin”.
- **Blocarea `/asociatie` la operatori**, documentul GDPR intern.

**Limită:** cei 3 administratori pot citi în continuare tabelele Asociației direct prin Supabase, cu drepturile de azi.
Interfața și API-ul nostru sunt închise; baza nu se schimbă, cum cere promptul.

## §8 Cum se pornește la loc

1. În Vercel: `NEXT_PUBLIC_ASOCIATIE_ACTIVA=1` (Production și, pentru probă, Preview).
2. Deploy nou.
3. De verificat înainte de a o anunța:
   - atestatele fermelor listate. Delistarea automată a fost oprită, iar triggerul din bază verifică doar la listare.
     Cronul le prinde abia lunea următoare;
   - confirmările din Actele fermei date în pauză: oamenii au bifat textul fără „asociație”.

Pașii intră și în secțiunea scurtă „Asociația (pe pauză, promptul 47)” din `CLAUDE.md`.

`.env.local.example` nu pot să-l citesc sau să-l modific (regulile proiectului blochează fișierele `.env*`). Rândul
`NEXT_PUBLIC_ASOCIATIE_ACTIVA=` îl adaugi tu, dacă îl vrei acolo. Nu e nevoie de el ca Asociația să fie oprită.

## §9 Testele

**Azi:** am rulat testele Asociației pe `main`. Din 205, trec 203. Cele 2 picate sunt din `shop-orders-queries.test.ts`,
despre comenzile magazinului lui Andrei, și picau dinainte. Majoritatea nu intră în `test:critical:unit`.

**Cu comutatorul pornit:** un ajutor, `src/test/asociatie-pornita.ts`, importat doar de testele Asociației. Adaug testele
ei la `test:critical:unit`, ca să nu se strice codul cât stă în pauză. Cele 2 picate rămân în afara lui.

**Cu comutatorul oprit, unitare noi:**

- comutatorul: lipsă, gol, `0`, `true` → oprit; `1` → pornit;
- meniul de telefon, desktop și căutarea fără Asociație, chiar cu rol de administrator;
- cele 17 pagini cheamă garda înainte de orice citire (un test cere garda în fiecare `page.tsx`);
- cele 25 de metode API și bifa din Admin → 404, cu o bază simulată care aruncă eroare dacă e atinsă;
- `/api/shop/order`: canalul asociației 404, magazinul fermei ca înainte;
- cele două cronuri: rezumatul nu cheamă funcția SQL; la acte pleacă doar notificarea proprietarului;
- linkurile notificărilor vechi și textele din §6, în ambele stări.

**Smoke nou**, `e2e/smoke/asociatie-pauza-47.spec.ts`, pe un demo nou:

- meniul, „Mai mult” și Setări fără Asociație, la 360 și la 1440 × 900;
- `/asociatie`, `/asociatie/comenzi`, `/magazin/asociatie`, `/magazin/asociatie/produse` → cod 404;
- `/api/association/settings` și `/api/association/offers` → 404, cu și fără sesiune;
- `/comanda` se deschide ca înainte, `/magazin` fără butonul asociației.

Contul demo nu e membru al asociației, iar pe cel real nu-l pot folosi. Meniul unui **administrator** al asociației îl
verific doar în testele unitare. Dacă vrei, îl vezi tu pe preview, cu contul tău.

**Celelalte teste:** densitatea nu are rutele Asociației. `/asociatie` iese din `capturi-37.spec.ts`. Testele din
`e2e/asociatie` și `e2e/checkout` se sar cât e oprită. `e2e-checkout.yml` primește variabila pornită, la build și la test.

**Pornit, o dată, local:** al doilea build cu variabila `1`, ca să văd că `/magazin/asociatie` răspunde iar. Doar citire,
fără nicio comandă.

La final: `test:critical:unit`, `lint`, `typecheck`, `check:kit`, `check:brand`, `check:critical`, `build`,
`test:e2e:smoke` complet.

## §10 Riscuri

| Riscul | Ce fac |
|---|---|
| O pagină răspunde 200 cu text de 404 | testul verifică codul; rezerva e `proxy.ts` (§3) |
| `/api/shop/order` e comun cu magazinul fiecărei ferme | refuz doar canalul asociației; testele existente ale rutei rămân |
| Cronul actelor oprește și notificarea proprietarului | test separat pe cele două ramuri |
| Comutator pornit din greșeală local schimbă testele | testele „oprit” își pun singure valoarea |
| O aplicație deschisă dinainte cere pagini vechi | fiecare pagină are garda ei, nu doar layout-ul |

## §11 Ordinea commiturilor

1. Comutatorul, gărzile, rolul la sursă și testele lor.
2. Paginile și API-ul, cu testele de 404.
3. Navigația, Admin și textele.
4. Notificările și cronurile.
5. Testele Asociației cu comutatorul pornit, `e2e-checkout.yml`, smoke-ul nou.
6. `CLAUDE.md`, raportul și capturile (360 și 1440 × 900: meniul, Setări, Mai mult, Admin).

Admin cere cont de superadmin, pe care demo-ul nu-l are. Captura lui o fac din componentă, cu date inventate, și o
marchez așa în raport.

---

## Întrebări

**1. Fac o pagină 404 în română?** Azi se vede cea din Next: „This page could not be found.”
*Recomand: da*, una mică („Pagina nu există” și un buton spre început), fără numele platformei, fiindcă apare și pe
magazinul tău. Ar fi pentru orice adresă greșită, nu doar pentru Asociație.

**2. Ascund comutatorul „Săptămâna ta” din Notificări cât e pauza?** Nu mai are ce opri: singurul lui rezumat e cel al
Asociației.
*Recomand: da*, cu același comutator, și din numărătoarea din Setări („N din 13” devine „N din 12”). Preferința
salvată rămâne. Un rezumat săptămânal pentru toate fermele ar fi un prompt separat.

**3. Ce fac cu cele 49 de notificări vechi ale Asociației?** Cea mai nouă e din 15.05.2026.
*Recomand: rămân în listă*, iar atingerea nu mai duce la 404. Ascunderea lor ar cere filtre și în listă, și în numărul
de pe clopoțel, pentru ceva ce se rezolvă cu „marchează citite”.

**4. La cele 5 ferme aprobate, „Magazinul tău online” poate duce la pagina fermei (`/magazin/<id>`)?** Pagina există și
e publică deja, dar fermele acestea n-au avut până acum link spre ea.
*Recomand: da*, ca la toate celelalte ferme. Alternativa e să ascund rândul la ele.
