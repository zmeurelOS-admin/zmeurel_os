# Planul 45: Factura din poză → Magazia și mai multe înregistrări dintr-o frază

**Avizat de Andrei pe 14 decembrie 2026**, cu recomandările la toate cele 9 întrebări și cu trei schimbări: banii propuși cer
confirmare (§2.3), variabila nouă de model (§1.2), migrarea aplicată după raport (§4).
Aplicarea migrării **nu** face parte din rularea de implementare.

**Schimbat tot pe 14 decembrie:** factura și fraza merg la Claude, nu la Gemini (deciziile 2 și 4).

## Context

Azi fiecare cumpărătură se scrie de mână, produs cu produs, iar o zi cu trei culegători înseamnă trei formulare. Vrem:
faci poză facturii și primești rândurile gata completate; spui o frază și primești lista înregistrărilor din ea.

**Regula pentru amândouă: AI-ul nu scrie nimic în bază.** Propune, omul verifică fiecare rând și apasă „Salvează”.
Salvarea trece prin drumurile de acum: aceleași funcții, aceleași drepturi, aceleași chei contra dublării.

Branch: `redesign/45`, din `origin/main` (`12b14c2`, după 44, 46 și 47). Nimic pentru Asociație. Fără pachete noi.

## Ce am găsit în cod

1. **Asistentul (chatul) nu se poate deschide.** Butonul lui a fost scos pe 4 aprilie 2026 și nimic din aplicație nu-l
   mai cheamă. Dacă pun lista doar în chat, nu o vede nimeni. De aici pagina din §2.1 (decizia 1).
2. **Modelul din cod, `gemini-2.5-flash`, e pe ducă.** Pagina Google a anunțat o vreme oprirea pe 16 octombrie 2026;
   variantele mai noi ale paginii nu dau o dată, iar în iulie unii au primit „nu mai e disponibil”. Rutele noi au variabila
   lor de model (§1.2).
3. **Chatul trimite modelului o schemă goală.** Biblioteca AI cere Zod 3, proiectul are Zod 4: schema ajunge fără niciun
   câmp, iar forma răspunsului se verifică doar la noi. Am probat local, fără apel la Gemini. Rutele noi transformă
   schema corect (`z.toJSONSchema` + `jsonSchema` din pachetul `ai`), cu un test că schema trimisă nu e goală. Chatul
   rămâne cum e (decizia 9).
4. **„Din mesaj” folosește Claude Haiku, nu Gemini,** și scoate o singură comandă din mesaj.
5. **Limita AI e aceeași pentru orice** (20 de cereri în 10 minute pe om, 100 pe oră pe fermă), fixată în funcția SQL.
   Pentru o limită mai mică la poze trebuie o migrare (§4).
6. **Vânzarea rapidă e mereu plătită și mereu de azi.** Nu știe „ieri” și nu știe „nu a plătit”.
7. `uploadBon` merge doar la proprietar: bucketul `bonuri` e închis pentru operator din promptul 46.

## §1 Factura din poză

### 1.1 Intrările

- **Magazia → „+ Am cumpărat” → „Din poză”.** Formularul se închide și se deschide „Factura din poză”. Niciodată două
  ferestre una peste alta.
- **Cheltuieli → „+ Poză bon” → „Completează din poză”.** Completează pe loc suma, data, furnizorul, categoria și documentul.
  Dacă pe bon sunt și produse de magazie, apare „Pune și în Magazie (3 produse)”, care deschide verificarea cu ce s-a
  citit deja, fără al doilea apel.
- Pe telefon: „Fă poză” (camera) și „Alege din galerie” (factura primită pe WhatsApp). Pe desktop: alegi fișierul.
- O poză = o pagină. A doua pagină se citește separat; fără PDF (decizia 8).

### 1.2 Ruta `/api/factura-din-poza`

Pașii: aceeași origine → utilizator → drept („Scrie” pe Tratamente sau proprietar) → poza e JPEG / PNG / WebP de cel mult
2 MB → limita → Claude → verificarea cu Zod → răspuns. Poza e micșorată înainte cu `prepareBonImage` (1600 px).

- **La model pleacă doar poza și instrucțiunile noastre.** Niciun nume de fermă, produs, client sau preț din bază. Poza
  conține ce e tipărit pe factură, deci și numele tău. Nu se ține și nu apare în jurnale.
