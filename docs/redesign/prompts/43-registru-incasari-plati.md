Model: Opus 5.5 · Effort: high

# Prompt 43 — Registrul-jurnal de încasări și plăți (cod 14-1-1/b), pe model, cu export

## Context

Caietul Fermei (`caietulfermei.ro`). Producția = `main` (`39fa7ae`, promptul 41). Citește `CLAUDE.md` (în special „Banii doar proprietarul” și „Cifrele financiare”), `src/lib/rapoarte/registru-casa.ts` + testul lui, `documentRegistruCasa` din `src/lib/rapoarte/export.ts`, `src/components/rapoarte/BaniDesktop.tsx`, `src/lib/rapoarte/anual/` (Raportul anual + PDF), `docs/redesign/raport-40.md`, `docs/redesign/raport-41.md`.

Prompturile 42 (RLS) și 46 (securitatea operatorului) sunt înaintea ta: pornește de pe `origin/main` de atunci; drepturile din 46 rămân cum le-a lăsat el. Versiunile tale de migrare: `20261214100000` … `20261214199999`. Politicile RLS noi folosesc forma `(select public.current_tenant_id())` (regula din 42).

**Ce există:** `registruCasa` (promptul 35) face o listă lunară: data, explicația, încasare, plată; fără sold, fără document, fără numerar / bancă; exportul e un `.xls` din HTML.

**Ce vrem:** registrul ca în modelul oficial, ca un fermier PFA / II / întreprindere familială (contabilitate în partidă simplă, OMFP 170/2015, cod 14-1-1/b) să-l poată da contabilului sau tipări. Coloanele modelului: Nr. crt. · Data · Documentul (felul, numărul) · Felul operațiunii (explicații) · Încasări: numerar / bancă · Plăți: numerar / bancă. Totalizat lunar, cu total anual (cumulat de la 1 ianuarie). **Verifică modelul și regulile de completare din ordin** (sursă oficială, link în plan) și spune ce diferă de lista de aici.

## Fluxul (obligatoriu)

1. **Întâi planul** în `docs/redesign/plan-43.md`: regulile registrului (ce intră, la ce dată, pe ce coloană), harta surselor de date, ce lipsește în bază și cum completăm, migrarea (SQL complet), ecranele (telefon + desktop), exportul, teste, riscuri, întrebări numerotate cu recomandare. Commit doar cu planul pe `redesign/43` (din `origin/main`), push și **oprește-te**.
2. După aprobare: implementezi pe `redesign/43`, commit + push pe secțiuni, **fără merge în `main`**.
3. Raport `docs/redesign/raport-43.md` cu capturi (telefon 360, desktop 1440 × 900, PDF-ul tipărit).

## §1 Regulile (logică pură, testată, în `src/lib/rapoarte/registru/`)

- **Încasări:** fiecare bani primiți, la **ziua în care au intrat**, nu suma întreagă la final: plata la livrare / avansul, plățile parțiale (`plati_aplicate`), „Încasează” de după livrare, „Pune prețul” cu „Ai primit banii?”, butașii (`incasari_butasi` / echivalentul din bază), vânzările „La poartă”. Numerar sau bancă după metoda notată (Cash → numerar, Transfer → bancă). Fără metodă: spune în plan ce facem (recomandare: numerar, cu marcajul „metodă nenotată” vizibil în ecran, nu în PDF).
- **Plăți:** cheltuielile (`cheltuieli_diverse`, are deja `metoda_plata`), investițiile, lunile din cheltuielile recurente (sunt rânduri obișnuite). Numerar / bancă din metodă.
- **Nu intră:** comenzile Cadou / Consum propriu / Pierdere (fără bani), vânzările neîncasate (până la încasare), rândurile cu descrierea care începe cu „estimare” (estimările din corecturile Zmeurel; în ecran: „N estimări neincluse, X lei”). Întrebare în plan: rândurile automate „Manoperă cules” — sunt plăți reale către culegători (numerar) sau doar cost calculat? Recomandă și spune ce vede fermierul.
- **Materialul săditor intră** (registrul e de bani, nu de profit); Raportul anual rămâne cum e.
- Ordinea: pe zi, apoi după ora înregistrării; numerotarea `Nr. crt.` de la 1 pe an. Totaluri pe lună și cumulate pe an, pe cele 4 coloane. Sumele cu TVA cum sunt pe document (regula din ordin; verifică).
- O singură funcție, folosită de ecran, PDF și Excel. Teste pentru fiecare regulă de mai sus (plată parțială în altă lună decât livrarea, avans + rest, butași, estimare, cadou, metodă lipsă, investiție, recurentă).

