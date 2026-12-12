# Planul promptului 40 — `redesign/38-financiar` adus peste `main`, verificat față de producție, pe desktopul compact

Branch `redesign/40`, din `origin/main` (`4ddd435`). Acest commit conține **doar planul**. După aprobare: implementez pe
același branch, commit + push pe secțiuni, **fără merge în `main`**, apoi raportul `docs/redesign/raport-40.md`.

Ce am făcut pentru plan: am citit cele 10 commit-uri, am încercat îmbinarea fără să ating arborele de lucru
(`git merge-tree`) și am citit **baza de producție** (doar `select`, 12.12.2026). N-am rulat teste, build sau parser: vin
la implementare.

## Pe scurt

| Întrebare din prompt | Răspuns |
|---|---|
| Cum se aduce branch-ul | **Merge**, nu rebase: 2 conflicte, amândouă „rămân ambele părți” |
| Versiunile migrărilor | `20261212100000` (preț) → `20261212110000` (manopera) → `20261212120000` (recurente) |
| Comenzi de vânzare fără preț, în producție | **0** în toată baza, **0** la Zmeurel |
| Zile cu două rânduri `[AUTO_MANOPERA]` | **0** |
| Strică migrările ceva din 39? | Nu: `deliver_order_atomic` nu apare în ele, corpurile celor trei funcții sunt cele de azi din producție |
| Cifrele scriptului de corecturi | Toate cele 14 controale rămân corecte, neschimbate |
| Ceva găsit în plus | **Un defect în producția de azi, rămas din 39**: un operator care dă „Livrează și copiază” cu avans e refuzat (§2.3) |

---

## §1 Branch-ul peste main

### 1.1 Merge sau rebase — recomand merge

`git merge --no-ff origin/redesign/38-financiar` în `redesign/40`.

- Conflictele se rezolvă **o dată**. La rebase, `vitest.critical.config.ts` și `useVanzareFisa.tsx` s-ar putea ciocni din
  nou la fiecare commit care le atinge.
- Cele 10 commit-uri sunt deja pe server, iar `raport-38-financiar.md` le citează hash-urile; la merge rămân valabile.
- Intră toate cele 10, în ordinea lor, fără push forțat. `redesign/38-financiar` rămâne neatins.

### 1.2 Conflictele

| Fișier | Main | Financiar | Rezolvarea |
|---|---|---|---|
| `vitest.critical.config.ts` | `livreaza-cu-plata.test.ts` | `raport-anual.test.ts` | Ambele linii |
| `useVanzareFisa.tsx` (meniul „⋯”) | „Marchează neîncasat” doar cu `incasare` (proprietarul) | „Pune prețul” la vânzările fără preț | Ambele: „Pune prețul” din financiar, condiția **din main** la „Marchează neîncasat” (nu `canWrite`) |

Alte 17 fișiere schimbate pe ambele părți se îmbină singure. Le citesc pe toate după merge, fiindcă o îmbinare fără
conflict poate fi greșită ca sens. Mai ales:

- `queries/comenzi.ts`, `useComandaFisa.tsx`: 39 a pus `livreazaComandaCuPlata`, financiarul păstrează felul comenzii;
- `VanzariPageClient.tsx`, `VanzareRapidaForm.tsx`, `ComandaStepForm.tsx`, `ComandaDetaliiStep.tsx`: densitatea din 38 și
  prețul obligatoriu;
- `RecoltareStepForm.tsx`, `RecoltareKgStep.tsx`, `CulegatorStepForm.tsx`: clasele din 38 și pasul „Ce tarif are X?”;
- `query-keys.ts`, `SetariFerma.tsx`, `RapoartePageClient.tsx`, `CheltuieliPageClient.tsx`.

### 1.3 Versiunile noi

| Azi | Nou |
|---|---|
| `20261202100000_pret_obligatoriu.sql` | `20261212100000_pret_obligatoriu.sql` |
| `20261202110000_manopera_automata.sql` | `20261212110000_manopera_automata.sql` |
| `20261202120000_cheltuieli_recurente.sql` | `20261212120000_cheltuieli_recurente.sql` |

`git mv`, după ultima din main (`20261211100000`). Referințele se schimbă în: `38-corecturi-zmeurel.sql` (și mesajul
„Rulează întâi migrarea …”), `raport-38-financiar.md`, `schema-features.ts` (comentariile; verificarea e pe coloane, nu
pe versiune), `CheltuieliPageClient`, `ComandaDetaliiStep`, `CulegatorStepForm`, `useVanzareFisa`, `lib/manopera/zi.ts`,
`destructive-cleanup.ts`, query-urile `cheltuieli-recurente`, `comenzi`, `culegatori`, `manopera-auto`, `recoltari`,
`vanzari` și în migrarea recurentelor. `plan-38-financiar.md` e istoric: primește doar o notă sus cu versiunile noi.