- Pentru operator, ruta scoate prețurile și totalul din răspuns înainte să ajungă la telefon.
- Timp maxim 30 de secunde. Răspuns de cel mult 6.000 de tokeni, fără „gândire”; dacă modelul nu acceptă opțiunea, cererea
  se reia fără ea, ca în chat. Textul scris pe factură e tratat ca date, nu ca instrucțiuni.
- **Modelul**: variabila nouă `AI_STRUCTURAT_MODEL`, implicit `claude-haiku-5-5`, pentru factură și pentru frază. Apelul e
  cel al „Din mesaj”: `fetch` la API-ul Anthropic, cu `ANTHROPIC_API_KEY`, fără pachet nou. `AI_GEMINI_MODEL` și chatul nu se
  schimbă.

Schema (Zod; tot ce nu se citește e `null`, nu ghicit):

```ts
const randFactura = z.object({
  denumire: z.string(),
  cantitate: z.number().nullable(),
  unitate: z.string().nullable(),              // cum scrie pe factură: „buc”, „L”, „sac”
  pret_unitar: z.number().nullable(),
  valoare_fara_tva: z.number().nullable(),
  valoare_tva: z.number().nullable(),
  valoare_cu_tva: z.number().nullable(),
  neclar: z.boolean(),                         // greu de citit: rândul se marchează
})
const facturaCitita = z.object({
  fel: z.enum(['factura', 'bon', 'chitanta', 'alt_document', 'necitibil']),
  furnizor: z.string().nullable(),
  data: z.string().nullable(),                 // AAAA-LL-ZZ
  numar: z.string().nullable(),
  moneda: z.string().nullable(),               // alta decât lei: avertisment, fără conversie
  randuri: z.array(randFactura),               // cel mult 40
  total_fara_tva: z.number().nullable(),
  total_tva: z.number().nullable(),
  total: z.number().nullable(),
})
```

### 1.3 Potrivirea cu produsele tale (pe telefon, nu în model)

`potrivesteProdus(denumire, produse)` din `src/lib/factura/potrivire.ts`, funcție pură:

1. Curăță textul: diacritice, punctuație, cuvinte fără rost („erbicid”, „fungicid”, „promo”), prescurtări („îngr.” →
   îngrășământ, „sol.” → soluție, „fl.” → flacon).
2. Scoate mărimea: „1 L”, „5 kg”, „250 ml”, „5 × 1 L”, „sac 25 kg”. O formulă ca „NPK 20-20-20” sau „25 WG” nu e mărime.
3. Compară cuvintele cu Magazia, apoi cu catalogul. Cifrele din nume trebuie să se potrivească: „Switch 62.5 WG” nu e
   alt produs cu alt număr.
4. Încrederea: de la **0,85** și fără alt candidat apropiat, produsul e ales. Între 0,6 și 0,85: „Alege produsul”, cu primii
   trei sus. Sub 0,6: „Produs nou” sau „Alege produsul”.

**Cantitatea** (`cantitateInStoc`): 3 buc × „1 L” = 3 l; 2 bax × „5 × 1 L” = 10 l; 500 ml = 0,5 l. Dacă produsul se ține în kg
și pe factură scrie doar „3 buc”, fără mărime, rândul cere „Câte kg are o bucată?”. Nu se presupune nimic.

### 1.4 Banii

- Prețul rândului e **cu TVA**, adică ce ai plătit. Dacă factura dă doar valori fără TVA, iar diferența până la total e
  exact TVA-ul, îl împart pe rânduri proporțional; bănuții rămași merg pe rândul cel mai mare.
- „Total pe factură: 1.250 lei · Suma rândurilor: 1.230 lei”. La o diferență de peste 0,05 lei apare avertismentul, cu
  „Corectează rândurile” sau „Salvează cu suma rândurilor”. Nu se pune nicio diferență singură.
- Reducerea (rând cu minus) scade din cheltuială și nu intră în Magazie. Transportul și alte rânduri fără produs sunt
  „doar cheltuială”.
