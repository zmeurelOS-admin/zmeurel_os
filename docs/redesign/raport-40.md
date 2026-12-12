# Raportul promptului 40 — `redesign/38-financiar` peste `main`, verificat față de producție, pe desktopul compact

Branch `redesign/40` (din `origin/main` `4ddd435`), planul în `plan-40.md`, aprobat cu recomandările la toate cele 7
întrebări. **Fără merge în `main`.** `redesign/38-financiar` nu a fost atins.

> **Nimic nu s-a aplicat și nu s-a scris în producție**: cele trei migrări și scriptul de corecturi sunt nerulate, iar
> ferma Zmeurel a fost doar citită. Testele au scris numai în ferme demo noi.

## Starea

| Secțiunea | Commit | Starea |
|---|---|---|
| §1 branch-ul financiar peste main | `2d88638` | gata |
| §2 migrările pe definițiile de azi din producție | `7cf30a3` | gata, **neaplicate** |
| §3 ecranele financiare pe desktopul compact | `4ff2c36` | gata; ferestrele care depind de migrări, măsurate pe **date simulate** |
| §4 scriptul de corecturi | `e8569b4` | gata, **nerulat** |

## Ce n-a fost verificat pe bune

1. **Migrările n-au rulat pe nicio bază.** Sunt citite de parserul Postgres (gramatica 17 și 18, cu corpurile PL/pgSQL
   și expresiile din ele, 0 erori) și de testul unitar. Parserul nu verifică dacă tabelele, coloanele și tipurile există.
2. **Scenariul 9 din `incasare-server.spec.ts` („Livrează și copiază” cu avans, ca operator) nu a fost rulat.** Pică
   înainte de migrarea prețului. Se rulează după ea (pasul 5 de mai jos).
3. **Ecranele de la „Pe date simulate”** au fost măsurate și fotografiate cu răspunsuri inventate. Salvările lor
   („Pune prețul”, o cheltuială recurentă, pragurile) nu s-au încercat pe serverul real.
4. **Rândul „Material săditor: X lei, neinclus”** e verificat doar în testele unitare: demo-ul n-are butași livrați.

---

## §1 Branch-ul peste main

Merge (`--no-ff`), cu toate cele 10 commit-uri, fără push forțat.

| Conflict | Rezolvarea |
|---|---|
| `vitest.critical.config.ts` | Ambele liste de teste |
| `useVanzareFisa.tsx` | „Pune prețul” din financiar; „Marchează neîncasat” cu condiția din main (doar proprietarul) |

**O îmbinare fără conflict era greșită:** `useDashboardAuth` și `memberRole` au ieșit declarate de două ori în același
fișier. Găsit la recitirea fișierelor atinse de ambele părți, reparat în același commit.

Migrările au versiunile `20261212100000`, `20261212110000`, `20261212120000`, înlocuite după numele întreg al fișierului.
`20261202100000_revoke_vanzari_butasi_plati`, cea aplicată, e neatinsă.

---

## §2 Migrările față de producția de azi

### Comparația mecanică

Corpul din migrare, din care scot liniile marcate `-- 40:` și pun la loc liniile „înainte”, are același `md5` cu
`prosrc` din producție. Recitit azi, la final: producția nu s-a schimbat.

| Funcția | `md5` în producție | Diferențe în afara marcajelor |
|---|---|---|
| `guard_comenzi_livrata_si_stoc` | `a77763c7c6c6198ac19a80823b81c65c` | **0** |
| `livreaza_si_copiaza_comanda` | `84bfc39d6793d66ea1f1f7c42a726049` | **0** |
| `deliver_and_clone_comanda` | `0b0ba85ad27aeda9ffd625d283b955fc` | **0** |

Comparația rulează la fiecare set de teste unitare (`migrari-financiare.test.ts`).

### Ce se schimbă, linie cu linie

