# Raport 54: curat și repede

Branch `redesign/54`, fără merge și fără PR. Data: 1 ianuarie 2027.

## Pe scurt, pentru Andrei

**Ce s-a făcut**
- Ștergerea contului și a demo-urilor ia acum fișierele din toate folderele de stocare.
- Conversațiile cu AI mai vechi de 90 de zile se șterg noaptea.
- Un produs poate fi activ fără acte. Magazinul public le cere în continuare.
- Statistica platformei nu mai numără demo-urile și conturile de test.
- Ecranele se deschid cu mai puține cereri. La cald, toate cele șapte măsurate sunt sub 2 secunde.

**Ce nu s-a atins**: după o pauză nu pot promite 2 secunde. Într-o rulare, Magazia a ajuns la 4,8 s: toate cererile, și cele
banale, au așteptat deodată circa 2 s după bază. Codul doar reduce câte cereri așteaptă.

**Ce ai de făcut, în ordinea asta**
1. Publici aplicația.
2. Rulezi migrările (toate **NEAPLICATE**):
   - `20270101100000_produs_activ_fara_acte.sql` (doar după publicare, altfel magazinul public n-are cine să ceară actele)
   - `20270101110000_cifre_fara_demo.sql`
   - `20270101120000_culturi_solar_pentru_module.sql`

**Atenție, înainte să publici**: la prima rulare de la 03:00 se șterg conversațiile AI mai vechi de 90 de zile. La măsurare,
toate cele 144 erau mai vechi (130 de la ferma ta). E ștergerea aprobată, dar nu se poate desface. Dacă vrei să le păstrezi,
copiază tabelul `ai_conversations` înainte.

## Viteza (§3)

Build local, un demo nou, o singură pagină deschisă. Secunde până la ultima cerere de date (cu meteo), două rulări.
„Proxy” = cereri care trec prin verificarea de acces (paginile, preîncărcările și `/api`).

| Ecran | Secunde înainte | Secunde după | Cereri de date | Treceri prin proxy |
|---|---|---|---|---|
| Magazia | 1,3 / 1,4 | 1,0 / 0,9 | 4 → 4 | 16 → 2 |
| Capcanele | 6,6 / 1,2 | 1,0 / 0,9 | 17 → 10 | 14 → 2 |
| Analizele | 1,3 / 1,3 | 1,1 / 0,9 | 11 → 6 | 14 → 2 |
| Tratamente, Aplicări | 1,4 / 2,3 | 1,3 / 1,4 | 23 → 21 | 14 → 2 |
| Acasă | 1,8 / 3,1 | 1,6 / 1,6 | 29 → 27 | 21 → 2 |
| Comenzi | 1,3 / 1,3 | 1,0 / 1,2 | 8 → 7 | 13 → 2 |
| Recoltări | 1,5 / 1,5 | 1,3 / 1,4 | 7 → 6 | 13 → 2 |

După 45 de secunde de liniște:

| Ecran | Înainte | După |
|---|---|---|
| Magazia | 3,1 / 4,6 | 2,6 / 4,8 |
| Capcanele | 2,1 / 5,3 | 2,7 / 1,2 |
| Analizele | 3,3 / 5,9 | 1,4 / 1,0 |

Script și date brute: `docs/redesign/viteza/`. În măsurătoarea „după”, cursorul se mută în colț înainte de fiecare ecran:
rămas peste un card, preîncărca pagina prin hover, ceea ce pe un telefon nu se întâmplă.

**Ce se schimbă pentru om**
- Paginile se preîncarcă doar la atingere sau cu mouse-ul, nici filele de jos dinainte. Prima apăsare pe o filă așteaptă
  serverul (circa o jumătate de secundă) în loc să apară pe loc.
- Cât fila e ascunsă, legătura în timp real e închisă; la revenire, notificările se recitesc.
- Statistica pleacă grupat, la 2 secunde după liniște. Ora e cea a telefonului. Dacă browserul e omorât fără să apuce să
  ascundă pagina, ultimele evenimente se pierd.

**Corectură la plan**: cel mai mare consumator al bazei e **Realtime** (12.500 s din 38.700), nu statistica (5.700 s). Planul
spunea greșit. De aceea clopoțelul și mesajele din colț au acum un singur canal, închis cât fila e ascunsă.