- Categoria vine din produs, prin `categorieCheltuiala` (Îngrășăminte / Tratamente). Restul: „Altele”, cu alegere.
- **O cheltuială pe categorie** (decizia 3). Aproape toate facturile au o singură categorie, deci ies o singură cheltuială.
- Data cheltuielii e data documentului și se poate schimba. O dată din viitor sau necitită trebuie aleasă.
- Cu migrarea 43 aplicată (`registruIncasari`) se completează felul documentului și numărul. Metoda de plată o alege omul.

### 1.5 Ecranul

Formularul „Factura din poză”, în pași: **Poza** → **Verifică** → **Gata**.

- **Verifică:** sus furnizorul, data și documentul; apoi un rând pe produs: denumirea de pe factură (mic), produsul potrivit,
  „10 l · 340 lei”. Rândurile de completat sunt marcate și stau primele. Atingi un rând: corectarea ține locul listei, cu
  „Înapoi”. „Scoate” îl dă la o parte, cu „Pune la loc”.
- Jos: totalul, „Trece și la cheltuieli” (pornit la proprietar), „Salvează (4 produse)”, pornit doar când totul e complet.
- **Desktop:** același formular în panoul lateral, cu mărimile de desktop.
- **Operatorul** cu „Scrie” pe Tratamente: doar produsele și cantitățile. Fără prețuri, cheltuială sau poză salvată.

### 1.6 Salvarea

`salveazaFactura` (nou, în `src/lib/supabase/queries/factura.ts`): produsele noi (`creeazaProdusFerma`, care nu dublează
numele) → poza, o dată → cheltuielile (`createCheltuiala`) → câte o intrare în Magazie pe rând, legată de cheltuiala ei.
Refolosește bucățile din `inregistreazaIntrare`.

Cheile vin din cheia formularului: `idDerivat(cheie, poziția rândului)` pentru intrări și `idDerivat(cheieDerivata(cheie),
categoria)` pentru cheltuieli. Poziția e cea de la citire, deci un rând scos nu mută cheile celorlalte. La reîncercare
se scrie doar ce lipsește.

### 1.7 Erorile

| Ce se întâmplă | Ce vede omul |
|---|---|
| Poza nu se poate citi | „Nu se vede bine. Fă poza mai de aproape, cu lumină.” |
| Nu e factură sau bon | „Nu pare o factură sau un bon.” |
| A durat prea mult, fără internet, AI oprit | „Nu am putut citi acum.” |
| Limita atinsă | „Ai citit multe poze. Mai încearcă peste 6 minute.” |

Peste tot: „Încearcă din nou” și **„Completez de mână”**, care păstrează poza.

## §2 Mai multe înregistrări dintr-o frază

### 2.1 Unde

**O pagină nouă, „Notează dintr-o frază” (`/propuneri`)**: un câmp mare, microfonul (dictarea de acum, `ro-RO`, scoasă din
`AiBottomSheet` într-un hook comun) și lista sub el. E pagină, nu foaie, ca formularul obișnuit să se deschidă peste ea.

Se ajunge la ea din:
- **Acasă** și **Mai mult** (pe desktop, bara laterală), prin `src/lib/navigatie/meniu.ts`;
- **Comenzi → „Din mesaj”**: dacă în mesaj sunt mai multe lucruri, „Notează-le pe toate” trimite textul pe pagină. O singură
  comandă merge ca acum;
- **chat**: o frază cu mai multe înregistrări e recunoscută pe server, fără apel la model, și duce pe aceeași pagină. Restul
  chatului nu se schimbă. Se vede doar dacă asistentul primește iar un buton.

Textul trece prin memoria aplicației, nu prin adresă.

### 2.2 Ruta `/api/propuneri`

**La model pleacă doar fraza (cel mult 1.500 de caractere) și ziua de azi.** Nu pleacă parcele, clienți, culegători sau prețuri
din bază; numele spuse în frază pleacă, fiind în ea. Cel mult 12 propuneri; răspuns de cel mult 2.000 de tokeni, limită proprie.
`AI_CHAT_MAX_OUTPUT_TOKENS` rămâne cum e.

