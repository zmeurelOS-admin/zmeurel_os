# Verificarea promptului 40, după migrări

12.12.2026, pe `main` la `4831d74`, cu `npm run build` și `next start` local, pe baza de producție. Migrările
`20261212100000`, `20261212110000` și `20261212120000` sunt aplicate.

**Totul trece, iar aplicația n-a avut nevoie de nicio schimbare.** Testele au scris doar în ferme demo noi.
Scriptul `38-corecturi-zmeurel.sql` nu a fost rulat. Au ieșit trei lucruri de știut, la final; primul cere o decizie.

## Rezultatele

| Rularea | Rezultat |
|---|---|
| `npm run build` | reușit |
| `incasare-server`, cu `INCASARE_SERVER=1` | **8 din 8** |
| `densitate-desktop financiar-40`, fără `FINANCIAR_SIMULAT` | **6 din 6**, plus 3 sărite (cele pe date simulate) |
| Verificarea în demo nou | **7 din 7**, fără erori de consolă și fără răspunsuri 4xx / 5xx în pagină |

Verificarea din demo a rulat de două ori. Prima oară s-a oprit la „Recurente” dintr-o greșeală a scenariului de
verificare, care căuta alt text decât cel din listă. A doua oară, pe alt demo, au trecut toți pașii.

## Migrările în producție (doar citire)

| Ce | Starea |
|---|---|
| `comenzi_vanzare_cu_pret_check` | există și e validată |
| Cele trei triggere de manoperă de pe `recoltari` | active |
| `cheltuieli_recurente` | există, cu 4 politici RLS |
| `corecteaza_pret_vanzare`, `aplica_tarif_recoltari_fara_tarif` | `authenticated` și `service_role`, fără `anon` |
| `manopera_sincronizeaza_zi` | doar `service_role` |

## `incasare-server`

Scenariul 9, care aștepta migrarea prețului, trece. „Livrează și copiază” cu avans, ca operator cu „Scrie”:

| Pasul | Rezultat |
|---|---|
| Avans 50 din 120 lei | livrată, rest 70, comanda nouă de 3 kg „programată” |
| Aceeași cheie încă o dată | același răspuns, o singură plată, o singură copie |
| Altă cheie | refuzat |
| Plată sau „Încasează” după livrare | refuzat, `INCASARE_DOAR_PROPRIETAR` |
| Operator doar cu „Citește” | refuzat, `forbidden_read_only` |

Scenariile 1–8 ies ca în raportul 39.

## Densitatea și ecranele financiare

- Densitatea: 304 măsurători la 1440 și 1280, 0 încălcări, niciuna pe date simulate. Lista „Recurente” și pragurile din
  Setări au fost măsurate acum pe baza reală.
- Ecranele financiare la 360, 1280, 1440 și 1920: niciun text tăiat sau ieșit din chenar.

## Verificarea în demo nou

| Ce | Ce s-a văzut |
|---|---|
| **Comandă fără preț, în formular** | Preț gol, 0 sau -5: „Gata” e inactiv |
| **Comandă fără preț, pe server** | 0: refuzat de `comenzi_vanzare_cu_pret_check`. Negativ, `null` sau lipsă: refuzat. Nicio comandă în plus |
| **„Pune prețul”, din „Consum propriu”** | 5 kg la 30 lei: vânzarea și comanda au 30 lei/kg, total 150 lei, iar comanda devine vânzare |
| **„Pune prețul”, vânzare „Fără preț”** | 3 kg la 28 lei, de pe desktop. Rândul la 0 lei a fost pus direct în demo, fiindcă aplicația nu-l mai lasă |
| **Garda comenzii livrate** | Prețul schimbat direct, fără „Pune prețul”: refuzat. „Pune prețul” cu 0: refuzat |
| **Manopera** | 7 kg: apare un rând de 17,50 lei. Încă 4 kg: același rând, 27,50 lei, cât munca zilei. Îl scrie baza, nu browserul |
| **Cheltuială recurentă** | 700 lei pe lună, iulie 950,50: o regulă și 12 cheltuieli pe 1 ale lunii, total 8.650,50 lei. Apar în listă cu „Recurentă” |
| **Pragurile din Setări** | 20 și 60 se salvează și rămân după reîncărcare. Minimul peste maxim e refuzat și în ecran, și pe server |
| **Efectul pragurilor** | La comandă, 20 și 60 trec; 19 și 61 cer „Sigur?”. 61 confirmat cu „Da, e corect” se salvează |

## Ferma Zmeurel

Citită înainte de testele din demo și după toate rulările, cu valori identice:

| Tabelul | Rânduri | Total | Ultima modificare (UTC) |
|---|---|---|---|
| Comenzi | 382 | — | 24.11.2026 18:28 |
| Vânzări | 304 | 61.822,50 lei | 24.11.2026 18:28 |
| Recoltări | 194 | — | 22.11.2026 19:14 |
| Cheltuieli | 50 | 16.568,25 lei | 21.10.2026 14:10 |

Vânzările și cheltuielile sunt exact valorile de plecare ale scriptului de corecturi din raportul 40.

## De știut

1. **„Pune prețul” pe un consum propriu sau o pierdere arată vânzarea „Încasat”.** În demo, cele 5 kg au trecut direct la
   „150 lei încasat în decembrie”, fără să întrebe dacă s-au primit banii. Consumul propriu și pierderea se închid cu
   plata `platit`, iar `corecteaza_pret_vanzare` schimbă doar prețul. Până la o decizie, dacă banii nu s-au primit:
   „Marchează neîncasat” din fișa vânzării. Se poate repara cu o întrebare „Ai primit banii?” în fereastra „Pune prețul”.
2. **O vânzare fără preț și fără comandă nu apare în cardul din Acasă**, doar în Vânzări → „Fără bani”: cardul numără
   numai comenzile livrate. Aplicația face toate vânzările din comenzi, deci contează doar la rânduri vechi sau importate.
3. **Pe telefon, „lei/kg” stă lipit de marginea dreaptă a câmpului** în „Cu ce preț?” și „Pune prețul”. Ține doar de aspect.

## Neverificat

- Modificarea și ștergerea unei cheltuieli recurente, ștergerea sau mutarea unei recoltări (manopera trebuie să scadă).
- „Ce tarif are X?” cu salvare: toți culegătorii din demo au tarif.
- Densitatea ferestrelor „Pune prețul” și „Cheltuială recurentă nouă” pe date reale; în promptul 40 au trecut pe date
  simulate.
