Model: Opus 5.5 · Effort: high

# Prompt 38 — Bani corecți: validări, manopera automată, cheltuieli recurente, raportul financiar anual + scriptul de corecturi pentru ferma Zmeurel

Salvează întâi acest prompt, întreg, în `docs/redesign/prompts/38-financiar.md`.

## Context

Caietul Fermei (`caietulfermei.ro`, fost Zmeurel OS). Next.js App Router, TypeScript, Tailwind, shadcn/ui, Supabase (RLS, `current_tenant_id()`), Vercel. Repo `zmeurelOS-admin/zmeurel_os`, producția = `main`. Înainte de plan, citește `CLAUDE.md`, `docs/redesign/` (deciziile despre comenzi, recoltări, bani) și ultimele rapoarte.

Pe 2 decembrie 2026, Andrei a făcut analiza financiară a sezonului pentru ferma lui, Zmeurel (`99485d6b-f186-49db-a379-bb9a12d34968`). A comparat datele din platformă cu extrasele bancare și cu comenzile din Gmail. Platforma arăta venituri de 61.823 lei și profit de ~43.000 lei. Realitatea: 74.253 lei venituri, 46.903 lei cheltuieli, 27.350 lei profit.

Diferențele au trei cauze, toate în produs:

1. Vânzări fără preț. 395,75 kg au fost salvate cu `pret_lei_kg = 0`: 253,94 kg din importul WhatsApp din 22.11.2026 („agregat”) și 141,81 kg din comenzi introduse fără preț. Alte 21,5 kg au prețuri tastate greșit (3 și 5 lei/kg). Nimic nu a avertizat.
2. Manopera de cules incompletă. Culegătorii Alex și Andrei au `tarif_lei_kg = 0`, iar unele recoltări ale Paulei au `pret_lei_pe_kg_snapshot = 0`. Valoarea muncii din recoltări este 7.900 lei, deși la 5 lei/kg ar trebui să fie 12.367 lei. Cheltuiala automată `[AUTO_MANOPERA]` lipsește pentru multe zile: toată luna iunie, toată luna august, 7–8, 14–17 și 28–31 iulie, 2, 7 și 9 septembrie, 9, 13 și 26 octombrie. Pe 14.10 există o cheltuială de 185 lei fără nicio recoltare în acea zi. În cheltuieli apar doar 5.868 lei.
3. Cheltuieli care nu se trec niciodată. Combustibilul, curentul și cumpărăturile cash nu au fost introduse sau au fost trecute ca sume rotunde, fără descriere.

Scopul promptului: platforma să producă singură, corect, raportul pe care Andrei l-a făcut azi de mână.

## Fluxul (obligatoriu)

1. Întâi planul, apoi te oprești. Pentru fiecare secțiune, planul spune ce faci, fișierele modificate, noi sau șterse, migrările (SQL complet), testele și riscurile. La final pui întrebări numerotate, fiecare cu recomandarea ta. Nu scrii cod până nu primești aprobarea.
2. După aprobare: branch nou `redesign/38-financiar` din `origin/main`. Commit și push după fiecare secțiune. Fără merge în `main`.
3. La final scrii raportul `docs/redesign/raport-38-financiar.md`: ce s-a făcut pe secțiuni, commit-uri, migrări, rezultatele testelor, ce n-ai putut testa, capturi la 360 px și 1440 px.

## Secțiuni

### §1 Validări de preț (vânzări, comenzi, import)

* O comandă sau o vânzare nu se poate salva cu preț 0 sau gol. Excepția explicită e un motiv ales din listă: „Gratuit / cadou”, „Consum propriu”, „Pierdere”. Acestea apar separat în rapoarte, nu ca vânzări la 0 lei.
* Avertisment „Sigur?” sub un prag (recomandare: sub 10 lei/kg) și peste altul (recomandare: peste 80 lei/kg). Propune pragurile în plan; ideal, configurabile în Setări.
* Importul WhatsApp: prețul e obligatoriu la import. Implicit e un preț din Setări („preț standard”), afișat și editabil înainte de confirmare.
* Livrarea unei comenzi copiază prețul comenzii în vânzare. Verifică de ce s-a ajuns la `pret_lei_kg = 0` cu `comanda_id` setat (`observatii_ladite = 'Livrare comanda …'`) și repară cauza.
* Indicator în Acasă sau Bani: „X kg vândute fără preț”, cu link spre listă, ca să poată fi corectate.

### §2 Culegători și manopera automată