```ts
const propunere = z.object({
  fel: z.enum(['recoltare', 'tratament', 'cheltuiala', 'vanzare', 'comanda', 'lucrare', 'necunoscut']),
  text: z.string(),                                    // bucata din frază din care a ieșit
  data: z.string().nullable(),                         // AAAA-LL-ZZ, doar dacă reiese din frază
  persoana: z.string().nullable(),                     // culegătorul sau clientul, cum a fost spus
  parcele: z.array(z.string()),
  produse: z.array(z.object({ nume: z.string(), doza: z.number().nullable(), doza_unitate: z.string().nullable() })),
  cantitate: z.number().nullable(),
  unitate: z.string().nullable(),
  calitate: z.enum(['cal1', 'cal2']).nullable(),
  suma: z.number().nullable(),
  suma_fel: z.enum(['total', 'pe_unitate', 'neclar']).nullable(),
  plata: z.enum(['cash', 'transfer', 'neplatit']).nullable(),
  lucrare: z.string().nullable(),
  nota: z.string().nullable(),
  neclare: z.array(z.string()),                        // câmpurile de care modelul nu e sigur
})
const raspuns = z.object({ propuneri: z.array(propunere) })
```

O listă plată, nu câte o formă pe tip: modelul urmează mai sigur schemele simple. Transformarea pe tipuri o face codul nostru.

### 2.3 Potrivirea și regulile

`src/lib/propuneri/`, funcții pure. Listele se citesc prin drumurile de acum (`citesteDupaDrepturi`).

- **„la Maravilla”, când ai trei parcele Maravilla**: nu aleg eu. Rândul cere parcela, iar după ce o alegi o dată apare „Pune
  Maravilla 1 la toate 3”. La fel pentru „parcela 2”, dacă nu e un singur nume care se potrivește.
- **Culegătorul** se caută după prenume. Doi Alex: „alege”. Niciunul: „nou”, cu tarif obligatoriu. Fără tarif: „Ce tarif are
  Alex?”, ca acum.
- **Cantitatea nespusă** rămâne goală și rândul e de completat.
- **Banii propuși nu trec singuri.** Când prețul nu e spus limpede, rândul rămâne **De completat** până atingi **„Prețul e corect”**
  sau îl schimbi. „Salvează toate” nu ia niciun rând cu bani neconfirmați. Se aplică la:
  - **„20 kg cu 30 lei”**: pragurile tale de preț aleg între 30 lei/kg și 30 lei în total, iar rândul arată „30 lei/kg · total
    600 lei”. Dacă trec amândouă sau niciuna, alegi tu.
  - **vânzarea sau comanda fără preț spus**: prețul clientului sau cel standard, cu numele lui lângă. Fără niciunul, câmpul e gol.
  - **cheltuiala cu suma neclară** („3 saci cu 450 lei fiecare sau toți?”).

  Preț spus limpede înseamnă că în frază scrie „lei pe kilogram”, „lei/kg” sau „în total”. Se verifică local, pe textul frazei, nu
  se ia de bun ce zice modelul. Confirmarea ține de prețul arătat: dacă se schimbă prețul, cantitatea sau clientul, se cere din nou.
- **Plata nespusă** la vânzare: „A plătit?”, obligatoriu. Neplătit → devine comandă, nu vânzare rapidă (aceea e mereu plătită).
- **„ieri” la vânzare**: rândul rămâne „De completat”, cu „A fost azi” sau „Scoate” (decizia 6).
- **„3 saci de îngrășământ cu 450 lei”**: cheltuială la Îngrășăminte, 450 lei, cu „Suma e corectă”. Nu intră în Magazie, fiindcă nu știu ce produs e
  și cât are sacul.
- **Tratamentul**: „1 kg/ha” are nevoie de suprafața parcelei; fără ea, de completat. `TratamentStepForm` primește ziua („ieri”).
- **Drepturile**: rândul pe un modul fără „Scrie” apare cu „Nu ai drept” și nu se salvează. Vânzările și cheltuielile sunt
  doar ale proprietarului.
- **Ce n-am înțeles** rămâne în listă, cu textul lui. Nu dispare nimic pe tăcute.

### 2.4 Lista

- Fiecare rând: iconița felului, „Alex · 40 kg · Maravilla 1 · azi”, starea (**Gata** / **De completat** / **Nu ai drept** /
  **Salvat** / **Nu s-a salvat**), „Scoate”.