Referințele la `20261202100000_revoke_vanzari_butasi_plati` (cea de pe main, aplicată) **nu se ating**: înlocuiesc după
numele întreg al fișierului, nu după număr.

---

## §2 Migrările față de producția de azi

### 2.1 Numărătorile (doar citire)

| Verificarea | Toată baza | Zmeurel |
|---|---|---|
| Comenzi care încalcă „vânzarea are preț > 0” | 0 din 3.507 | 0 |
| Zile cu două rânduri `[AUTO_MANOPERA]` | 0 (56 de rânduri marcate) | 0 |
| Rânduri „Manoperă cules” fără marcaj | 0 | 0 |
| Recoltări cu manopera ≠ kg × tarif | 0 din 5.212 | 0 |
| Obiecte din migrările financiare deja existente | niciunul | — |

Constrângerea **poate fi validată** din prima. O scriu totuși `NOT VALID`, urmată de un bloc care o validează doar dacă
numără 0 abateri: dacă apare un rând până o aplici, migrarea trece cu un avertisment în loc să pice. Indexul unic pe
manoperă își păstrează verificarea dinainte, care se oprește cu mesaj clar și nu șterge nimic.

### 2.2 Funcție cu funcție

| Obiect | Azi în producție | Ce rămâne din migrare |
|---|---|---|
| `guard_comenzi_livrata_si_stoc` | Corpul din migrare, fără partea de preț; 39 nu l-a atins | Corpul de azi + `v_permite_pret` și condiția pe preț, marcate `-- 40:` |
| `livreaza_si_copiaza_comanda` | Același, cu `'manual'` fix la comanda nouă | Corpul de azi + felul comenzii păstrat + reparația de la §2.3, marcate `-- 40:` |
| `deliver_and_clone_comanda` | La fel | Corpul de azi + felul comenzii păstrat, marcat `-- 40:` |
| `deliver_order_atomic` | Fără `EXECUTE` pentru `authenticated` (39) | Neatinsă |
| `mark_comanda_incasata`, `adauga_plata_vanzare`, `reopen_comanda_atomic`, `livreaza_comanda_cu_plata` | Cele din 39 | Neatinse |
| `corecteaza_pret_vanzare` | Nu există | Nouă, doar proprietarul; întărită la §2.4 |
| `manopera_sincronizeaza_zi` + triggerul pe `recoltari` | Nu există | Noi; o gardă în plus la §2.4 |
| `aplica_tarif_recoltari_fara_tarif` | Nu există | Nouă; cine o cheamă: întrebarea 4 |
| `cheltuieli_recurente` + funcțiile ei | Nu există | Noi, doar proprietarul |
| Politicile RLS existente | — | Niciuna schimbată |

Comparația de mai sus e făcută prin citire. La implementare o fac mecanic, linie cu linie (doar citire), și pun lista cu
diferențele în raport. Tot atunci verific la fiecare funcție nouă `SECURITY DEFINER`: `revoke … from public, anon`,
verificarea internă pe fermă și rol, `search_path` fix.

Comenzile din magazin și cele demo: funcțiile magazinului scriu cu `data_origin = 'shop_order_bridge'`, scutit de
constrângere. Fermele demo noi vor primi singure rândurile de manoperă de la trigger, ceea ce e corect.

### 2.3 Defectul găsit: „Livrează și copiază” cu avans, la operator

**Azi, în producție.** `livreaza_si_copiaza_comanda` notează avansul prin `adauga_plata_vanzare`. Din 39, aceea e doar a
proprietarului. Deci un operator cu „Scrie” pe Comenzi care livrează, copiază și scrie un avans primește refuz, iar toată
livrarea se anulează. „Cash”, „Transfer” și „Nu a plătit” fără avans merg. Livrarea obișnuită cu avans merge și ea.

Contrazice decizia din 39 („cine livrează notează la ușă ce a primit”). Am dedus-o din definițiile funcțiilor, **n-am
reprodus-o** cu un cont de operator.

**Reparația**, în același `create or replace`: când există avans, livrarea trece prin `livreaza_comanda_cu_plata` (funcția
din 39, cu cheia plății), nu prin `set_comanda_delivered` + `adauga_plata_vanzare`. Încasarea de după livrare rămâne doar
la proprietar; nu se slăbește nimic din 39. Se repară în producție abia când aplici migrarea (întrebarea 3).

### 2.4 Întăriri mici în migrările financiare

