# Planul promptului 55: aplicația în ianuarie

Branch `redesign/55`, din `origin/main`. Până acum am scris doar acest plan și uneltele de probă din
`docs/redesign/ianuarie/`. Nu am reparat nimic. Am scris doar în demo-uri noi; din ferma ta am citit doar câteva totaluri și date.

## Pe scurt

- **Nu s-a pierdut nimic pe 1 ianuarie.** Stocul, banii de încasat, comenzile de butași și pauzele de la tratamente trec
  neatinse în 2027.
- **7 din cele 8 teste pică din cauza trecerii anului, al 8-lea nu.** Testul capcanelor pică din ianuarie până pe 23 iunie,
  în orice an, fiindcă cere o parcelă în coacere.
- **Cauza comună**: datele demo-ului sunt „acum câteva zile”, deci pe 1 ianuarie cad toate în 2026. Testele se repară
  singure pe rând, între 3 ianuarie și 24 iunie. Asta nu e o reparație: ar pica din nou în ianuarie 2028.
- **Aplicația are și ea greșeli, scoase la iveală de teste.** Cea mai supărătoare: raportul anual arată un an gol ca pe un
  rezultat („Profit 0 lei”, „Date incomplete”, PDF de 4 pagini cu zerouri).

## §1 Diagnosticul

### Cum am dovedit

Am rulat testele, nemodificate, cu ceasul mutat în server, în browser și în procesul de test. Datele demo-ului se fac pe
server, deci s-au mutat și ele. 1 ianuarie 2027 e ziua reală, fără mutare.

| Testul | 15 oct. 2026 | 1 ian. | 6 ian. | 15 ian. | 15 mar. | 15 iul. | Pică între |
|---|---|---|---|---|---|---|---|
| `pasi-principali` 1, Acasă | trece | **pică** | trece | trece | trece | trece | 1–2 ian. |
| `desktop-36`, profitul pe fișă | trece | **pică** | trece | trece | trece | trece | 1–3 ian. |
| `pasi-principali` 9, Planul | trece | **pică** | **pică** | trece | trece | trece | 1–10 ian. |
| `operator-partial` 3, tratament din plan | trece | **pică** | **pică** | trece | trece | trece | 1–10 ian. |
| `parcele-44`, estimarea | trece | **pică** | **pică** | trece | trece | trece | 1–10 ian. |
| `parcele-44`, profitul pe ani | trece | **pică** | **pică** | **pică** | trece | trece | 1–18 ian. |
| `financiar-38`, raportul anual | trece | **pică** | **pică** | **pică** | trece | trece | 1 ian.–2 mar. |
| `pasi-principali` 8, Capcane | trece | **pică** | **pică** | **pică** | **pică** | trece | 1 ian.–23 iun. |

Coloana „Pică între” e calculată din zilele demo-ului; celelalte coloane sunt rulări. Rezultatele de pe 1 ianuarie sunt
aceleași cu cele de la finalul promptului 54.

### Cauza fiecăruia

| Testul | Aștepta | A primit | Cauza | Verdict |
|---|---|---|---|---|
| 1. Acasă | „Zmeură cal. I disponibilă: … kg” | Acasă de extrasezon, fără rândul stocului | Ultima recoltare din demo e acum 2 zile, adică 30 decembrie. `src/lib/dashboard/acasa.ts:52` numără doar recoltările din anul calendaristic, iar `:67` trece pe extrasezon fără să întrebe. | **aplicația** + demo-ul |
| 8. Capcane | „Peste prag la Delniwa Sud” | verificarea salvată, fără prag | Pragul la Drosophila e doar în coacere (`src/lib/capcane/coacere.ts:41`). Demo-ul pune culesul fix pe 1 iulie (`src/lib/demo/demo-analize.ts:47`), deci coacerea începe pe 24 iunie. Regula aplicației e bună. | **demo-ul** |
| 9. Planul | „E timpul pentru” cu Cupru | nimic de făcut | Demo-ul notează „După recoltare” acum 10 zile (`demo-stadii.ts:42`), în 2026. `src/lib/parcele/lastari.ts:263` nu ia în seamă stadiile de anul trecut, în afară de repaus. Regula e voită (promptul 33) și bună. | **demo-ul** |
| 3. Operatorul, din plan | butonul Cupru | lipsește | Aceeași ca la 9. | **demo-ul** |
| `parcele-44`, estimarea | „din ~500 kg” în Rapoarte | lipsește | `src/lib/rapoarte/raport.ts:190` arată doar parcelele cu recoltări în perioadă. Estimarea pusă înainte de primul cules nu se vede. | **aplicația** + demo-ul |
| `parcele-44`, profitul pe ani | fără rândul „Comune, neîmpărțite” după împărțire | rândul rămâne | În anul nou nu sunt cheltuieli comune (ultima din demo: acum 18 zile). La 0 lei, `src/lib/rapoarte/profit-parcela.ts:267` întoarce „neîmpărțit”, deci rândul rămâne, cu 0. | **aplicația** (mărunt) + demo-ul |
| `desktop-36`, profitul | profitul calculat pe fișă | „nu s-a putut calcula” | Parcela nu are nimic în 2027, deci nu intră în tabel (`profit-parcela.ts:228`), iar fișa spune că a eșuat calculul (`src/lib/parcele/fisa-desktop.ts:114`). | **aplicația** (textul) + demo-ul |
| `financiar-38`, raportul | 5 pagini în PDF | 4 | Pagina „Pe parcele” lipsește când nu e nimic pe parcele (`src/lib/rapoarte/anual/pdf.ts:159`); corect. Pe 6 și 15 ianuarie, anul are 5 pagini, dar „Sezonul” (1 mar.–30 nov.) e încă în viitor, deci 4. | **testul** + demo-ul |

