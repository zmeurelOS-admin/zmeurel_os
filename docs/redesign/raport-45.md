# Raport 45: factura din poză și mai multe înregistrări dintr-o frază

Branch `redesign/45`, din `origin/main`. Fără merge în `main`. Migrarea **nu e aplicată**.

## Pe scurt

- §1 (factura din poză) și §2 (fraza) sunt implementate, testate cu răspunsuri simulate și urcate.
- Factura și fraza folosesc acum **Claude**, nu Gemini (`claude-haiku-5-5`, prin cheia și drumul „Din mesaj”).
- **Cele 5 exemple cu apel real au răspuns toate din prima.** Tokenii, costul și ce a citit greșit sunt mai jos.
- **AI-ul e permis doar fermelor din `FERME_AI`** (azi doar ferma `99485d6b-…`): restul nu văd butoanele, iar serverul le
  refuză.

## AI doar pentru fermele din listă

`src/lib/ai/ferme-permise.ts`: `FERME_AI` și `fermaArePermisAI(tenantId)`. O fermă nouă se adaugă în listă (cod și deploy).

- **Server**: `/api/factura-din-poza`, `/api/propuneri`, `/api/parse-order`, `/api/paste-to-*` și `/api/chat` răspund 403
  `AI_NEPERMIS` înainte de limită și de model, deci fără apel și fără rând în `ai_usage_log`. Ferma e cea rezolvată ca până acum,
  și pentru operator. La chat, verificarea e și înaintea trimiterii spre `/propuneri`.
- **Aplicație**: layout-ul trimite doar `areAI`. Fără el nu apar „Din poză”, „Completează din poză”, „Notează dintr-o frază”
  (meniu, bara laterală, Acasă, „Mai mult”, căutare), „Din mesaj” și „Notează-le pe toate”; panoul asistentului nu se montează,
  textele de ecran gol nu mai pomenesc „Din mesaj”, iar `/propuneri` dă 404.
- **De știut**: „Din mesaj” și chatul mergeau și la celelalte ferme; de acum nu mai merg. Nici **demo-ul** și conturile noi nu
  mai văd nimic cu AI. Previzualizările Vercel au aceeași listă.
- **Pentru smoke**: `AI_FERMA_SIMULATA=1` pe un server local tratează demo-ul ca fermă permisă (nu scrie nimic la ferma din
  listă). Pe Vercel variabila e ignorată. `playwright.smoke.config.ts` o pune singur când pornește el serverul.

## Modelul

- `AI_STRUCTURAT_MODEL`, implicit `claude-haiku-5-5`. A răspuns la toate cele 5 cereri, deci nu am trecut la alt model.
- Apelul e cel al „Din mesaj”: `fetch` la API-ul Anthropic cu `ANTHROPIC_API_KEY`. Fără pachete noi. „Din mesaj” rămâne pe
  modelul ei, `claude-haiku-4-5-20251001`; chatul și `AI_GEMINI_MODEL` nu s-au schimbat.
- Schema Zod pleacă întreagă în `output_config.format`, iar răspunsul se verifică tot cu Zod. Testul din
  `src/lib/ai/__tests__/structurat.test.ts` verifică pe schemele reale că nu e goală și că obiectele sunt închise.
- Fără `temperature` (Haiku 5.5 o refuză) și fără „gândire”.
- Limita răspunsului pentru poză a crescut de la 3.000 la **6.000** de tokeni: din cele două documente reiese cam 90 de tokeni
  pe rând, deci o factură de 40 de rânduri nu încăpea. O factură lungă **nu e probată**.

## Tokenii și costul

Măsurate din jurnalul serverului (`[ai-structurat]`). Preț: 0,10 dolari la un milion de tokeni intrare, 0,50 la ieșire.

| Exemplu | Intrare | Ieșire | Durata modelului | Cost |
|---|---|---|---|---|
| Factura cu TVA separat | 2.246 | 421 | 3,8 s | 0,00044 $ |
| Bonul cu transport și reducere | 2.246 | 460 | 2,6 s | 0,00045 $ |
| Fraza cu trei culegători | 2.158 | 385 | 3,4 s | 0,00041 $ |
| Fraza cu tratament și cheltuială | 2.180 | 331 | 2,2 s | 0,00038 $ |
| Fraza cu două vânzări | 2.167 | 278 | 1,9 s | 0,00036 $ |

