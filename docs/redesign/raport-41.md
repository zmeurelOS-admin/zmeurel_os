# Raport, promptul 41: „Ai primit banii?”, kg fără preț în Acasă, „lei/kg”, scenariile rămase

12 decembrie 2026. Branch `redesign/41`, din `origin/redesign/40-verificare`, urcat pe secțiuni, fără merge.
Migrarea nouă **nu e aplicată**. Nimic scris la ferma Zmeurel; `38-corecturi-zmeurel.sql` nu a fost rulat.

## Pe scurt

| Punct | Stare |
|---|---|
| 1. „Pune prețul” întreabă „Ai primit banii?” | gata; merge și acum, fără migrare, în doi pași |
| 1. Prețul și plata într-o singură tranzacție | scris și probat pe un Postgres local; în producție, după ce aplici migrarea |
| 2. Acasă numără și vânzările fără comandă | gata, verificat în demo |
| 3. „lei/kg” nu mai stă lipit de margine | gata, măsurat la 360, 1280 și 1440 px |
| 4. Scenariile neverificate | 10 trecute într-un demo nou, 2 sărite până la migrare |

## De făcut de tine

1. Rulezi `supabase/migrations/20261212130000_pune_pretul_plata.sql` în editorul SQL. Poate fi rulată înainte sau după
   ce aplicația ajunge în producție.
2. Verifici scenariile sărite:

```powershell
npm run build
$env:PUNE_PRETUL_PLATA = '1'; npx playwright test --config=playwright.smoke.config.ts financiar-41
```

## 1. „Pune prețul” + „Ai primit banii?”

**Migrarea.** `corecteaza_pret_vanzare(p_vanzare_id, p_pret, p_primit boolean default null)`, pe corpul de azi din
producție (md5 `4a42fb1f…`), cu liniile noi marcate `-- 41:`. Fără ele, corpul e identic cu cel din producție (testat).

| Răspuns | Starea plății | Ziua încasării |
|---|---|---|
| Da | `platit` | azi; dacă vânzarea avea deja o zi de încasare, rămâne aceea |
| Nu | `neplatit` | se golește |
| lipsă (`null`) | neschimbată | neschimbată |

- Doar proprietarul. `revoke` de la `public` și `anon`, `grant` la `authenticated` și `service_role`.
- Avansul (suma, ziua și cheile plăților) nu se atinge, orice s-ar răspunde.
- **Varianta veche, cu doi parametri, se scoate**, în aceeași tranzacție. O cheamă doar aplicația (nicio altă funcție din
  bază), iar apelul ei ajunge la funcția nouă, cu `p_primit` lipsă. Lăsate amândouă, apelul cu doi parametri ar deveni
  ambiguu și „Pune prețul” ar pica în versiunea aflată acum în producție.

**Aplicația.** Niciun răspuns nu e ales dinainte, iar butonul rămâne inactiv până alegi: răspunsul hotărăște dacă
vânzarea intră la venituri. Dacă există un avans, scrie „A dat deja 50 lei. «Da» înseamnă că a dat tot.”

**Fără migrare** (`PGRST202` / `42883`): pune prețul cu apelul vechi, apoi „Marchează neîncasat” la Nu. La Da, o vânzare
neîncasată trece la încasat azi. Dacă al doilea pas pică, mesajul spune că prețul s-a pus, dar plata nu. Pe drumul acesta
„Nu” scrie `restanta`, ca butonul existent; cu migrarea scrie `neplatit`. Aplicația le arată la fel, „Neîncasat”.

**Teste.** `migrare-pune-pretul.test.ts` (migrarea, ca text) și `pune-pretul.test.ts` (cererile aplicației). Separat,
migrarea a fost rulată de două ori la rând pe un Postgres local, gol: cele 10 combinații de stare, răspuns și avans și
refuzul pentru cine nu e proprietar au ieșit ca în tabel.

## 2. „X kg vândute fără preț” în Acasă

O singură funcție, `vanzariFaraBani` (`src/lib/vanzari/fara-pret.ts`), pentru Acasă și pentru Vânzări → „Fără bani”.
Pornește de la vânzări, nu de la comenzi, deci intră și cele fără comandă, iar o comandă livrată nu se numără de două ori.

**Se schimbă și perioada:** cifra „fără preț” din Acasă e acum din toți anii, ca lista pe care o deschide; înainte era
doar din anul curent. „X kg date fără bani în 2026” rămâne doar pe an, cum spune și textul.

La ferma ta nu apare nimic nou: toate cele 32 de vânzări la 0 lei sunt cadou sau consum propriu, cu comandă.

## 3. „lei/kg”