| Funcția | Schimbarea (toate marcate `-- 40:`) |
|---|---|
| `guard_comenzi_livrata_si_stoc` | O variabilă nouă, `v_permite_pret`. Prețul unei comenzi livrate se poate schimba doar în tranzacția care pune `zmeurel.permite_corectura_pret` |
| `livreaza_si_copiaza_comanda` | Avansul trece prin `livreaza_comanda_cu_plata`, nu prin `adauga_plata_vanzare`. Copia păstrează felul comenzii (era fix „Vânzare”). Reîncercarea cu aceeași cheie de plată întoarce același răspuns |
| `deliver_and_clone_comanda` | Copia păstrează felul comenzii |

### „Livrează și copiază” cu avans

Defectul din producția de azi: un operator cu „Scrie” pe Comenzi care scrie un avans e refuzat și toată livrarea se
anulează. Reparat în migrarea prețului; **merge abia după ce o aplici**. După livrare, operatorul tot nu poate încasa.

Idempotența acoperă livrarea cu avans. La „Cash”, „Transfer” și „Nu a plătit”, a doua apăsare e refuzată ca până acum
(„comanda e deja livrată”), fără dublare.

### Funcțiile noi

| Funcția | Cine o cheamă | Ce verifică |
|---|---|---|
| `corecteaza_pret_vanzare` | `authenticated`, `service_role` | Ferma din sesiune, doar proprietarul. Blochează comanda, apoi vânzarea. Refuză un total sub suma deja primită |
| `aplica_tarif_recoltari_fara_tarif` | `authenticated`, `service_role` | Ferma din sesiune, doar proprietarul (`TARIF_DOAR_PROPRIETAR`) |
| `manopera_sincronizeaza_zi` | doar `service_role` | Iese fără să scrie dacă ferma se șterge |
| cele 3 funcții de trigger pe `recoltari` | nimeni direct | — |

Toate sunt `SECURITY DEFINER` cu `search_path` fix și fără `EXECUTE` pentru `public` și `anon`. Ultimele două rânduri
sunt **mai stricte decât ai cerut**: nici `authenticated` nu le poate chema, fiindcă rulează doar din trigger.

Funcțiile de bani din 39, `deliver_order_atomic` și politicile existente nu apar în migrări. `cheltuieli_recurente` e
tabel nou, cu politici doar pentru proprietar.

### Numărătorile din producție (12.12.2026, doar citire)

| Verificarea | Rezultat |
|---|---|
| Comenzi de vânzare fără preț | 0 din 3.627 (la plan: 0 din 3.507; diferența vine din fermele demo noi) |
| Zile cu două rânduri `[AUTO_MANOPERA]` | 0 (56 de rânduri marcate) |
| Comenzi cu alt fel decât cele permise | 0 |
| Obiecte din migrările financiare deja existente | niciunul |

La 0 abateri, constrângerea prețului se validează singură. Altfel rămâne `NOT VALID`, iar avertismentul spune câte rânduri
sunt.

### De știut: tariful la recoltare

Ai cerut ca „Ce tarif are X?” să rămână pentru operatorul cu „Scrie”. În baza de date, tariful stă pe culegător, iar
politica de azi cere „Scrie” pe **Culegători**, nu pe Recoltări. Un operator cu „Scrie” doar pe Recoltări ar fi fost
refuzat la salvare. Acum vede „Tariful îl pune proprietarul”. N-am schimbat politica.

---

## §3 Ecranele financiare pe desktopul compact