- Atingi rândul: se deschide **formularul lui obișnuit**, completat. Salvat de acolo, rândul devine „Salvat”.
- **„Salvează toate (N)”** ia doar rândurile „Gata”, pe rând: recoltările întâi (fac stocul), apoi comenzile și vânzările, apoi
  tratamentele, cheltuielile, lucrările. Dacă unul pică, celelalte rămân salvate, iar el arată eroarea și „Încearcă din nou”.
- **Fără dublare**: fiecare rând are cheia `idDerivat(cheia listei, poziția)`, aceeași din listă și din formular, iar butonul e
  blocat cât lucrează. Lista se ține în `sessionStorage`, pe utilizator, deci o reîncărcare păstrează cheile.
- **Desktop**: bară de unelte, listă compactă, formularul în panoul lateral.

Modificări mici, opționale, în formularele existente: `useStepForm` primește o cheie din afară; `TratamentStepForm` ziua;
`VanzareRapidaForm` valori de pornire; `CheltuialaStepForm` furnizorul, poza și documentul. Fără ele, totul merge ca azi.

## §3 Limite și costuri

| | Pe om | Pe fermă | Estimare pe cerere |
|---|---|---|---|
| Poză (`factura_poza`) | 5 în 10 minute | 20 pe oră | ~2.000 de tokeni intrare, ~1.000 ieșire |
| Frază (`propuneri`) | 20 în 10 minute | 100 pe oră | ~900 intrare, ~300 ieșire |

Costul: `claude-haiku-5-5` are 0,10 dolari la un milion de tokeni intrare și 0,50 la ieșire (cereri sub 100.000 de tokeni).
Cifrele din tabel sunt estimările de dinainte; cele măsurate sunt în raport.

## §4 Migrarea

Una singură, `20261216100000_limita_ai_factura_poza.sql`: `check_and_log_ai_usage` primește limita mică pentru `factura_poza`;
restul rămân la 20 / 100. Fără tabele, coloane sau politici noi.

- Pornesc de la corpul funcției **din producție** (citit prin MCP, doar citire), cu liniile schimbate marcate `-- 45:`, și închei cu
  `revoke` / `grant`. Anularea stă în comentariile ei.
- În fișier scrie „NEAPLICATĂ la scriere”.
- Intră în testul care compară migrările cu producția (`src/lib/security/__tests__/migrari-financiare.test.ts`): fără liniile
  `-- 45:`, corpul are același `md5(prosrc)` ca în producție.
- **O aplică Claude, prin MCP, abia după raport.** Înainte de aplicare compar din nou funcția din producție; dacă s-a schimbat între
  timp, mă opresc și spun.

**Fără migrare totul merge**, doar că pozele au limita de la text. `schema-features` nu se schimbă.

## §5 Testele

- **Unitare** (în `vitest.critical.config.ts`): 25+ denumiri de facturi agricole, inclusiv perechi care nu trebuie confundate;
  mărimi și unități; TVA și totaluri; **banii neconfirmați** („Salvează toate” nu ia rândul până la „Prețul e corect”, iar o
  schimbare de preț, cantitate sau client cere confirmarea din nou); cele trei fraze din prompt, cu răspunsuri simulate; cheile derivate; drepturile;
  rutele cu modelul simulat (nu pleacă date de fermă, operatorul nu primește prețuri, limita, timpul depășit, schema nu e
  goală).
- **Smoke nou**, `ai-45.spec.ts`, cu `page.route` pe cele două rute, într-un demo nou: poză → 3 rânduri → salvare → Magazia arată
  stocul; frază → 3 recoltări, o singură dată la dublu click; o eroare la al doilea rând, apoi „Încearcă din nou”.
- `/propuneri` și panoul facturii intră în testul de densitate (țintă 0) și în `KIT_RULE_DIRS`.
- La final: `test:critical:unit`, `lint`, `typecheck`, `check:kit`, `check:brand`, `build`, `test:e2e:smoke` complet.
- **Apeluri reale la Claude**: doar cele 5 exemple din raport, cu facturi inventate (primul e și proba modelului implicit).

Nu scriu nimic la ferma `99485d6b-…`; nu comit `public/sw.js`; fără `git commit -a`; fără merge în `main`.

## §6 Riscuri

- **O cifră citită greșit** (1 în loc de 7): de aceea totalul față de suma rândurilor, rândurile marcate și confirmarea omului. O
  factură fără total nu are această verificare; scrie asta pe ecran.