## §2 Ce lipsește în bază (migrare aditivă, coloane opționale)

- **Documentul (felul, numărul):** `document_tip` (bon fiscal / factură / chitanță / extras / altul) și `document_nr`, opționale, pe `cheltuieli_diverse`, `investitii` și pe încasare (unde stă metoda plății acum; spune unde). Fără document: coloana rămâne goală, nu se inventează.
- **Metoda pe investiții** (`metoda_plata`, aceleași valori ca la cheltuieli).
- **Antetul registrului:** numele (PFA / II / fermă), CIF / CUI, adresa — opționale, doar proprietarul; caută întâi dacă există deja (Actele fermei, `tenants`); dacă nu, coloane în `tenant_settings` sau în `tenants`, spune în plan.
- Fără migrare (`schema-features`): registrul merge cu ce există, coloanele noi lipsesc.

## §3 Formularele (fără să încetinești telefonul)

- La cheltuială, investiție și încasare: „Plătit: Cash / Card-transfer” (unde nu există deja) și „Document: Bon / Factură / Chitanță · nr.”, **opționale**, într-un rând restrâns („+ Document”), nu un pas nou. Reține ultima metodă aleasă pe utilizator (`localStorage`, prin `src/lib/storage/chei.ts`).
- La „+ Poză bon” existentă, documentul se poate completa în același loc.
- Operatorul nu vede nimic din registru; el notează doar metoda la livrare, ca acum.

## §4 Ecranul și exportul

- Rapoarte → „Registrul de încasări și plăți”: alegi luna sau anul; tabelul pe coloanele modelului, totalurile lunii și cumulul anului, rândurile fără metodă / fără document marcate discret, legătură spre rândul din aplicație (corectezi acolo). Doar proprietarul.
- **Telefon:** listă pe zile cu totalurile sus; tabelul complet doar în export. **Desktop:** `TabelMic` pe kitul de desktop, testul de densitate la 0.
- **Export:** PDF A4 pe orizontală (modelul cu antetul, paginile numerotate, totalurile pe fiecare lună, semnătura „Întocmit”), pe drumul PDF-ului Raportului anual; și Excel (`.xlsx` real dacă e deja o bibliotecă în proiect, altfel `.xls` ca acum; spune în plan). Fișierul: `registru-incasari-plati-2026.pdf`.
- Sub tabel: „Registrul e întocmit din ce ai notat în caiet. Verifică-l cu contabilul înainte să-l depui.”

## Teste

- `npm run test:critical:unit` (regulile §1), `lint`, `typecheck`, `check:kit`, `check:brand`, `build`.
- `npm run test:e2e:smoke` complet + rutele noi în densitate și `text-in-chenar`; un smoke nou pe un demo: încasare parțială în două luni, cheltuială cu document, export PDF descărcat și deschis.

## Reguli

- Local și preview folosesc baza de **PRODUCȚIE** (`ilybohhdeplwcrbpblqw`). Scrieri doar în ferme demo noi. **Nu atinge** ferma `99485d6b-f186-49db-a379-bb9a12d34968` (o poți citi, doar SELECT, ca să verifici că registrul pe 2026 iese coerent cu încasările ei; cifrele în raport).
- Migrări doar aditive; **nu le aplici**. Banii rămân doar ai proprietarului (RLS, RPC-uri).
- Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, apelarea cronurilor, cheile secrete, pachete noi fără motiv scris în plan.
- Dacă te oprești la limita de utilizare, notează în raport ce e gata și ce rămâne, în ordine.

Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
