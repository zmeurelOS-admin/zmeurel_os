# Raport 45: factura din poză și mai multe înregistrări dintr-o frază

Branch `redesign/45`, din `origin/main`. Fără merge în `main`. Migrarea **nu e aplicată**.

## Pe scurt

- §1 (factura din poză) și §2 (fraza) sunt implementate, testate cu răspunsuri simulate și urcate.
- **Cele 5 exemple cu apel real la Gemini nu sunt făcute.** Modelul `gemini-3.5-flash-lite` nu a fost probat și nu am
  tokeni măsurați. Motivul și pașii sunt mai jos.

## Ce lipsește: apelurile reale

Prima probă (`factura-1`) a primit 502 „Nu am putut citi acum” în 0,6 secunde, iar jurnalul serverului a rămas gol. Din cod,
asta se întâmplă doar când serverul nu are `GOOGLE_GENERATIVE_AI_API_KEY`: celelalte erori se scriu în jurnal, deci cererea
nu a ajuns la Google. N-am deschis fișierele `.env` (accesul mi-a fost refuzat), deci nu am confirmarea din fișier. Am adăugat
linia `fara_cheie` în jurnal, ca data viitoare să se vadă direct.

Ca să se termine:

1. Pune `GOOGLE_GENERATIVE_AI_API_KEY` în `.env.local`.
2. `npm run build`, apoi `npx next start -p 3045` (pe 3000 rulează un server mai vechi).
3. `node scripts/ai-45-exemple.mjs http://localhost:3045`

Scriptul face un demo nou, trimite 2 facturi inventate și cele 3 fraze din prompt și salvează răspunsurile și capturile în
`capturi-45/`. Nu apasă „Salvează”. Se oprește dacă prima probă nu răspunde. Tokenii și durata apar în jurnalul serverului,
pe liniile `[ai-structurat]`.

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

## Modelul și costul

- Modelul din cod: `AI_GEMINI_STRUCTURAT_MODEL`, implicit `gemini-3.5-flash-lite`. **Neprobat.** Chatul și `AI_GEMINI_MODEL`
  nu s-au schimbat.
- Tokeni: **nemăsurați.** Estimările din plan rămân: o poză cam 2.000 intrare și 1.000 ieșire, o frază cam 900 și 300.

## Verificări

| Verificare | Rezultat |
|---|---|
| `typecheck` | curat |
| `lint` | 0 erori, 4 avertismente care existau dinainte |
| `check:kit` | 497 de fișiere, fără abateri |
| `check:brand` | trece |
| `test:critical:unit` | 270 de fișiere, 2.169 de teste, toate trec |
| `build` | trece |
| `e2e/smoke/ai-45.spec.ts` | 3 din 3: poza → Magazia arată stocul; fraza → 3 recoltări, o singură dată la dublu click, cu reîncercare; densitate de desktop 0 |
| `test:e2e:smoke` complet, apoi rerulare | vezi mai jos; la final nu rămâne niciun test picat |

**Smoke.** Rularea completă (53 de minute): 73 trecute, 4 picate, 35 nerulate (cele de după o picare, în același fișier),
31 sărite (cer variabile de mediu pentru alte probe). Cele 4:

| Picare | Cauza | Ce am făcut |
|---|---|---|
| `desktop.spec.ts`, bara laterală | voită: a apărut „Notează dintr-o frază” după Acasă | testul așteaptă intrarea nouă |
| `parcele-44`, „fără migrare” | coloanele migrării 44 există în bază, deci testul nu mai are sens aici | rulat cu `PARCELE_MIGRAT=1` |
| `desktop-35`, 14 ecrane la 1280 px | depășire de timp (2 minute) | rerulat, trece |
| `desktop-36`, pornirea demo-ului | demo-ul n-a fost gata în 90 de secunde | rerulat, trece |

Rerularea celor patru fișiere plus `ai-45`, pe build-ul final: 42 trecute, 1 sărit, 1 picat (același motiv cu bara laterală,
la 900 px); după actualizarea testului trece.

Testul smoke rulează **fără migrarea 45**, cu rutele AI simulate în browser. Toate scrierile au fost în demo-uri noi. Nu am
scris nimic la ferma `99485d6b-…` și nu am șters sau modificat date existente.

## Capturi

[capturi-45/](capturi-45/): telefon (360) și desktop (1440 × 900). **Cele cu `-simulat` au răspunsul modelului scris de
mine**; arată ce face aplicația cu el, nu ce citește Gemini. `factura-1-document.jpg` și `factura-2-document.jpg` sunt
facturile inventate, marcate „fără valoare”.

Ce se vede la exemplele din prompt, pe datele demo-ului:

| Exemplu | Ce face aplicația |
|---|---|
| Factura cu TVA separat | TVA-ul intră pe rânduri, suma dă 1.210 lei; „3 sac × 25 kg” = 75 kg; un produs necunoscut cere alegerea |
| Bonul cu transport și reducere | „5x1L” × 2 = 10 l; transportul și reducerea sunt doar cheltuială; suma dă 1.180 lei |
| „Alex 40 kg, Paula 35 și Maria 28 la Maravilla” | Paula se potrivește; Alex și Maria sunt culegători noi; parcela e în pauză după tratament |
| „stropit parcela 2 … 3 saci … 450 lei” | „parcela 2” nu există în demo; suma cere „Suma e corectă” |
| „20 kg lui Ion cu 30 lei … 10 kg la poartă” | 30 lei/kg (sau 1,50), de confirmat; la poartă: prețul standard, plata se întreabă |

## Ce diferă de plan

- `ai-45.spec.ts` probează salvarea din poză și din frază cu răspunsuri simulate, deci scrie în demo, nu în ferme reale.

- Pe desktop, lista din frază are doar un rând de unelte (fraza, „Altă frază”, „Salvează toate”), pe toată lățimea, ca
  celelalte pagini de acest fel. Formularele se deschid în panoul lateral.
- Asistentul (chatul) tot nu are buton în aplicație, ca înainte; trimite fraza pe `/propuneri` dacă primește unul.

## De știut

- Vânzarea cere „alege cultura” la fermele cu mai multe culturi și se completează în formular.
- Am rulat `npm run build` de câteva ori; un `next start -p 3000` pornit dinainte (nu de mine) rulează încă peste vechiul
  `.next`. Repornește-l înainte să te uiți în el.
- Cheia Gemini pe planul gratuit lasă Google să folosească ce trimitem; merită verificat în contul Google.

## Ce rămâne, în ordine

1. Cheia în `.env.local` și cele 5 exemple reale; dacă modelul implicit nu răspunde, alt model, notat aici.
2. Completarea secțiunii „Modelul și costul” cu tokenii măsurați.
3. Aplicarea migrării prin MCP, după ce compar din nou funcția din producție.
4. Merge în `main`.
