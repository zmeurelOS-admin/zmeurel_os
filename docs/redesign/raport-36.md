# Raport — promptul 36: restul desktopului + „Zmeurel” scos din cod

Planul aprobat: `docs/redesign/plan-36.md`, cu recomandările la toate cele 15 întrebări, cu modificarea de la
întrebarea 4 (migrarea mesajelor SQL) și cu cele 5 condiții în plus. Branch `redesign/36`, din `origin/main`
(`b47181f`). **Fără merge în `main`.** Fișierele adăugate pe nume (fără `git commit -a`); `public/sw.js` nu e comis.
Niciun pachet nou. O singură migrare, **neaplicată** (§B4).

## Pe scurt

- **Partea A, desktopul (de la 1024 px):**
  - fișa comenzii e compactă: acțiunile într-un rând în capul fișei, restul într-un meniu „⋯”, detaliile pe două coloane;
  - același tipar la Vânzare, Cheltuială, Client, Culegător, Aplicare și Parcelă;
  - Tratamente: Plan, Capcane, Analize și Magazia sunt listă + fișă, cu Tabel unde are sens;
  - calendarul tratamentelor;
  - cinci formulare trec pe o singură pagină;
  - Lucrări, Recoltări, Material săditor și Notificări au listă + fișă și Tabel;
  - fișa parcelei arată profitul estimat.
- **Telefonul (sub 1024 px) nu s-a schimbat.** Componentele noi se randează doar cu `useEsteDesktop()`. Smoke-ul de telefon
  trece neschimbat (vezi „Teste”).
- **Partea B, „Zmeurel” scos din cod:**
  - conturile noi se creează pe `@demo.caietulfermei.local` / `@operator.caietulfermei.local`, iar cele vechi rămân recunoscute;
  - cheile din browser sunt `caiet_*` (cheia veche se preia o singură dată);
  - antetele interne sunt `x-caiet-*`, tag-ul push `caiet-<tip>`, subiectul VAPID = `APP_URL`;
  - `check:brand` pică la orice „zmeurel” din `src/`, `scripts/`, `e2e/`, `public/`, inclusiv în teste și comentarii, în afara excepțiilor cu motiv.
  - **Nimeni nu e deconectat:** cookie-ul Supabase nu s-a atins și nu există cookie-uri cu „zmeurel” în nume.

## Commit-uri

| Commit | Secțiune |
|---|---|
| `f963f7f` | planul |
| `76ab618` | §A1 fișa comenzii compactă + același tipar la celelalte fișe |
| `8d5d33d` | §B2 domeniile conturilor ascunse |
| `32b5724` | §B3 chei, antete, push |
| `bf249c5` | §B1/§B4 ce vede omul, ce rămâne, migrarea mesajelor SQL |
| `0d1c33f` | §B5 `check:brand` pe tot, `CLAUDE.md` |
| `7e16588` | §A2 Tratamente listă + fișă |
| `55b486d` | §A4 formularele rămase pe o pagină |
| `d7121a6` | §A3 calendarul tratamentelor |
| `49c84b6` | §A5 Lucrări, Recoltări, Material săditor, Notificări |
| `5a00a55` | §A6 profitul estimat pe fișa parcelei |
| (ultimul) | e2e de desktop 36, reparațiile găsite de ele, capturile, raportul |

## A. Desktopul

### §A1 Fișa comenzii (și celelalte fișe)

- **`actiuniComanda` (`src/lib/comenzi/actiuni-fisa.ts`)** e o funcție pură, testată, cu condițiile de azi ale butoanelor.
  - Foaia de pe telefon le folosește doar pentru a decide ce buton se arată. **JSX-ul și ordinea butoanelor nu s-au schimbat** (condiția 4: DOM identic, iar `pasi-principali` și `inapoi-foi` trec neschimbate).
- **`asezareDesktop`** decide unde stă fiecare acțiune pe desktop:
  - **acțiunea principală**, după stare:
    - „Pune în livrare”;
    - în livrare, „Marchează livrată” (aceeași confirmare ca „Am livrat-o deja”);
    - livrată și neîncasată, „Marchează încasat”;
  - **în rând:** Editează · Mută · WhatsApp (mesajul pregătit, altfel conversația cu clientul);
  - **în „⋯”:** restul, cu Anulează / Șterge la final, cu roșu.