| Ecranul | Ce s-a schimbat pe desktop |
|---|---|
| Raportul anual | Cele 12 cifre primele, fără derulare; calitatea datelor sub ele, câte un rând; tabelele pe două coloane; recomandările ca tabel; schelet de încărcare de desktop. „Date incomplete” e un „*” pe cifră, cu explicația dedesubt (eticheta întreagă se tăia la 1280) |
| Materialul săditor | „Material săditor: X lei, neinclus”, pe anul sau sezonul ales, și pe telefon, și în PDF. Apare doar dacă ferma a livrat vreodată butași |
| Cheltuieli recurente | Lista, regula și formularul la mărimile de desktop; cele 12 luni pe două coloane |
| Vânzări → „Fără bani” | „Pune prețul” e butonul principal al fișei; înainte era ascuns în „⋯” |
| Acasă | Rândurile „X kg vândute fără preț” și „neîncasate peste 30 de zile” la mărimea celorlalte |

Pe telefon, singura schimbare e rândul nou cu materialul săditor din Raportul anual.

La Zmeurel, în 2026, rândul ar arăta **5.409 lei** (7 comenzi livrate). Veniturile rămân 74.252,50 lei după script.

**Găsit pe drum, de pe main:** „Vremea pe 3 zile” din Acasă avea pe desktop casete de 91 px, peste limita de 72. Testul
de densitate pica doar când prognoza venea la timp. Pe desktop sunt acum rânduri scunde; pe telefon, neschimbat.

### Ce s-a măsurat pe date reale (demo nou, baza așa cum e)

| Ecranul | Lățimi |
|---|---|
| Raport anual (an și sezon), Bani și rapoarte, Cheltuieli, Vânzări → „Fără bani” | 360, 1280, 1440, 1920: text în chenar; densitate de la 1280 |
| Rutele noi din testul de densitate: `/rapoarte/anual`, aceeași cu `?de=&pana=`, `/vanzari?fara-pret=1` | 1280, 1440 |

### Pe date simulate

Se pornește doar cu `FINANCIAR_SIMULAT=1`; implicit e oprit. Răspunsurile inventate trăiesc în browserul testului, iar
orice scriere din pagină e oprită acolo.

| Măsurat la 360, 1280 și 1440 | Ce e inventat |
|---|---|
| Recurente: lista, regula, ștergerea, formularul (categoria, sumele) | Coloanele noi „există”; două reguli |
| Vânzări → „Fără bani” cu „Fără preț”, „Pune prețul” | Două comenzi la 0 lei (una gratuită, una fără preț) |
| Setări → Preț standard, pragurile „Sigur?” | Pragurile 20 și 60 lei |
| Recoltare: „Ce tarif are X?” | Un culegător fără tarif |
| Acasă: „X kg vândute fără preț” | Aceleași comenzi la 0 lei |

Testul de densitate a trecut și pe 12 ecrane cu răspunsurile simulate, la 1440 și 1280.

Capturile sunt în `docs/redesign/capturi-40/`; cele cu `sim` în nume sunt pe date simulate.

---

## §4 Scriptul de corecturi

În `38-corecturi-zmeurel.sql` s-au schimbat doar versiunile migrărilor, mesajul „Rulează întâi…” și antetul. Parserul:
32 de instrucțiuni, 0 erori. Din 39 nu-l oprește nimic: nu cheamă nicio funcție de încasare.

Valorile de plecare, recitite azi, sunt cele din 2 decembrie: 304 vânzări, 61.822,50 lei, 2.390,25 kg; 50 de cheltuieli,
16.568,25 lei; investiții 2.245 lei; 67 de recoltări fără tarif. Pornind de la ele, controalele ies neschimbate:

| Control | După script |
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

Dacă un control nu iese, scriptul se anulează singur, cu tabelul diferențelor. **Până îl rulezi, nu nota în ferma
Zmeurel vânzări, recoltări sau cheltuieli cu data în 2026**: controalele n-ar mai ieși.

---

## Punerea în producție, în ordine