Cam **0,0004 dolari pe cerere** (0,40 dolari la 1.000 de cereri); toate cele 5 au costat cam 0,002 dolari. Documentele de
probă sunt imagini mici (828 × ~385). O poză de telefon, micșorată la 1600 px, va avea mai mulți tokeni: **nemăsurat**.

## Ce a citit corect și greșit

Răspunsurile întregi sunt în `capturi-45/<nume>.json`.

| Exemplu | Corect | Greșit sau de știut |
|---|---|---|
| Factura cu TVA separat | furnizorul, data, cele 3 denumiri exact, cantitățile, unitățile, prețurile, valorile fără TVA, TVA-ul, totalurile (1.000 / 210 / 1.210) | A **calculat** „valoarea cu TVA” pe rânduri (484; 544,50; 181,50), deși pe document nu e tipărită și i s-a cerut să nu calculeze; cifrele sunt corecte. La număr a pus „seria AGX nr. 0451”, cu cuvinte cu tot; la furnizor și orașul |
| Bonul cu transport și reducere | tot: furnizor, data, numărul 1287, cele 4 rânduri cu cantitate × preț, reducerea cu minus și fără cantitate, totalul 1.180 | nimic. Plata cu cardul de pe bon nu se citește (nu e în schemă): o alege omul |
| „azi Alex 40 kg, Paula 35 și Maria 28 la Maravilla” | 3 recoltări, numele, kilogramele, parcela la toate, ziua de azi | nimic |
| „ieri am stropit parcela 2 … 3 saci … 450 lei” | tratament + cheltuială, ieri la amândouă, „parcela 2”, Switch 1 kg/ha, 3 saci, 450 lei | La „450 lei” a zis sigur „în total”, deși fraza nu o spune. Aplicația tot cere „Suma e corectă” |
| „20 kg lui Ion cu 30 lei … 10 kg la poartă” | 2 vânzări, Ion, 20 și 10 kg, „30” lăsat neclar (pe kg sau total), cash, plata nespusă la a doua | nimic |

## Ce face aplicația cu răspunsurile (în demo-ul nou)

| Exemplu | Pe ecran |
|---|---|
| Factura cu TVA separat | Switch și Mospilan se potrivesc singure (+1 kg; 5 × 100 g = 0,5 kg); NPK cere alegerea produsului (3 × 25 = 75 kg); total = suma rândurilor |
| Bonul | „5x1L” × 2 = 10 l Topas; Merpan cere alegerea; transportul și reducerea sunt doar cheltuială; suma dă 1.180 lei |
| Fraza cu culegătorii | Paula se potrivește; Alex și Maria sunt culegători noi; parcela e în pauză după tratament |
| Fraza cu tratament | „parcela 2” nu există în demo; suma cere „Suma e corectă” |
| Fraza cu vânzări | 30 lei/kg sau 1,50, de confirmat; la poartă: prețul standard de confirmat, plata se întreabă; cultura se alege |

## Ce s-a făcut

**Factura din poză**
- Magazia → „Am cumpărat” → „Din poză”, și Cheltuieli → „+ Poză bon” → „Completează din poză” (cu „Pune și în Magazie”).
- Ruta `/api/factura-din-poza`: la model pleacă doar poza; operatorul primește răspunsul fără bani.
- Potrivirea cu produsele, unitățile și TVA-ul sunt funcții locale, cu teste pe 31 de denumiri.
- Verificare rând cu rând, total față de suma rândurilor, avertisment la factură deja notată, chei contra dublării.

**Mai multe dintr-o frază**
- Pagina `/propuneri`, din Acasă, „Mai mult”, bara laterală, „Din mesaj” și chat.
- Ruta `/api/propuneri`: la model pleacă doar fraza și ziua.
- Banii propuși cer „Prețul e corect” / „Suma e corectă”; „Salvează toate” nu ia rândurile neconfirmate.
- Fiecare rând deschide formularul lui obișnuit, cu cheia rândului.