- **`ActiuniFisa` (kit):** rândul compact plus meniul „⋯”, făcut cu `DropdownMenu` din `radix-ui` (deja instalat).
- **Detaliile** stau pe două coloane de la 1280 px:
  - stânga: cantitatea, prețul, livrarea, adresa, nota și istoricul;
  - dreapta: clientul pe scurt și livrările de azi.
- **Același tipar la celelalte fișe:**
  - **Vânzare:** principala „Marchează încasat azi”; în rând „A dat doar o parte…” și WhatsApp; în meniu Sună, Vezi comanda și Marchează neîncasat.
  - **Cheltuială:** principala Editează; în rând Vezi bonul; în meniu Șterge.
  - **Client:** principala Comandă nouă; în rând Editează și WhatsApp; în meniu Sună, anunțul B2B și Șterge.
  - **Culegător:** principala Adaugă kg azi; în rând Editează; în meniu Sună, Activ / Inactiv și Șterge.
  - **Aplicare:** Marchează făcut / Repetă; Anulează planificarea în meniu.
  - **Parcelă:** „⋯” e acum meniu derulant, nu foaie.
  - La fiecare, foaia de telefon e neatinsă: varianta de desktop nu mai desenează butoanele foii (`inPanou` / `esteDesktop`).
- **La 1280 px**, rândul de acțiuni al comenzii trece pe două rânduri, pentru că fișa e mai îngustă. Butoanele rămân compacte. Testul e2e verifică asta: cel mult două rânduri și niciun buton cât fișa.

### §A2 Tratamente

- **Capcane, Analize, Magazia** sunt listă + fișă (`?id=`), cu Tabel + CSV:
  - capcane: parcelă, tip, bucăți, ultima verificare, capturi în săptămână, stare;
  - analize: prelevată, parcele (toate numele), laborator, stare, buletin;
  - magazia: produs, stoc, unitate, prag, pe terminate, iar valoarea **doar la proprietar**, și în CSV.
  - Fișele sunt paginile / foile de azi: `GrupCapcaneClient`, `ProdusMagazieClient` și `PlanIntregClient` primesc `inPanou`, iar conținutul foii analizei s-a scos în `AnalizaFisaContinut` (același JSX).
  - Adresele vechi (`/tratamente/capcane/<id>`, `/tratamente/magazie/<id>`, `/tratamente/plan/<id>`) duc pe desktop la fila cu elementul ales.
- **Plan:** în stânga „Ce urmează” și planurile, în dreapta planul întreg ales. **Abatere:** o intervenție nu are fișă
  proprie în dreapta. Atingerea ei deschide direct formularul de tratament completat din linie, ca pe telefon, unde „Fă acum” e chiar acțiunea. Planul întreg din dreapta are liniile cu foaia lor (Editează, Mută, Sar peste).
- **Analize, abatere:** raportul unei analize conforme se deschide în fereastra lui (`RaportSheet`, dialog centrat pe desktop), nu în fișă.
- Funcțiile de tabel sunt pure și testate: `src/lib/{capcane,analize,magazie}/tabel.ts`.

### §A3 Calendarul tratamentelor

- Aplicări are acum trei vederi: `Listă · Tabel · Calendar` (`?vedere=calendar`, doar desktop).
- **`calendarTratamente`** (pur, 7 teste):
  - parcelele pe rânduri, săptămânile pe coloane, de la cel târziu 1 martie până la azi + 4 săptămâni;
  - fără săptămâni din anul următor;
  - un punct pe tip: stropire, fertirigare / la sol, planificat;
  - mai multe aplicări în aceeași celulă = un punct cu număr.
- **Interacțiunea:**
  - clic pe o celulă cu o aplicare o deschide în listă; cu mai multe, apare un meniu cu fiecare;
  - calendarul se deschide derulat la săptămâna curentă;
  - fila Făcute / Planificate și filtrul de metodă sunt ascunse în calendar (el arată tot anul).
- **Reparat, găsit de e2e:** la clic, adresa păstra `vedere=calendar`. Cele două scrieri în adresă se suprascriau, iar acum e una singură.

### §A4 Formularele pe o pagină