### Ce nu se poate muta

Baza merge pe ora reală. Cauzele celor 8 sunt toate în aplicație, demo sau test, dar proba are limitele acestea:

- **`bucharest_today()`**, folosită de 22 de funcții: livrarea, încasarea, avansul, corectura prețului, pierderile și
  ajustările de stoc, jurnalele de încasări. De aceea, pe 15 iulie 2027 a picat testul 15, care nu e printre cele 8: baza a
  răspuns „Ziua pierderii nu poate fi în viitor”.
- **`current_date`**: starea unei comenzi redeschise (`reopen_comanda_atomic`), metricile platformei, vederile
  `activitati_extended` și `parcele_extended`.
- **Ziua implicită** pe 10 coloane (`comenzi.data_comanda`, `ajustari_stoc.data`, `capcane_montate.data_montare` …), doar
  când aplicația nu trimite ziua, și toate `created_at` / `updated_at`.

Ceasul mutat nu trimite evenimente de statistică, ca să nu ajungă în producție zile din alt an.

## §2 Ce vede un fermier în ianuarie

Proba: un demo făcut cu ceasul pe 20 octombrie 2026, la care am adăugat o vânzare neplătită, trei comenzi de butași, două
comenzi de fructe și un tratament cu pauză pe 30 decembrie. L-am deschis cu ceasul pe 15 ianuarie 2027, telefon și desktop.

### Ce e bine

| Ce | Ce am văzut |
|---|---|
| Stocul | 258 kg zmeură, ca în decembrie. Nu pornește de la zero. |
| Banii de încasat | 300 lei, în Acasă, Vânzări și la client |
| Materialul săditor | Sezonul 2026–2027 merge peste Anul Nou: comanda din noiembrie e „De livrat”, restul de 700 lei la fel. Cea din primăvara lui 2026 apare la „Din sezonul trecut”. |
| Pauzele | „Pauză până miercuri 20.01”, din tratamentul de pe 30 decembrie |
| Comenzile vechi | rămân în listă, ca restante |
| Profitul pe parcele, pe ani | se deschide direct pe 2026, fără un 2027 gol |
| Fișa parcelei, „Anii” și estimarea | 2026 e acolo; „Anul trecut: 160 kg” ajută la estimarea nouă |
| Registrul | „Nicio operațiune”, pe față; 2026 se alege din lună sau an |

### Ce e greșit, cu reparația propusă

| Nr. | Ce vede omul | Unde | Propunerea |
|---|---|---|---|
| A1 | Raportul anual 2027 gol: „Profit 0 lei” cu verde, „Date incomplete: nicio cheltuială la Curent”, recomandări, PDF cu zerouri | `RaportAnualPageClient.tsx:93` verifică doar dacă ferma e goală cu totul | Perioada goală arată „În 2027 nu e nimic notat încă” și butonul „Vezi 2026”. Fără probleme, recomandări și PDF. |
| A2 | „Bani și rapoarte” arată numai zerouri, iar 2026 nu se găsește de acolo | `RapoartePageClient.tsx:141` | Același mesaj și același buton, spre raportul anual 2026. Registrul și butașii rămân pe ecran. |
| A3 | Acasă trece singură pe extrasezon la 1 ianuarie, deși regula scrisă e că doar întreabă. Lovește pe cine culege iarna, în solar. | `acasa.ts:52`, `:67` | O recoltare din ultimele 30 de zile, de după ultima confirmare, ține sezonul și peste Anul Nou; aplicația întreabă, ca în toamnă. |
| A4 | „Sezonul de la vineri 1.01 (prima recoltare din an)”, deși nu s-a cules nimic | `ParcelaFisaClient.tsx:451` | „Încă nicio recoltare în 2027.” |
| A5 | „Profit estimat 2027: nu s-a putut calcula” | `fisa-desktop.ts:114` | „încă nimic în 2027” |
| A6 | Parcela estimată, dar neculeasă, lipsește din Rapoarte | `raport.ts:190` | Apare cu „0 kg din ~500 kg”, doar dacă are estimare. |
| A7 | „Comune, neîmpărțite pe parcele” cu 0 lei, după ce ai ales să le împarți | `profit-parcela.ts:267` | La 0 lei rândul dispare când alegi Suprafață sau Plante. |
| A8 | „Butași de livrat săpt. asta · prima: 10 apr.”, pentru o comandă din aprilie **2026** | `Acasa.tsx:553` | La o zi din alt an scrie și anul: „prima: 10 apr. 2026”. |
| A9 | Graficul din Acasă spune că vezi și anul trecut, dar rămâne gol cât timp 2027 e gol | `AcasaDesktop.tsx:234` | Dacă există 2026, graficul îl arată de la 1 ianuarie. |