**Migrarea** `20261216100000_limita_ai_factura_poza.sql`: limită de 5 poze la 10 minute pe om și 20 pe oră pe fermă. În
fișier scrie „NEAPLICATĂ la scriere”. Fără ea, pozele au limita de la text (20 / 100).

## Verificări

După lista de ferme (starea finală):

| Verificare | Rezultat |
|---|---|
| `check:critical` | trece |
| `test:critical:unit` | 271 de fișiere, 2.208 teste, toate trec |
| `typecheck` | curat |
| `lint` | 0 erori, 4 avertismente care existau dinainte |
| `check:kit` | 497 de fișiere, fără abateri |
| `check:brand` | trece |
| `build` | trece |
| Smoke atins, server cu `AI_FERMA_SIMULATA=1` (`ai-45`, `pasi-principali`, `densitate-desktop`, `desktop`, `desktop-35`) | 40 trecute, 1 picat, 1 sărit; cel picat a trecut la rerulare |
| Proba fermei nepermise, server fără variabilă (`AI_SMOKE_NEPERMIS=1`) | trece: fără butoane, `/propuneri` 404, 403 `AI_NEPERMIS` pe propuneri, parse-order, chat, factură |

Testele pe fiecare rută (`ferme-permise.test.ts`): proprietar și operator, fermă permisă și nepermisă; la cea nepermisă nu se
cheamă nici limita, nici modelul. `paste-to-*` sunt probate doar aici, nu și în smoke. Meniul fără AI e în `meniu.test.ts`.

Picarea din smoke: densitatea la 1440 px a prins pe `/rapoarte/parcele` scheletul de încărcare (`h-touch`, din promptul 44,
`ProfitParcelePageClient.tsx`), măsurat înainte să vină datele. Nu l-am schimbat; se poate repeta pe o rețea lentă.

Setul smoke întreg nu l-am rulat. Cele 5 exemple reale sunt de dinaintea listei de ferme, într-un demo; scriptul
`ai-45-exemple.mjs` cere acum serverul pornit cu `AI_FERMA_SIMULATA=1`. Nu am scris nimic la ferma `99485d6b-…` și nu am șters
sau modificat date existente.

## Capturi

[capturi-45/](capturi-45/): telefon (360) și desktop (1440 × 900). Cele **fără** `-simulat` arată răspunsurile reale ale
modelului; cele cu `-simulat`, făcute înainte, au răspunsul scris de mine. `factura-1-document.jpg` și
`factura-2-document.jpg` sunt facturile inventate, marcate „fără valoare”. Frazele sunt cele din prompt.

## Ce diferă de plan

- `ai-45.spec.ts` probează salvarea din poză și din frază cu răspunsuri simulate, deci scrie în demo, nu în ferme reale.

- Pe desktop, lista din frază are doar un rând de unelte (fraza, „Altă frază”, „Salvează toate”), pe toată lățimea, ca
  celelalte pagini de acest fel. Formularele se deschid în panoul lateral.
- Asistentul (chatul) tot nu are buton în aplicație, ca înainte; trimite fraza pe `/propuneri` dacă primește unul.

## De știut

- Vânzarea cere „alege cultura” la fermele cu mai multe culturi și se completează în formular.
- Am rulat `npm run build` de câteva ori; un `next start -p 3000` pornit dinainte (nu de mine) rulează încă peste vechiul
  `.next`. Repornește-l înainte să te uiți în el.
- Poza și fraza ies din aplicație spre Anthropic, ca textul din „Din mesaj”. În Vercel trebuie să existe `ANTHROPIC_API_KEY`
  (nu am verificat).

## Ce rămâne, în ordine

1. O poză reală, făcută cu telefonul, ca să vezi cât de bine citește și câți tokeni are.
2. Aplicarea migrării prin MCP, după ce compar din nou funcția din producție.
3. Merge în `main`.