| Formular | Secțiunile (desktop) |
|---|---|
| Cheltuială / Investiție | Categoria · Suma (Data, Detaliile, Parcela țin locul secțiunii sumei) |
| Tratament | Ce faci · Unde și cu ce · Când (cel din plan rămâne pe pași: are „Salvează · făcut” și „Sar peste”) |
| Am cumpărat | Produsul (ales = un rând cu „Schimbă”) · Cantitatea și prețul |
| Analiză nouă | Parcelele și data prelevării · Prelevarea |
| Montează capcane | Ce capcane · Pe ce parcele · Câte și cât de des |

- Pașii s-au scos în variabile, cu același JSX, deci pe telefon formularele sunt neschimbate.
- `useStepForm`, `clientSyncId`, analytics, `closeGuard` și ecranul de reușită nu s-au atins.
- Tastatura numerică nu se desenează pe desktop, dar ascultă tastele fizice cât nu e deschisă o alegere.
- Testul unitar `FormulareOPagina36.test.tsx` (10 teste) acoperă toate cinci:
  - secțiunile sunt în pagină;
  - „Salvează” e blocat până sunt toate gata;
  - cheia formularului se trimite la salvare (Montează);
  - tastele fizice ajung în sumă (Cheltuiala);
  - pe telefon formularele rămân pe pași.

### §A5 Restul modulelor

- **Lucrări:** listă + fișă (Marchează făcut, Editează, iar Șterge în „⋯”, cu confirmarea în fișă) și Tabel + CSV (data, parcele, ce, cine, stare).
- **Recoltări:** în stânga zilele anului (azi mereu sus), în dreapta fișa zilei: totalul, culegătorii și cântăririle unui culegător, deschise în fereastra lor. Tabelul cuprinde toate cântăririle anului (data, parcelă, culegător, cal. I, cal. II, lei), cu totaluri și CSV.
- **Material săditor:** fișa de desktop e nouă, cu kitul (folder nou în `KIT_RULE_DIRS`), peste aceleași date și acțiuni: Marchează livrată, Editează, Șterge. Are și Tabel + CSV. **Telefonul e neschimbat** (modulul nu e refăcut).
- **Notificări:** listă + notificarea întreagă (Deschide, Marchează citită).
- **Asociația:** rămâne doar cu carcasa (decizia 14).
- Funcțiile de tabel sunt pure și testate: `src/lib/{lucrari,recoltari,vanzari-butasi}/tabel.ts`.

### §A6 Profitul estimat pe fișa parcelei

- Apare doar pe desktop și doar la proprietar (la operator și pe telefon cererea nici nu pornește). Perioada e anul curent.
- Calculul e același ca în Bani (`profitPeParcele`): recoltat, venit estimat, plata culesului, tratamentele din Magazie, rezultatul direct și cheltuielile comune neîmpărțite, cu regula dedesubt.
- Citirea Magaziei și a parcelei fiecărei ieșiri s-a mutat în `src/lib/rapoarte/date-profit.ts`, iar Rapoarte folosește aceeași funcție. Testul arată același rezultat ca `profitPeParcele` pe aceleași date, inclusiv o vânzare din decembrie încasată în ianuarie.

## B. „Zmeurel” scos din cod

### §B2 Domeniile conturilor ascunse

- **Sursa unică** e `src/lib/auth/domenii-ascunse.ts`: `esteEmailDemo`, `esteEmailOperator`, `emailDemoNou`, `emailOperatorNou`. Domeniile vechi rămân recunoscute pentru totdeauna.
- **Toate locurile care creează conturi demo sau operatori** (condiția 1, căutate cu `createUser` / `signUp` / `generateLink` în `src/`, `scripts/`, `e2e/`, `supabase/functions/`):
  - `src/app/api/auth/beta-guest/route.ts` (demo) → `emailDemoNou`;
  - `src/lib/farm-members/operator-link-server.ts` (`hiddenOperatorEmail`, din `operator-link.ts`) → `emailOperatorNou`;
  - nu mai există altele:
    - rutele `/api/demo/seed|reset|reload` doar umplu o fermă existentă, nu creează conturi;
    - `beta-signup` creează conturi reale;
    - scripturile și testele e2e creează conturi `@example.test`;
    - în `supabase/functions` nu se creează conturi.
