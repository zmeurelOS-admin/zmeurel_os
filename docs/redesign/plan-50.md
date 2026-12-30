# Planul promptului 50 — pregătirea lansării beta

Branch `redesign/50`, din `origin/main` (`d7e83ea`). **Aprobat și făcut.** Textul de mai jos descrie varianta de acum; ce s-a
făcut efectiv e în `docs/redesign/raport-50.md`.

**Schimbări cerute de Andrei după implementare** (niciun ecran nu mai întreabă omul nimic):

- măsurarea pornește din prima, pe temei de interes legitim; nu există bandă de acord;
- pixelul Meta (§8) e scos de tot: fără acord nu poate porni;
- întrebarea „Ce te-a încurcat până acum?” (§7) e scoasă de tot, cu tabelul și funcțiile ei.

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

**Ordinea:** §2 → §3 → §1 → §6 → §5 → §4 (§7 și §8 au fost scoase). Întâi drumul contului, apoi măsurarea, iar ecranul de admin
după ce există date de arătat.

**Migrări:** trei, toate aditive, în `supabase/migrations/202612301*`. Fără ele aplicația merge ca înainte, iar `/admin/lansare`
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
**Fără întrebări:** temeiul e interesul legitim. În Confidențialitate stau ce se strânge, de ce, cât se păstrează și un
singur buton, „Nu mă număra”: oprește măsurarea (și statistica Vercel) în browserul acela și șterge `caiet_sursa`.

**Teste:** prima pagină publică trimite o singură „vizita” și nu arată nicio bandă; după „Nu mă număra” nu mai pleacă
nimic, nici la reîncărcare; prima vizită rămâne, a doua campanie nu o suprascrie, expiră la 90 de zile, merge cu stocarea blocată, ruta
refuză altă origine și alte evenimente.
**Limite:** dacă omul trece din Facebook în Chrome, sursa se pierde și contul apare ca direct. Reclama se judecă pe
ansamblu, nu pe fiecare cont.

## §4 Pâlnia: `/admin/lansare`

**Recomand pagină separată.** `/admin/analytics` are alte definiții și pornește un calcul pe toate fermele la fiecare
deschidere.

**Ce arată:** perioada, campania și reclama; pâlnia; tabelul pe campanii; conturile noi; „Unde se opresc” (§6); erorile
(§5). Doar superadmin, telefon și desktop compact.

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

## §7 Feedbackul — scos

Rămâne doar rândul „Scrie-mi o problemă sau o sugestie” din Mai mult, care exista. Telefonul din `/admin/lansare` vine
din fermă și din profil.

## §8 Pixelul Facebook — scos

Fără acord nu poate porni. Nu există cod, CSP e ca pe `main`, iar reclama se judecă după `utm_*`.

---

## Testele și ordinea aplicării

- **Proba SQL locală:** `docs/redesign/lansare/proba-50-local.mjs`, pe PGlite într-un folder temporar, ca la 48 și 49.
  Verifică: migrările de două ori, anularea și reluarea; anonimul și contul obișnuit nu citesc nimic; nimeni nu scrie pentru
  altul; sursa nu se rescrie; excluderile; plafoanele; ștergerea contului ia și rândurile lui.
- **E2e:** `e2e/smoke/lansare-50.spec.ts`. Fără migrare: aplicația merge, nu apare nicio bandă, UTM se păstrează. Cu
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
| Măsurarea fără acord poate fi contestată (legea 506/2004, id-ul din browser) | hotărât de Andrei: interes legitim, „Nu mă număra”, fără pixel; de arătat unui jurist |
| Cineva inundă rutele publice | verificarea originii și plafoane în bază; peste plafon se pierd vizite, nu cade aplicația |
| Blocatoarele de reclame ascund vizitatori | conturile vin din bază, deci rămân exacte |
| Măsurarea strică o pagină | toate apelurile sunt fără așteptare și nu aruncă |
| Migrările blochează `tenants` | doar schimbarea valorii implicite, cu `lock_timeout` 3 s |

---

## Migrările

SQL-ul e doar în fișiere, ca să nu existe două variante: `supabase/migrations/20261230100000_lansare_sursa_vizitei.sql`,
`20261230110000_lansare_erori_feedback.sql` (de la „feedback” a rămas doar numele), `20261230120000_lansare_admin.sql`.
Anularea: `docs/redesign/lansare/anulare-50.sql`. Proba: `docs/redesign/lansare/proba-50-local.mjs`.

---

## Întrebări (răspunse)

Răspunsurile date la aprobare și după: 1, 3–7, 9, 12 cum am recomandat; 2 și 10 au fost înlocuite de schimbările de sus;
8 și 13 le face Andrei.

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
