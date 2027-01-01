# Raport 55: aplicația în ianuarie

Branch `redesign/55`, fără merge și fără PR. Data: 1 ianuarie 2027.

## Pe scurt, pentru Andrei

**Ce s-a făcut**
- Un an gol nu mai arată ca un an cu rezultat 0: raportul anual și „Bani și rapoarte” spun că nu e nimic notat încă și te
  duc la anul cu date.
- Acasă ține sezonul peste Anul Nou, 30 de zile de la ultima recoltare.
- Fișa parcelei, Rapoartele pe parcele și graficul din Acasă nu mai dau mesaje greșite în anul nou.
- 2026 se vede în fișa culegătorului și în zilele de recoltare. Zilele din alt an au anul scris în Comenzi, Clienți și
  jurnalul parcelei.
- În Plan apare „Fă planul pe 2027 din ce ai aplicat în 2026”.
- Capcanele neverificate de 30 de zile întreabă o singură dată „Mai sunt montate?”, apoi tac.
- Demo-urile noi arată la fel în orice lună. Cele 8 teste trec.

**Ce ai de făcut**: publici aplicația. **Nu sunt migrări.**

**De știut înainte**
- Capcanele care au deja peste 30 de zile de la scadență în ziua publicării **nu mai primesc nicio notificare**, nici
  întrebarea. Rămâne rândul „Mai sunt montate?” în Acasă și în Tratamente → Capcane.
- Întrebarea pleacă fix în ziua 30. Dacă notificările de dimineață nu rulează în ziua aceea, nu se mai trimite; rândul din
  aplicație rămâne.
- Anul scris pe zilele din alt an apare și în alte locuri care folosesc aceeași funcție (de exemplu Vânzări și data din
  formularul de cheltuială).
- Ecranele noi nu le-am privit cu ochiul în browser. Le acoperă testele unitare (logica) și testele din browser de mai jos.

## Ce s-a schimbat, pe puncte

| Punct | Ce vede omul |
|---|---|
| A1, A2 | „În 2027 nu e nimic notat încă” și „Vezi 2026”. „Gol” = nimic în perioadă la recoltări, vânzări, comenzi livrate, cheltuieli, investiții și butași (la butași se numără doar cei livrați). Cu unul singur dintre ele, raportul se arată. „Nicio cheltuială la Curent” se cere doar după ce s-a recoltat sau vândut ceva. |
| A3 | Sezonul trece peste Anul Nou. Regula stă doar în `resolvePerioada`; `sezon.ts` e neschimbat. Se respectă „Mai am de cules”, modul ales de mână și extrasezonul confirmat. Fără setări în bază, ianuarie rămâne extrasezon, ca noiembrie și decembrie. |
| A4, A5 | „Încă nicio recoltare în 2027.” și „încă nimic în 2027” în loc de „nu s-a putut calcula”. |
| A6, A7 | Parcela estimată și neculeasă apare în Rapoarte cu 0 kg. La 0 lei comune, rândul dispare când alegi Suprafață sau Plante. Pe desktop, în „Bani”, rândul „Comune” rămâne afișat ca înainte. |
| A8, A9 | Anul lângă „prima:” și „Ultima recoltare:”. Graficul arată anul trecut, cu anul în titlu, cât timp cel nou are sub două săptămâni. |
| Stocul | Apare în Acasă și în extrasezon, doar când e peste zero. |
| Planul | Un rând care deschide „Plan nou”. Nimic nu se copiază singur. |
| Capcanele | Până în ziua 30, ca azi. În ziua 30, o întrebare. O verificare nouă repornește ciclul. |

## Demo-ul

Doar demo-urile noi; cele existente nu s-au atins. O recoltare, o vânzare încasată și o cheltuială generală chiar în ziua
creării; culesul, analiza și stadiile sunt zile relative la azi, fără să treacă în alt an ce ține de sezonul curent. Un test
face demo-ul pentru fiecare lună, pentru 1 ianuarie, 20 și 31 decembrie.

Din cod, fără să fi privit ecranul: un demo făcut între 1 ianuarie și mijlocul lui februarie arată în Acasă și cardul
„Analiza la fructe” pentru parcelele care nu sunt în analiza de exemplu.

## Testele schimbate

- `financiar-38`: în ianuarie și februarie, „Sezonul” e încă în viitor; testul cere starea goală, apoi verifică cele 5
  pagini pe un sezon cu date.
- `parcele-44`: kilogramele de anul trecut se calculează cu tot cu ce are demo-ul. În loc să-și facă o cheltuială comună,
  cum scria planul, o folosește pe cea din demo și cere să se vadă rândul înainte de împărțire.
- Nimic șters sau sărit. Celelalte teste din browser sunt neschimbate.

## Proba cu ceasul mutat

| Ziua | 6 teste (`pasi-principali`, `desktop-36`, `financiar-38`, `operator-partial`) + pregătirea | `parcele-44` (tot fișierul) |
|---|---|---|
| 1 ianuarie 2027 | 7 din 7 | 6 din 6 |
| 6 ianuarie 2027 | 7 din 7 | 6 din 6 |
| 15 ianuarie 2027 | 7 din 7 | 6 din 6 |
| 15 martie 2027 | 7 din 7 | 6 din 6 |
| 15 iulie 2027 | 7 din 7 | 6 din 6 |
| 15 octombrie 2027 | 7 din 7 | 6 din 6 |

Prima rulare a lui `parcele-44` a picat din cauza unui rând adăugat de mine în test (textul apărea de două ori pe pagină);
l-am corectat și am rulat din nou fișierul pe toate cele șase zile.

Limita probei: baza de date merge pe ora reală (1 ianuarie 2027), deci zilele mutate probează aplicația și demo-ul, nu
funcțiile din bază.

## Verificări

| Verificare | Rezultat |
|---|---|
| `check:critical` (cu lint, typecheck) | trece; 314 fișiere, 2.764 de teste; lint: 0 erori, 7 avertismente |
| `check:kit`, `build` | trec |
| Smoke pe build-ul final | 147 trecute, **0 picate**, 35 sărite (cu condiții proprii) |

Testele au creat demo-uri noi în baza de producție; le curăță cronul după 24 de ore. La nicio fermă reală nu am scris.