- **Detectarea demo / operator** trece acum prin funcțiile comune în toate cele 15 locuri care verificau de mână: curățarea demo-urilor, notificările zilnice, bannerul (care folosea `includes`), Mai mult, Setări, Cont, Demo, `/start`, `/start/ferma`, invitația, Primii pași, meniul contului, banda de instalare, Echipa și `scripts/cleanup-demos.ts`.
- **Nicio migrare de domeniu:** nicio funcție, politică sau trigger viu nu compară emailul (cele două apariții în SQL sunt migrări vechi, rulate o dată). Nimic nu s-a rescris în `auth.users`, `profiles` sau `farm_members`.
- **Teste pe ambele domenii (condiția 2):**
  - curățarea demo: selecția, reverificarea, ruta în probă cu un demo nou și unul vechi, operatorii din link pe ambele domenii nu sunt semn de fermă reală, iar un email real nu e demo;
  - notificările zilnice: demo-ul nou e sărit;
  - bannerul: apare pe ambele domenii, nu și la `ion@gmail.com` sau la un operator.
  - **Cronul nu l-am apelat.**
- **Smoke** (`e2e/smoke/demo-domeniu.spec.ts`, rulat pe server real): demo-ul nou are emailul `guest+…@demo.caietulfermei.local` (citit din cookie-ul de sesiune), iar bannerul demo apare.

### §B3 Chei, antete, push

- **Cheile din browser** trec prin `src/lib/storage/chei.ts`: `citesteCheie`, `scrieCheie`, `stergeCheie`. Cheia veche, cu prefixul `zmeurel`, se preia o singură dată.
  - Când stocarea e **blocată sau plină**, nimic nu aruncă (condiția 3, testat): la o stocare plină se întoarce valoarea veche, iar cheia veche rămâne pe loc.
  - Au trecut pe helper 12 chei: ultimul context, primul acces, amânarea notificărilor, instalarea, Primii pași, onboarding, demo în lucru, livrări (2), întrebările planului, `schema-features`, sesiunea de analytics (copiată, deci `session_id` continuă) și coșul asociației.
  - Cheile magazinului lui Andrei rămân.