Gusturile și regulile de hotărât sunt la întrebări, nu aici.

### Ferma ta (doar citit)

Ai confirmat extrasezonul pe 21 noiembrie, deci A3 nu te atinge. Cele 2 comenzi de butași pentru 1 martie rămân în sezonul
2026–2027, nu ai comenzi de fructe deschise, iar pauzele s-au încheiat. Te ating A1, A2, A4, A5 și A9. Nicio fermă reală
nu are recoltări în decembrie–februarie, deci A3 nu a lovit încă pe nimeni.

## §3 Reparațiile propuse

Fără migrări, fără pachete noi, fără ecrane noi. În ordinea aceasta:

1. **Aplicația**, A1–A9, fiecare cu teste unitare cu ziua fixă: 31 decembrie, 1 ianuarie, 15 ianuarie și, la A3, o fermă
   care culege peste Anul Nou. Regula „perioadă goală” va fi o singură funcție pură, folosită de ambele rapoarte.
2. **Demo-ul**, doar cele noi; cele existente nu se ating:
   - o recoltare, o vânzare încasată și o cheltuială comună chiar în ziua creării, ca anul curent să nu fie niciodată gol;
   - „După recoltare” la Delniwa Nord nu cade niciodată în anul trecut: cel mai devreme pe 1 ianuarie;
   - culesul și analiza devin zile relative la azi. Acum sunt fixe în iulie, deci un demo făcut în ianuarie
     are o analiză „prelevată” pe 3 iulie, în viitor;
   - test unitar care face demo-ul pentru fiecare lună a anului și pentru 1 ianuarie și verifică: nimic făcut nu e în
     viitor, anul curent are date, Planul are ceva de făcut, Delniwa Sud e în coacere.
3. **Testele**: niciunul șters, sărit sau slăbit.
   - `financiar-38`: cere 5 pagini pe un sezon care are sigur date și, în plus, verifică starea goală a unui an gol;
   - `parcele-44`: își face singur o cheltuială comună înainte să verifice împărțirea;
   - `pasi-principali`, `desktop-36` și `operator-partial` rămân cum sunt: le repară demo-ul.
4. **Proba**: cele 8 teste pe 1, 6 și 15 ianuarie, 15 martie, 15 iulie și 15 octombrie, apoi `check:critical`, `check:kit`,
   build și tot setul smoke pe build-ul final. Rezultatele, în `raport-55.md`.

Uneltele de probă rămân în `docs/redesign/ianuarie/`: `ceas.cjs`, `ceas.config.ts` (rularea e în antet) și `ferma-2026.cjs`.

## Întrebări

1. **Anul gol: mesaj și buton, sau deschidem direct 2026?** Recomand mesajul „În 2027 nu e nimic notat încă” cu „Vezi
   2026”. Dacă am deschide direct 2026, cineva ar putea lua cifrele vechi drept cele de acum.
2. **Cine culege peste Anul Nou: câte zile ținem sezonul după ultima recoltare?** Recomand 30. Cu mai puțin, o pauză de
   sărbători ar schimba Acasă; cu mai mult, o fermă care a terminat în noiembrie ar rămâne în sezon.
3. **Stocul în Acasă, în extrasezon, pe telefon?** Acum nu apare, chiar dacă ai 258 kg. Recomand să apară doar când e peste
   zero. Pe desktop se vede deja.
4. **Planul de anul trecut.** În ianuarie scrie „Zmeură 2026 · fără parcele în 2027” și atât. Recomand un singur rând,
   „Fă planul pe 2027 din ce ai aplicat în 2026”, care deschide „Plan nou”, existent. Nimic nu se copiază singur.
5. **Capcanele rămase montate iarna.** „Verifică acum” apare în fiecare zi, și pe telefon ca notificare, până le scoți.
   Recomand ca, după 30 de zile fără verificare, să întrebe o dată „Mai sunt montate?” și să tacă. Schimbă o notificare,
   deci îl fac doar dacă spui da.
6. **Culegătorii și Recoltările din 2026.** În ianuarie, fișa culegătorului arată 0 kg și „Nicio recoltare în acest sezon”;
   2026 se vede doar zi cu zi, din calendar. Recomand un rând „2026: N kg · N lei” pe fișa culegătorului, iar lista
   zilelor de pe desktop să arate 2026 cât timp 2027 e gol.
7. **Zilele fără an** („Restantă · 6 oct.”, „LUNI 31.08”). Recomand anul doar când ziua nu e din anul curent, în Comenzi,
   Clienți și jurnalul parcelei. Dacă nu, rămâne doar A8.