* `tarif_lei_kg` obligatoriu, mai mare ca 0, la crearea sau editarea unui culegător. Excepția explicită e „Nu se plătește”, dar recomandarea e să nu existe, pentru că Andrei își socotește și propria muncă drept cost.
* Când se schimbă tariful unui culegător, întreabă: „Aplic tariful nou și la recoltările vechi cu tarif 0?”.
* Auditează mecanismul `[AUTO_MANOPERA]` (trigger, job sau cod) și explică în plan de ce lipsesc zilele enumerate mai sus. Țintă: pentru fiecare zi cu recoltări există exact o cheltuială „Manoperă cules” = suma `valoare_munca_lei` din acea zi, actualizată la orice adăugare, editare sau ștergere de recoltare. O zi fără recoltări nu are cheltuială automată. Totul idempotent. Teste.
* Pentru datele vechi nu rulezi nimic. Corectura merge în scriptul de la §6.

### §3 Cheltuieli recurente

* În Bani → Cheltuieli: „Cheltuială recurentă”, cu categorie, descriere și valoare pe lună, cu valori diferite pe luni. Exemplu: combustibil 700 lei în ianuarie–mai, 1.500 în iunie, 2.500 în iulie. Sau o valoare anuală împărțită pe luni (curent 1.000 lei/an).
* Generează câte o cheltuială pe lună, marcată `is_auto_generated` și legată de regulă. Fiecare lună rămâne editabilă individual.
* Propune în plan: tabel nou (migrare aditivă) sau derivare din cel existent.

### §4 Raportul financiar anual (Bani → Raport anual / sezon)

Ecran nou și export PDF. Model vizual: PDF-ul de prezentare făcut pe 2 decembrie (4 pagini: indicatori, structura veniturilor „din 100 lei”, evoluția lunară și structura prețului pe kg, recomandări). Ton impersonal, de raport către conducere, pe limba fermierului.

* Indicatori: venituri, cheltuieli, profit, marjă de profit, kg recoltate și vândute, preț mediu, cost/kg, profit/kg.
* Venituri: pe luni; pe prețuri (mix 40 / 35 / 30 / alte); pe tip de client, dacă există date.
* Cheltuieli: pe categorii, cu lei, % din venituri și lei/kg vândut. Investițiile (`investitii`) apar separat, cu „profit din exploatare” (fără investiții) și profit total.
* Costuri fixe și variabile: variabile = manopera de cules și ambalajele. Rezultă contribuția pe kg și pragul de rentabilitate în kg.
* Livrări: număr de comenzi, zile de livrare, comanda medie în kg, % comenzi ≤ 3 kg, combustibil estimat pe comandă (combustibilul din lunile cu livrări ÷ comenzi).
* Calitatea datelor: banner cu ce lipsește (kg fără preț, culegători fără tarif, zile fără manoperă, luni fără combustibil). Un raport cu date lipsă spune asta, nu pare corect.
* Recomandările sunt generate din reguli simple, cu impact estimat în lei. Exemple: % comenzi mici peste 30% → zile fixe de livrare și taxă sub prag; peste 50% din kg la prețul cel mai mic → ajustarea prețului. Propune regulile în plan.
* Perioada: an calendaristic, cu opțiune de sezon (de la o dată la alta).

### §5 Categorii de cheltuieli

Verifică lista existentă. Propune în plan dacă trebuie adăugate „Curent / energie” (separat de combustibil), „Lucrări mecanizate” (arat, discuit) și „Desființare plantație”, sau dacă ajung cele de acum. Fără redenumiri care strică datele vechi.

### §6 Scriptul de corecturi pentru ferma Zmeurel (NU îl rulezi)

Scrii `docs/redesign/38-corecturi-zmeurel.sql`. Nu îl execuți nicio dată, pe nicio bază. Andrei îl citește și îl rulează el, manual. Cerințe:

* un singur `BEGIN … COMMIT`;
* toate operațiile filtrate pe `tenant_id = '99485d6b-f186-49db-a379-bb9a12d34968'`;
* un `SELECT` de previzualizare înaintea fiecărui bloc;
* idempotent (rulat de două ori nu dublează nimic);
* la final, `SELECT`-uri de control cu valorile așteptate de mai jos.

A. Venituri

* `vanzari` cu `pret_lei_kg = 0` (395,75 kg) → 30 lei/kg. Actualizează la fel și comenzile legate (`pret_per_kg`, `total`).
* Vânzarea din 27.07.2026 (10 kg, 3 lei/kg, „Client Veresti Centru”) și cea din 24.11.2026 (11,5 kg, 5 lei/kg, „Vânzare rapidă”) → 30 lei/kg, plus comenzile lor.
* Control: total vânzări = 74.252,50 lei, 2.390,25 kg.

B. Culegători și manoperă