- **Antetele:** `x-caiet-*`, cu constantele `ANTET` din `src/lib/auth/proxy-headers.ts`. La intrare, proxy-ul șterge **ambele** prefixe venite din browser (testat). Confirmarea pentru ștergeri e citită pe ambele nume.
- **Push:** tag-ul `caiet-<tip>`.
  - **Subiectul VAPID = `APP_URL`** (`https://caietulfermei.ro`; pe local sau pe o adresă `http:` rămâne tot `https://caietulfermei.ro`, pentru că `web-push` cere `https:`, iar Apple refuză `localhost`).
  - **Abonamentele push existente merg mai departe** (condiția 5): ele țin de cheia publică VAPID (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`), care nu s-a schimbat. Subiectul e doar contactul trimis serviciului de push. Testul verifică același `setVapidDetails` cu aceeași cheie.
  - Dacă `VAPID_SUBJECT` e pus pe Vercel, are întâietate; n-am citit variabilele de mediu.
- **Rezervarea Google** (scrisă în bază) are acum prefixul nou; cel vechi e încă recunoscut.
- **Analytics:** niciun eveniment nu conține „zmeurel”, deci nu s-a redenumit nimic.
- **Cache-uri:** niciun nume de cache al service worker-ului nu avea „zmeurel”.
- **`scripts/append-push-sw-import.js`** (depreciat, nefolosit) e șters.

### §B1 / §B4 Ce vede omul și ce rămâne

- Domeniul și numele magazinului lui Andrei au acum o sursă: `src/app/comanda/magazin.ts`, folosită de manifest, proxy și invitația de instalare a magazinului.
- `PLATFORMA_TEHNICA` înlocuiește `ZMEUREL_TECH_PLATFORM`.
- `produse.ts` recunoaște eroarea SQL după începutul mesajului, fără numele platformei.
- **Migrarea `supabase/migrations/20261128100000_mesaje_fara_nume_vechi.sql`** (neaplicată; o aplici tu):
  - `create or replace` doar pe `enforce_tenant_association_approval_superadmin_only()` și `enforce_produse_requires_legal_docs()`;
  - aceeași semnătură, același `security definer` și `search_path = public`, același corp; s-a schimbat doar textul mesajului: „Doar administratorul platformei (superadmin)…” și „Completează documentele legale înainte de publicarea produselor.”;
  - la final `revoke … from public, anon, authenticated` și `grant … to service_role`, ca în `20261121090000_revoke_trigger_functions.sql`.
- **Rămân intenționat:**
  - din bază: tabelele, funcțiile, `zmeurel.permite_*`, bucket-urile și marcajele din notele parcelei (citite și de SQL);
  - nume interne: repo-ul, proiectul Vercel și `package.json`;
  - magazinul lui Andrei;
  - `CONTACT_EMAIL` implicit, semnătura de pe prima pagină și contul de test din `seed-production-test-account.mjs`.
  - Lista completă e în `CLAUDE.md` („Numele platformei”).

### §B5 `check:brand`

- Regulile sunt în `scripts/check-brand-reguli.mjs`, cu excepții pe fișier, fiecare cu motivul ei. Testul `scripts/__tests__/check-brand.test.ts` arată că:
  - pică pe un „zmeurel” nou în cod, test, comentariu, `e2e/`, `scripts/` și `public/`;
  - nu pică în excepții și în `sw.js`;
  - codul de acum trece.
- **`node scripts/check-brand.mjs --lista`:** 256 de apariții rămase. Lista completă, cu motivul fiecăreia, e în `docs/redesign/capturi-36/check-brand-lista.txt`. Pe motive:
  - magazinul lui Andrei: 50 (cod, teste, comentariul din `kit-rules.mjs`);
  - compatibilitate în cod (domeniile vechi, cheile vechi, antetele vechi, rezervarea Google): 7;
  - testele de compatibilitate (curățarea demo, antete, chei, operator, banner, zilnice, invitație): 88;
  - redirecționarea domeniilor vechi: 40 (cod + teste);
  - marcajele din notele parcelei: 13 (cod + teste);
  - contul de test din seed: 23;
  - verificarea însăși și testul ei: 23;
  - listele de domenii din scripturi: 6; adresa preview-ului Vercel și raportul vechi generat: 3;
  - `CONTACT_EMAIL`, semnătura de pe prima pagină, documentul GDPR: 3.

## Teste

- **Unitare** (`npm run test:critical:unit`): **1471 / 1471**. Testele noi:
  - acțiunile fișei și `ActiuniFisa`;
  - domeniile ascunse, curățarea demo (unitar + rută), zilnice, banner, operator-link;
  - cheile din browser, inclusiv stocarea blocată / plină;
  - `proxy-headers` cu ambele prefixe, `send-push` (VAPID, tag);
  - `check-brand`;
  - tabelele Capcane / Analize / Magazia / Lucrări / Recoltări / Material săditor;
  - calendarul, cele cinci formulare pe o pagină, datele profitului.
  - Fișiere de test adăugate în `include`: `src/hooks/__tests__`, `src/lib/storage/__tests__`, `send-push.test.ts`, `scripts/__tests__/check-brand.test.ts`.
- **E2E de desktop** (`e2e/smoke/desktop-36.spec.ts`, demo nou, fără scrieri): **17 / 17**, la 1280 și 1440 px:
  - 16 ecrane fără erori și fără text ieșit din chenar;
  - fișa comenzii compactă cu meniul „⋯”;
  - listă + fișă cu `?id=` la Capcane / Analize / Magazia, iar la Lucrări / Recoltări / Notificări când demo-ul are destule rânduri;
  - Tabel + CSV;
  - calendarul, cu clic → aplicarea;
  - cele 5 formulare se deschid pe o pagină în panou și se închid cu Esc;
  - profitul pe fișa parcelei;
  - la 360 px nimic din toate acestea.
  - **Reparațiile găsite de ele:**
    - titlul antetului se tăia la 1280 px pe Tratamente: acum nu se mai micșorează, iar acțiunile trec pe rândul următor (`SetariUi`);
    - adresa calendarului.
- **Smoke complet** (`npm run test:e2e:smoke`, `next start` pe build-ul final, demo-uri noi): **58 / 58**, în 21,5 minute. Telefonul: `pasi-principali` (19), `inapoi-foi`, `text-in-chenar` la 360 trec **neschimbate**. Trec și `desktop.spec.ts` (34), `desktop-35.spec.ts` și `demo-domeniu.spec.ts`. Ultimele două reparații (titlul antetului, adresa calendarului) au fost făcute înainte de această rulare completă.
- **Înainte de fiecare push:** `lint` (0 erori, 4 avertizări vechi), `typecheck`, `check:kit`, `build`, iar după §B5 și `check:brand` — toate verzi. `check:server-supabase-boundaries` pică deja pe `main`; nu l-am rulat.

## Ce n-am putut testa

- **Material săditor pe desktop cu comenzi:** demo-ul n-are comenzi de butași. Fișa și tabelul sunt acoperite de testele unitare ale funcțiilor (`vanzari-butasi/tabel.ts`), iar ecranul gol e verificat în e2e.
- **Un cont de operator real pe desktop:** prețurile din Magazie și profitul lipsesc la operator, ceea ce e acoperit unitar și prin `enabled`.
- **Abonamentele push reale** după schimbarea subiectului: n-am trimis notificări în producție. Raționamentul și testul sunt mai sus.
- **Migrarea mesajelor SQL:** nu e aplicată, deci textele noi nu sunt încă în bază.
- **Noaptea pe ecranele noi:** se folosesc doar tokenii canonici (`check:kit` verde); n-am făcut capturi de noapte.

## Capturi

`docs/redesign/capturi-36/`: ecranele de la A la 1440 și 1280 px, și la 360 px ca dovadă pentru telefon.

| Ecran | 1440 px | 1280 px | 360 px (telefon) |
|---|---|---|---|
| Comenzi (fișa compactă) | `1440-comenzi_filter_toate.png` | `1280-comenzi_filter_toate.png` | `360-comenzi_filter_toate.png` |
| Tratamente › Plan | `1440-tratamente_tab_plan.png` | `1280-tratamente_tab_plan.png` | `360-tratamente_tab_plan.png` |
| Tratamente › Capcane | `1440-tratamente_tab_capcane.png` | `1280-tratamente_tab_capcane.png` | `360-tratamente_tab_capcane.png` |
| Tratamente › Analize | `1440-tratamente_tab_analize.png` | `1280-tratamente_tab_analize.png` | `360-tratamente_tab_analize.png` |
| Magazia | `1440-tratamente_magazie.png` | `1280-tratamente_magazie.png` | `360-tratamente_magazie.png` |
| Magazia · Tabel | `1440-tratamente_magazie_vedere_tabel.png` | `1280-tratamente_magazie_vedere_tabel.png` | `360-tratamente_magazie_vedere_tabel.png` |
| Calendarul tratamentelor | `1440-tratamente_vedere_calendar.png` | `1280-tratamente_vedere_calendar.png` | `360-tratamente_vedere_calendar.png` |
| Lucrări | `1440-lucrari.png` | `1280-lucrari.png` | `360-lucrari.png` |
| Recoltări | `1440-recoltari.png` | `1280-recoltari.png` | `360-recoltari.png` |
| Recoltări · Tabel | `1440-recoltari_vedere_tabel.png` | `1280-recoltari_vedere_tabel.png` | `360-recoltari_vedere_tabel.png` |
| Material săditor | `1440-vanzari-butasi.png` | `1280-vanzari-butasi.png` | `360-vanzari-butasi.png` |
| Notificări | `1440-notificari.png` | `1280-notificari.png` | `360-notificari.png` |
| Parcele (profitul pe fișă) | `1440-parcele.png` | `1280-parcele.png` | `360-parcele.png` |
| Cheltuială nouă (pe o pagină) | `1440-cheltuieli-Adaugă_cheltuială.png` | `1280-cheltuieli-Adaugă_cheltuială.png` | `360-cheltuieli-Adaugă_cheltuială.png` |

La 360 px vederile de desktop nu există: adresele cu `?vedere=tabel` sau `?vedere=calendar` arată pagina de telefon, ca dovadă că telefonul nu s-a schimbat.

## De făcut de mână

- **Aplică migrarea** `20261128100000_mesaje_fara_nume_vechi.sql`, după verificare.
- Dacă vrei ca subiectul VAPID să fie exact `https://caietulfermei.ro` și pe Vercel, verifică dacă `VAPID_SUBJECT` e pus acolo (dacă e, are întâietate).