`BigInput` are acum `unit`: textul stă la 16 px de chenar pe telefon și la 10 px pe desktop. L-am pus
peste tot unde un câmp avea unitate: preț, kg, lei, grame (Vânzări, Comenzi, Livrări, Produse, Material săditor).

## 4. Scenariile rămase

`e2e/smoke/financiar-41.spec.ts`, pe baza reală, într-un demo nou (`d1bd9cfe-…`):

| Scenariu | Rezultat |
|---|---|
| Recurentă modificată | 700 → 800 lei în 10 luni; luna schimbată de mână rămâne 650; luna golită pleacă |
| Recurentă ștearsă cu lunile | pleacă cele 10 neatinse; cea de 650 rămâne cheltuială obișnuită |
| Ștearsă doar regula | cele 12 luni rămân |
| „Ce tarif are X?” | 0 e refuzat; 4,5 lei/kg se salvează; 6 kg = 27 lei manoperă |
| Recoltare ștearsă | manopera zilei 45 → 27 lei |
| Recoltare mutată pe ieri | azi rândul dispare, ieri apar 27 lei |
| Acasă = Vânzări | aceleași 4,5 kg, din două vânzări fără comandă |
| Densitate și text la 360, 1280, 1440 px | fără abateri la „Pune prețul”, „Cheltuială recurentă nouă”, „Ce tarif are X?” |
| „Ai primit banii?” | Nu → neîncasată, fără zi de încasare; Da → încasată azi |
| Cele două pentru migrare | **sărite**: o singură cerere; `p_primit` pe server, cu avans |

**Defect găsit și reparat:** la 360 px, în sumele pe luni ale unei cheltuieli recurente, „septembrie 1.250,50 lei” ieșea
2 px din rând.

Culegătorul fără tarif și vânzările vechi la 0 lei au fost puse direct în demo, fiindcă aplicația nu le mai lasă făcute.
Ștergerile și modificările s-au făcut din aplicație, doar pe datele create de test. Testul s-a rulat de trei ori, deci au
rămas trei ferme demo (`7b8fd16c-…`, `5aae3330-…`, `d1bd9cfe-…`), pe lângă cele făcute de restul testelor smoke.

## Verificările finale

| Verificare | Rezultat |
|---|---|
| lint | fără erori (4 avertismente) |
| typecheck | trecut |
| test:critical:unit | 1684 din 1684 |
| check:kit | trecut, 429 de fișiere |
| check:brand | trecut |
| build | trecut |
| `financiar-41` | 10 trecute, 2 sărite (cer migrarea) |
| `pasi-principali`, `text-in-chenar`, `financiar-38`, `financiar-40`, `desktop-35`, `desktop-36`, `desktop-37`, `densitate-desktop` | 66 trecute, 3 sărite (ferestrele simulate din `financiar-40`, pornesc doar cu `FINANCIAR_SIMULAT=1`) |

Nerulate: celelalte teste smoke. Pachete noi: niciunul.

**Ferma Zmeurel**, recitită la final (doar citire): 382 de comenzi, 304 vânzări (61.822,50 lei), 194 de recoltări, 50 de
cheltuieli (16.568,25 lei), cu aceleași ore ale ultimei modificări ca înainte. Funcția din producție e tot cea veche.

## După aplicarea migrării

12 decembrie 2026, pe `main` (`39fa7ae`, cu tot promptul 41), după ce `20261212130000_pune_pretul_plata.sql` a fost
aplicată în producție.

- **Funcția din producție** e cea din fișier (același md5, `0aee2c31…`): o singură variantă, cu `p_primit`, chemabilă
  doar de `authenticated` și `service_role`.
- **Build:** trecut.
- **`financiar-41` cu `PUNE_PRETUL_PLATA=1`: 12 din 12 trecute**, într-un demo nou (`adb8608a-…`). Cele două sărite înainte:

| Scenariu | Rezultat |
|---|---|
| 7a. „Pune prețul” cu „Nu”, din interfață | o singură cerere; prețul și „neîncasat” se scriu împreună |
| 7b. `p_primit` lipsă | plata și ziua încasării rămân cum erau |
| 7b. `p_primit` false, cu avans de 50 lei | `neplatit`, fără zi de încasare; avansul rămâne |
| 7b. `p_primit` true, cu avans de 50 lei | `platit`, azi; avansul rămâne |

Din interfață, „Nu” scrie acum `neplatit`, nu `restanta`: aplicația folosește funcția nouă, nu drumul în doi pași.

Ferma Zmeurel, recitită după test (doar citire): aceleași cifre și aceleași ore ale ultimei modificări ca mai sus.