- `corecteaza_pret_vanzare`: refuză un preț cu care totalul ar ieși sub suma deja primită și blochează întâi comanda, apoi
  vânzarea (aceeași ordine ca livrarea).
- `manopera_sincronizeaza_zi`: iese fără să scrie dacă ferma tocmai se șterge, ca ștergerea unei ferme să nu pice în
  trigger.

### 2.5 Testul unitar cerut

Un test care citește fișierele SQL și pică dacă una dintre migrările financiare: dă `EXECUTE` lui `authenticated` pe
`deliver_order_atomic`, redefinește vreuna dintre cele patru funcții de bani din 39, are o funcție `SECURITY DEFINER`
fără `revoke … from public, anon`, sau lasă `corecteaza_pret_vanzare` fără verificarea proprietarului.

---

## §3 Ecranele financiare pe desktopul compact

Telefonul (sub 1024 px) rămâne exact cum l-a lăsat 38-financiar.

| Ecranul | Acum | Ce fac |
|---|---|---|
| Raport anual `/rapoarte/anual` | Are deja variantă de desktop pe componentele compacte: 12 cifre pe două rânduri, tabele, un grafic | Îl păstrez ca tablou și îl așez la densitatea din 37: banda de cifre, graficul lunar, tabelele mici pe 2–3 coloane. „Calitatea datelor” mai scundă, ca cifrele să se vadă fără derulare la 1440 × 900 |
| Scheletul lui (`loading.tsx`) | Doar cel de telefon, cu `h-touch` | În `Incarcare`, cu schelet de desktop |
| Cheltuieli recurente: lista și formularul | Pe `kitText`, scara de telefon și pe desktop | `kitTextAdaptiv` + clasele `adaptiv` |
| Rândul „X kg vândute fără preț” din Acasă | Cerc de 44 px, fix | Mărimea de desktop a celorlalte rânduri din Acasă |
| Vânzări: fila „Fără bani”, „Pune prețul” | Pe componentele de desktop | Verific cu testul; corectez ce iese |
| Avertismentul de preț (comandă, vânzare rapidă, „Din mesaj”) | Deja adaptiv | La fel |
| Setări → Preț standard și praguri | Deja adaptiv | La fel |
| Recoltare: „Ce tarif are X?” | Deja adaptiv | La fel |
| Butoanele „Recurente” și „Raport anual” | Au mărimea de desktop | La fel |

**Testele.** Testul de densitate primește `/rapoarte/anual` (an și sezon), `/vanzari?fara-pret=1` și ferestrele
„Recurente”, „Cheltuială recurentă”, „Pune prețul”. „Text în chenar” primește aceleași rute la 360 / 1280 / 1440 / 1920.

**Problema:** fără migrări, o parte din ecrane nu apar deloc în demo („Pune prețul”, recurentele, pragurile), deci testul
n-ar avea ce măsura și ar trece degeaba. Propun ca testul de densitate să răspundă el, doar în browserul lui, că există
coloanele și să dea câteva rânduri inventate pentru recurente. Nu scrie nimic în bază. După ce aplici migrările, aceeași
verificare se rulează fără răspunsurile simulate (întrebarea 7).

---

## §4 Scriptul de corecturi (tot nerulat)

Se schimbă versiunile, mesajul „Rulează întâi migrarea …”, data și notele din antet. Din 39 nu-l afectează nimic: scriptul
nu cheamă nicio funcție de plată sau redeschidere, iar 39 n-a schimbat niciun trigger. Îl trec prin parserul Postgres;
`EXPLAIN` fără date doar unde se poate, pe producție nu.

Am recalculat azi valorile de pornire la Zmeurel, 2026: 304 vânzări / 61.822,50 lei / 2.390,25 kg, cheltuieli 16.568,25,
investiții 2.245, 194 de recoltări / 2.473,43 kg, 67 fără tarif. Toate sunt identice cu 2 decembrie, iar cele 11 rânduri
vizate au valorile vechi. Deci **toate cele 14 controale rămân corecte, fără ajustare**:

| Control | Valoare |
|---|---|
| Venituri | 74.252,50 lei |
| Kg vândute | 2.390,25 |
| Cheltuieli | 43.811,28 lei |
| Investiții | 3.091,70 lei |
| Total cu investiții | 46.902,98 lei |
| Profit (după investiții) | 27.349,52 lei |
| Tratamente fitosanitare | 4.322,99 lei |
| Fertilizanți | 3.533,00 lei |
| Ambalaje | 2.736,21 lei |
| Combustibil și energie | 15.400,00 lei |
| Manoperă cules | 12.367,15 lei |
| Munca din recoltări | 12.367,15 lei |
| Recoltări cu tarif 0 | 0 |
| Vânzări la 0 lei pe Cadou / Consum propriu | 0 |