- **Poza și fraza ies din aplicație** spre Anthropic, ca textul din „Din mesaj”.
- **Aceeași factură pusă de două ori**, din două poze: cheile nu o prind; de aici avertismentul (decizia 7).
- **Produs nou în kg sau litri**: unitatea nu se mai schimbă după prima intrare. Ecranul o arată înainte de salvare.
- **Dictarea** scrie uneori numerele greșit; de aceea cantitatea se vede mare pe rând.

## Ordinea lucrului

1. Proba modelului implicit; migrarea (neaplicată), apelul comun la model cu schema corectă, testele lor.
2. §1: potrivirea și unitățile → ruta → ecranul → salvarea → Cheltuieli.
3. §2: schema și regulile → ruta → lista → formularele → intrările.
4. Smoke, densitate, raportul cu capturi (360 și 1440 × 900), `CLAUDE.md` și `docs/ai-chat-widget.md`.

5. După raport: aplicarea migrării prin MCP.

Commit și push după fiecare secțiune, fără merge în `main`.

## Deciziile

1. **Unde se scrie fraza**: pagina „Notează dintr-o frază”, din Acasă, Mai mult și „Din mesaj”. Chatul doar trimite la ea și rămâne
   fără buton.
2. **Modelul**: `AI_STRUCTURAT_MODEL`, implicit `claude-haiku-5-5` (Claude Haiku), prin aceeași cheie și același drum ca „Din
   mesaj”, probat cu apeluri reale. Chatul și `AI_GEMINI_MODEL` nu se schimbă. Înlocuiește prima alegere, un model Gemini.
3. **Cheltuielile facturii**: una pe categorie, cu numărul facturii pe fiecare. În Registru, o factură amestecată are două rânduri cu
   același număr.
4. **Fraza** merge la Claude, prin același apel comun ca factura (`src/lib/ai/structurat.ts`).
5. **Vânzarea fără preț spus**: prețul clientului sau cel standard, doar ca propunere. Rămâne „De completat” până la „Prețul e
   corect”.
6. **Vânzarea de ieri** nu se salvează cu data greșită: „A fost azi” sau „Scoate”. Vânzările în urmă nu intră aici.
7. **Aceeași factură** (același furnizor și număr): „Factura 123 e deja notată pe 3 decembrie”, cu „Salvează oricum”. Cere migrarea 43.
8. **Mai multe pagini sau PDF**: nu acum. O poză, o pagină.
9. **Schema goală din chat**: nu se repară aici.
10. **AI doar pentru fermele din `FERME_AI`** (`src/lib/ai/ferme-permise.ts`, azi doar `99485d6b-…`), înainte de merge. Serverul
    hotărăște: `/api/factura-din-poza`, `/api/propuneri`, `/api/parse-order`, `/api/paste-to-*` și `/api/chat` răspund 403
    `AI_NEPERMIS` înainte de limită și de model (ferma e cea de acum, și pentru operator). Layout-ul trimite aplicației doar
    `areAI`; fără el nu apar „Din poză”, „Completează din poză”, „Notează dintr-o frază”, „Din mesaj” și „Notează-le pe toate”,
    iar `/propuneri` dă 404.

## Fișiere principale

Noi: `src/lib/factura/`, `src/lib/propuneri/`, `src/lib/ai/structurat.ts`, `src/app/api/factura-din-poza/`,
`src/app/api/propuneri/`, `src/components/factura/`, `src/components/propuneri/`, `src/app/(dashboard)/propuneri/`.
Atinse: `AmCumparatStepForm`, `CheltuialaStepForm`, `TratamentStepForm`, `VanzareRapidaForm`, `kit/StepForm` (cheia din afară),
`ComenziDinMesajSheet`, `chat-post-handler.ts` (doar recunoașterea), `AiBottomSheet` (doar microfonul și trimiterea),
`navigatie/meniu.ts`, `farm-members/access.ts` (`/propuneri` permis operatorului, cu dreptul verificat pe fiecare rând).

## Surse (modele și prețuri)

[Modele Claude și prețuri](https://platform.claude.com/docs/en/about-claude/pricing) · despre Gemini (chatul):
[Modele retrase](https://ai.google.dev/gemini-api/docs/deprecations?hl=en)