* Alex și Andrei → `tarif_lei_kg = 5`.
* Toate `recoltari` cu snapshot 0 sau null → snapshot 5, `valoare_munca_lei = cantitate_kg × 5`.
* Cheltuielile „Manoperă cules” regenerate pe zi, după regula de la §2. Cele auto existente se actualizează, cele lipsă se inserează.
* Cheltuiala de 185 lei din 14.10.2026, fără recoltări: nu o ștergi. O listezi în previzualizare cu comentariul „de verificat de Andrei”.
* Control: suma `valoare_munca_lei` = 12.367,15 lei = suma cheltuielilor „Manoperă cules”.

C. Combustibil (înlocuiește cele 3.100 lei existente: 29.03 300 lei, 09.04 700 lei, 13.07 700 și 500 lei, 30.07 700 și 200 lei)

* Câte o cheltuială pe lună, „Combustibil și energie”: ian–mai 700 lei/lună, iun 1.500, iul 2.500, aug 1.500, sep 2.500, oct 1.500, noi 700, dec 700 (total 14.400 lei). Plus „Benzină utilaje (sezon)” 1.000 lei.
* Rândurile vechi de combustibil se șterg doar în acest script, după previzualizare.

D. Ambalaje

* 13.07.2026, 1.000 lei → 912,07 lei, furnizor „PracticOnline”, descriere „Caserole 500 g LarPlast, 3 × 600 buc”.
* Inserezi 19.08.2026 912,07 lei și 23.09.2026 912,07 lei, cu același furnizor și aceeași descriere.

E. Inputuri lipsă (inserări)

* 20.03 Ecoplant Burdujeni, 60 lei, Tratamente fitosanitare
* 01.05 elaReducere, dopuri picurare, 42,99 lei, Consumabile
* 08.05 Fitosan Verde Zvoriștea, 58 lei, Tratamente fitosanitare
* 23.06 SistemePicurare, plasă de umbrire 5 × 2,5 × 50 m, 846,70 lei → `investitii`
* 27.07 Agronor, 2.710 lei, Tratamente fitosanitare
* 27.08 Verdon: Karate Zeon 45,99 lei la Tratamente fitosanitare; gumă de legat 183,95 lei și transport 32,99 lei la Consumabile
* 25.09 Ecoplant Dumbrăveni, 199 lei, Tratamente fitosanitare
* Biliciuc, 15.03: 1.305 → 1.530 lei (suma din bancă)

F. Estimări Andrei (inserări, descriere „estimare”)

* Tratamente fitosanitare plătite cash: 1.000 lei
* Curent: 1.000 lei/an
* Muncă suplimentară (cosit etc.): 500 lei
* Desființare parte Delniwa, noiembrie 2026: lucru manual Siminel 200 lei, arat 250 lei, discuit 200 lei

G. Reclasificări „Fusilade / Chorus” (15.04, 35 lei) și „Cupru” (16.03, 50 lei): Fertilizanți → Tratamente fitosanitare.

Controale finale (sezonul 2026, ferma Zmeurel)

* Venituri: 74.252,50 lei
* `cheltuieli_diverse`: 43.811,28 lei; `investitii`: 3.091,70 lei; total: 46.902,98 lei
* Profit: 27.349,52 lei
* Tratamente fitosanitare 4.322,99 · Fertilizanți 3.533,00 · Ambalaje 2.736,21 · Combustibil 15.400,00 · Manoperă cules 12.367,15

Dacă vreun control nu iese, scriptul face `ROLLBACK` și afișează diferența.

## Reguli

* Local și preview folosesc baza de PRODUCȚIE (`ilybohhdeplwcrbpblqw`). Scrieri doar în ferme demo (`@demo.zmeurel.local`). Nu atingi ferma reală `99485d6b-f186-49db-a379-bb9a12d34968`. Datele ei se corectează doar prin scriptul de la §6, rulat de Andrei.
* Migrări doar aditive, în `supabase/migrations/`, nu le aplici tu. Politicile se modifică cu `alter policy`, nu cu `drop`/`create`. Orice `SECURITY DEFINER` nou: `revoke ... from public, anon` și verificare internă a fermei sau a utilizatorului.
* Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, apelarea cronurilor în producție, cheile secrete, schimbări în `package.json` fără motiv scris în plan.
* Textele în română, pe limba fermierului. În raport, ton impersonal.
* Înainte de fiecare push: `npm run test:critical:unit`, `npm run check:critical`, `npm run build`. La final rulezi și `npm run test:e2e:smoke` și testele noi.
* Dacă te oprești la limita de utilizare, notează în raport ce e gata și ce rămâne, în ordine.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