Pagina `/notificari` își păstrează lista ei, paginată; nu am mutat-o pe memoria clopoțelului.

## §1 Fișierele unei ferme

- „Șterge contul”: toate folderele. „Golește ferma”: doar pozele din `bonuri` și `capcane` la care nu mai trimite nimic și
  care există dinainte de începutul cererii.
- Cronul demo: listează în paralel, se oprește curat după 240 s, spune câte fișiere a șters din fiecare folder.
- Au rămas 38 de fișiere de la ferme dispărute, toate în `legal-docs`. `scripts/fisiere-ramase.ts` doar le numără și le
  listează; nu l-am rulat (cifra vine din SQL) și nu am șters nimic.

## §2 Conversațiile AI

Cronul de la 03:00 șterge doar din `ai_conversations`, la toate fermele, ce e mai vechi de 90 de zile. Un test care cerea ca
pagina de confidențialitate să **nu** promită un termen pentru conversații cere acum termenul de 90 de zile (comportament
schimbat cu aprobare).

## §4 Produsul și Actele fermei

Texte schimbate:
- Produse, fără produse active: „… în fila „Inactive”. Îl poți activa / Le poți activa de acolo.” (înainte: „Se activează
  după ce completezi Actele fermei, din Setări.”)
- Comandă publică, ferma fără acte: „Ferma nu primește comenzi online momentan.”
- Comandă publică, verificare eșuată: „Nu am putut verifica ferma. Încearcă din nou.”
- Confidențialitate: „Pozele și actele se șterg odată cu contul; dacă vreunul nu se poate șterge atunci, îl ștergem noi.”
- Confidențialitate: „Conversațiile cu asistentul AI: se șterg după 90 de zile.”
- Data textului de Termeni și Confidențialitate: 1 ianuarie 2027 (se notează și la conturile noi).

La fermele reale nu e niciun produs inactiv; cele 4 inactive de la ferme care nu sunt demo țin de 2 conturi de test.

## §5 Cifrele platformei

- Au dispărut din `/admin/analytics` butoanele „Toate / Fără demo / Doar demo” și cifra „Demo pornit (evenimente)”.
- La parcele, numărătoarea scade de la 4.001 la 21. Evenimente pe 90 de zile: 779 reale, față de 57.355 din demo și 266 de test.
- Fără migrare, panoul numără ca înainte și spune asta.

## §6 Mărunțișuri

- Operatorul fără Parcele vede cultura solarului (migrarea `20270101120000`; fără ea, ca înainte).
- Un test de măsurare care pica la întâmplare nu mai pică.

## Verificări

| Verificare | Rezultat |
|---|---|
| `check:critical` (cu lint, typecheck) | trece; 310 fișiere, 2.704 teste; lint: 0 erori, 7 avertismente |
| `check:kit`, `build` | trec |
| Reluarea migrărilor pe bază goală | 6 din 6 |
| Proba PGlite a celor 3 migrări noi | 10 din 10 |
| Smoke pe build-ul final | 139 trecute, **8 picate**, 35 sărite (cu condiții proprii) |

**Cele 8 teste care pică** pică la fel pe codul de dinainte de promptul 54 (commit `4706616`), deci nu vin din el. Nu le-am
modificat. După un eșec, restul fișierului nu mai rulează, așa că am rulat separat testele rămase.

- `pasi-principali`: 1 (Acasă), 8 (Capcane, „peste prag”), 9 (Plan, „E timpul pentru…”)
- `parcele-44`: estimarea; profitul pe ani
- `desktop-36`: profitul estimat pe fișa parcelei
- `financiar-38`: raportul anual (4 pagini în loc de 5)
- `operator-partial`: 3 (tratament din plan)

Bănuiala mea e trecerea anului: demo-ul are date din 2026, iar azi e 1 ianuarie 2027. Am văzut cauza doar la „Acasă”, care
arată „Extrasezon” și nu mai are linkul de stoc. La celelalte nu am verificat; unele pot fi greșeli adevărate pe care le-ai
vedea în ianuarie.

Prima rulare a testelor unitare, pe o mașină încărcată, a avut 1 test picat și 6 fișiere care nu au pornit. Rulările
următoare, cu tot setul, au trecut.

Măsurătorile și smoke-ul au creat demo-uri noi în baza de producție; le curăță cronul după 24 de ore. La nicio fermă reală nu
am scris.