Le recitesc încă o dată la final și le pun în raport. Cele 5 vânzări de butași marcate încasate pe 30.11 sunt în alt tabel,
în afara tuturor controalelor.

**De hotărât (întrebarea 6):** Raportul anual nu numără deloc Materialul săditor, deși „Bani și rapoarte” îl numără. La
Zmeurel, în 2026: 7 livrări, toate încasate, **5.409 lei**. Cele două ecrane arată deci venituri diferite pe același an.

---

## Testele și commit-urile

1. **§1** merge + conflicte + versiuni și referințe;
2. **§2** migrările pe definițiile de azi + testul unitar;
3. **§3** ecranele + rutele în testele de densitate și chenar;
4. **§4** scriptul;
5. raportul, cu capturile.

După fiecare: `lint`, `typecheck`, testele unitare, `check:kit`, `check:brand`. La final: `build` și `test:e2e:smoke`
întreg (telefonul 19, `inapoi-foi`, `text-in-chenar`, desktopul 35–39, densitatea cu rutele noi, `fise-39`,
`financiar-38`). `incasare-server` rămâne la cerere. Testele scriu doar în ferme demo noi. Pachete noi: niciunul.

`check:server-supabase-boundaries` era roșu și pe `main` (27.11); îl rulez separat și spun în raport dacă mai e.
`financiar-38.spec.ts` suprascrie azi capturile din `capturi-38-financiar/` la fiecare rulare: le fac doar la cerere, iar
cele noi merg în `docs/redesign/capturi-40/`.

## Ordinea în producție (tu, după aprobarea raportului)

1. Verificarea de la §2.1 încă o dată, chiar înainte (îți dau interogările în raport).
2. Cele trei migrări, în ordine: preț → manopera → recurente. Merg și cu aplicația de azi.
3. Merge în `main` și deploy.
4. Verificare într-un demo nou: prețul obligatoriu, „Pune prețul”, manopera automată, o cheltuială recurentă, „Livrează și
   copiază” cu avans ca operator.
5. Scriptul de corecturi: întâi previzualizările, apoi rularea.

Dacă deploy-ul ajunge înaintea migrărilor, nu se strică nimic: ecranele noi rămân ascunse până apar coloanele.

## Riscuri

| Risc | Ce fac |
|---|---|
| O îmbinare fără conflict strică ceva din 37–39 | Citesc cele 17 fișiere față de ambele părți; rulez tot setul smoke |
| Apare o comandă fără preț până aplici migrarea | `NOT VALID` + validare condiționată (§2.1) |
| Producția se schimbă între verificare și aplicare | Recitesc definițiile la final; interogările rămân în raport |
| Ecranele dependente de migrări sunt testate doar cu răspunsuri simulate | Spus ca atare în raport; pasul 4 de mai sus le verifică pe bune |
| O vânzare nouă „Cadou” înainte de script | Scriptul ar lua-o și pe ea, controlul l-ar opri fără să scrie nimic; nu nota vânzări de probă la Zmeurel până atunci |
| Triggerul de manoperă recalculează o zi veche editată | E comportamentul cerut la 38-financiar; zilele neatinse nu se schimbă |

## Întrebări

1. **Merge sau rebase?** Recomand merge (§1.1).
2. **Versiunile `20261212100000` / `110000` / `120000`?** Recomand da.
3. **Repar „Livrează și copiază” cu avans la operator, în migrarea prețului (§2.3)?** Recomand da. Până o aplici,
   operatorii pot folosi livrarea obișnuită cu avans, apoi adaugă comanda nouă.
4. **Cine pune tariful pe recoltările vechi fără tarif?** Azi, în financiar: proprietarul și operatorul cu „Scrie” pe
   Recoltări. Recomand doar proprietarul, fiindcă scrie cheltuieli pe zile trecute. Operatorul poate în continuare să
   pună tariful culegătorului când notează o recoltare („Ce tarif are X?”).
5. **Constrângerea prețului: `NOT VALID` + validare automată dacă sunt 0 abateri?** Recomand da.
6. **Materialul săditor în Raportul anual?** Recomand să rămână în afara veniturilor și a profitului (controalele rămân
   74.252,50), cu un rând vizibil: „Material săditor: 5.409 lei, neinclus”. Varianta cealaltă, inclus, schimbă veniturile,
   profitul și controalele.
7. **Răspunsuri simulate în testul de densitate pentru ecranele care cer migrările (§3)?** Recomand da; altfel acele
   ecrane rămân nemăsurate până după migrare.