1. **Verificarea, chiar înainte** (doar citire). Toate trebuie să dea 0:

   ```sql
   select
     (select count(*) from public.comenzi
      where order_kind = 'manual' and not (pret_per_kg > 0)
        and coalesce(data_origin, '') not in ('shop_order_bridge', 'magazin_public', 'magazin_asociatie')) as vanzari_fara_pret,
     (select count(*) from public.comenzi where order_kind not in ('manual', 'cadou', 'consum_propriu')) as alt_fel,
     (select count(*) from (
        select 1 from public.cheltuieli_diverse
        where categorie = 'Manoperă cules' and descriere like '[AUTO_MANOPERA]%'
        group by tenant_id, data having count(*) > 1) z) as zile_cu_doua_randuri;
   ```

   Și funcțiile să fie tot cele din tabelul de la §2:

   ```sql
   select p.proname, md5(p.prosrc)
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('guard_comenzi_livrata_si_stoc', 'livreaza_si_copiaza_comanda', 'deliver_and_clone_comanda');
   ```

   Dacă un `md5` diferă, oprește-te: migrarea ar șterge schimbarea făcută între timp.
2. **Migrările, pe rând:** `20261212100000_pret_obligatoriu`, `20261212110000_manopera_automata`,
   `20261212120000_cheltuieli_recurente`. Fiecare e o tranzacție. Merg și cu aplicația de azi. După prima,
   `select convalidated from pg_constraint where conname = 'comenzi_vanzare_cu_pret_check';` trebuie să dea `true`.
3. **Merge în `main` și deploy.** Dacă deploy-ul ajunge primul, ecranele noi rămân ascunse până apar coloanele.
4. **Într-un demo nou:** o comandă fără preț e refuzată; „Pune prețul”; manopera apare singură la o recoltare; o cheltuială
   recurentă; pragurile din Setări.
5. **Testele care așteptau migrările** (scriu doar în demo-uri noi):

   ```powershell
   $env:INCASARE_SERVER = '1'; npx playwright test --config=playwright.smoke.config.ts incasare-server
   ```

   ```powershell
   npx playwright test --config=playwright.smoke.config.ts densitate-desktop financiar-40
   ```
6. **Scriptul de corecturi:** întâi fiecare „PREVIZUALIZARE”, separat, apoi scriptul întreg.

---

## Rulările de la final

| Verificarea | Rezultat |
|---|---|
| `typecheck`, `lint` | fără erori (4 avertismente vechi, în fișiere neatinse) |
| `test:critical:unit` | 218 fișiere, 1.666 de teste, toate trec |
| `check:kit`, `check:brand` | fără abateri |
| `build` | reușit |
| `test:e2e:smoke`, setul întreg | **77 trec, 0 pică, 18 sărite** (54 de minute) |
| `financiar-40` cu `FINANCIAR_SIMULAT=1` | 7 din 7 |
| `densitate-desktop` cu `FINANCIAR_SIMULAT=1`, 12 ecrane | 2 din 2 (1440 și 1280) |
| `check:server-supabase-boundaries` | **pică**, cu exact aceeași listă ca pe `main` (comparate azi) |

Cele 18 sărite pornesc doar la cerere: 7 de capturi din prompturile 37–39, 8 din `incasare-server` (cu scenariul 9) și
cele 3 pe date simulate, rulate separat. Setul întreg acoperă telefonul, „înapoi” la foi, textul în chenar, desktopul
35–39, densitatea cu rutele noi, fișele din 39 și raportul anual.

## De știut

- O vânzare fără preț are în listă, pentru cititorul de ecran, „0 lei, încasat”, deși pastila scrie „Fără preț”. Vine din
  38-financiar, l-am lăsat.
- Testele au creat mai multe ferme demo în producție. Curățarea zilnică le ia după 24 h doar cu `DEMO_CLEANUP_MODE=sterge`;
  altfel rămân. N-am verificat valoarea din Vercel.
- `CLAUDE.md` are un paragraf nou, „Cifrele financiare”.
- Necomise, ca până acum: `public/sw.js`, `test-results/.last-run.json`, `.claude/launch.json`, `docs/redesign/brand/`.
- Pachete noi: niciunul.
