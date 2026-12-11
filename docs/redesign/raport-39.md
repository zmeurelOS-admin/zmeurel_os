# Raportul promptului 39 — fișele pe forma tabelară, carcasa compactă, „Încasează” doar la proprietar și pe server

Branch `redesign/39` (din `origin/main` `38f3c52`), planul în `plan-39.md`, aprobat cu răspunsurile lui Andrei
(1 A · 2 da · 3 da · 4 da · 5 32 px · 6 da · 7 fără cont · 8 da · 9 da · 10 da). Fără merge în `main`.

> Toate secțiunile sunt încheiate. Migrarea din §3 e scrisă și **neaplicată**: o aplici tu, după verificare.

## Starea

| Secțiunea | Starea |
|---|---|
| §3 încasarea (migrarea + aplicația) | gata (migrarea scrisă, **neaplicată**) |
| §2 carcasa + densitatea extinsă | gata |
| §1 fișele (aplicare, capcane, magazie, analiză, parcelă) | gata, cu capturile înainte / după și paznicul `fise-39` |
| §4 Admin / Asociație | fără cont de superadmin: rămâne verificarea din 38 (decizia 7) |
| Capturile și rulările de la final | gata (vezi „Rulările de la final”) |

---

## §1 Fișele pe forma tabelară

### Aplicarea de tratament (`/tratamente`, fila Aplicări)

`FisaAplicareDesktop` + `fisaAplicare` (`src/lib/tratamente/fisa-aplicare.ts`, testată): `AntetFisa` (tipul și ziua,
pastila stării, „din planul …” / „Importat din Activități”, aceleași acțiuni ca înainte) → `GrilaDetalii` → caseta
produselor (`TabelMic`) → „Din plan” și nota, alături.

- **Grila:** Făcut / Planificat pe · Tipul · Metoda · Parcela(ele) · Stadiul · Apa la ha · Pauza până la cules ·
  Cine (· Scopul, dacă e scris).
- **Produse:** Produs · Doza (la 100 l / la ha / pe plantă) · Folosit (aceeași cantitate ca în jurnal) · Magazia
  (cât a scos aplicarea și cât a rămas; la planificate, cât e în stoc; „—” fără magazie) · Pe sezon („a N-a din M”,
  doar când eticheta are maxim; aceeași regulă ca avertizarea din formular).
- **Date noi:** doar coloane în plus în același `select` (`stadiu_la_aplicare`, `cohort_la_aplicare`, `created_by`,
  `scop`, care există în tabel). Stadiile vin din `usePlan` (deja citite pe fila Aplicări).
- **Stadiul:** cel notat pe aplicare, altfel stadiul parcelei din ziua aplicării (`stadiuLaData`, regula din „Plan nou
  din anul trecut”); altfel „—”.
- **Apa la ha** (decizia 8): doar din doza la 100 l și cantitatea folosită (`cantitate / doză × 100` litri, pe
  suprafața parcelelor), cu „~”; altfel „—”.
- **Cine** (decizia 4): „Tu”; proprietarul vede numele din Echipa (`/api/farm-members`, cerut doar la proprietar, cu
  fișa deschisă); operatorul vede „Proprietarul” / „Un coleg”. Pentru asta carcasa primește `ownerUserId` la operator
  (`loadOwnerUserId`, service role: operatorul nu citește `tenants` prin RLS). Aplicările din demo n-au `created_by`,
  deci acolo „Cine” e „—”.
- Telefonul: foaia de azi, neschimbată (`continutAplicare` rămâne doar pentru ea).
- Verificat în demo la 1440 × 900: fișa încape fără derulare (panoul 770 / 770 px).

### Grupul de capcane (`/tratamente?tab=capcane&id=…`)

`FisaGrupCapcaneDesktop` + `grilaGrupCapcane` / `randuriVerificari` (`src/lib/capcane/fisa-grup.ts`, testată):
antetul (tipul și parcela, pastila activă / peste prag / scoase, aceleași acțiuni), grila (parcela, tipul, câte
capcane, montate, următoarea verificare, atractantul, pragul), apoi alături: graficul pe săptămâni (același
`GraficCapcane`, cu pragul și 💧) și tratamentele parcelei (ultimele 4) într-un tabel mic, iar în dreapta verificările
(cele mai noi 6, „Toate (n)” le arată pe toate) cu capturile pe capcană, „peste prag” după săptămâna verificării
(aceeași regulă ca graficul; coloana lipsește când tipul n-are prag) și notele, plus poza. Fără date noi. Verificat
în demo la 1440 × 900: panoul 697 / 697 px.

### Produsul din Magazie (`/tratamente/magazie?id=…`)

`FisaProdusMagazieDesktop` + `grilaProdus` / `randuriMiscari` (`src/lib/magazie/fisa-produs.ts`, testată): antetul
(numele, pastila în stoc / pe terminate / stoc negativ, tipul și unitatea, „Am cumpărat” / „Am numărat”), grila (în
magazie, cât ajunge, pragul „pe terminate” cu „Schimbă”, ultima mișcare; valoarea și prețul mediu doar la
proprietar) și tabelul mișcărilor (data, felul, cantitatea cu semn, detaliile; ieșirile duc la tratamentul lor;
coloana prețului doar la proprietar, doar dacă există intrări cu preț). Fără date noi. Verificat în demo la
1440 × 900.

### Analiza (`/tratamente?tab=analize&id=…`)

`FisaAnalizaDesktop` + `grilaAnaliza` / `randuriSubstante` / `pasiAnaliza` (`src/lib/analize/fisa-desktop.ts`,
testată): antetul (parcelele și data, pastila stării, laboratorul, aceleași acțiuni), mesajul „la laborator de N
zile” / „Neconform”, grila (prelevată cu PV-ul și cine, laboratorul, predată, parcelele, rezultatul, buletinul,
raportul public activ / oprit, ce s-a analizat), substanțele (găsit, LMR, sub / peste limită, nedetectat, plus
„restul nedetectate”), tratamentele din cele 30 de zile dinainte (pauza respectată sau nu) și etapele (`IstoricMic`).
Raportul public nu are casetă separată: starea e în grilă, iar „Vezi raportul” rămâne acțiunea principală (aceeași
fereastră `RaportSheet`). Fără date noi (`AnalizaRow` are deja substanțele). Verificat în demo: 770 / 770 px.

### Parcela (`/parcele?selected=…`)

`FisaParcelaDesktop` + `grilaParcela` / `randuriLastari` / `randuriJurnalParcela` (`src/lib/parcele/fisa-desktop.ts`,
testată). Grila: cultura și soiul · plantele și suprafața · lăstarii (cu „Schimbă”) · stadiul acum, pe lăstari, și
când s-a notat (cu „Actualizează”) · recoltat în an · pe plantă · tratamentele anului și ultima fertirigare · **profitul
estimat** (doar proprietarul: „Rezultat direct” din același calcul ca în Bani; venitul, culesul, tratamentele și
cheltuielile comune stau în `title`; tot calculul e în Bani și rapoarte). Sub grilă: „A început …?”, pauza și solarul,
ca înainte. Stânga: jurnalul ca tabel (data, ce, detalii), ultimele 6 + „Tot jurnalul (n)”. Dreapta: stadiul pe
lăstari (doar zmeură / mur cu lăstari), „Culesul și analiza” (aceeași logică din `CulesSiAnalizaParcela`, cu
`desktop`: data culesului cu „Schimbă”, analiza sezonului; varianta compactă în `CulesSiAnalizaDesktop`) și recolta
pe săptămâni. Data culesului nu se repetă în grilă: e în caseta ei, cu „Schimbă”. Prima variantă depășea cu 78 px;
am unit plantele cu suprafața și tratamentele cu fertirigarea și am pus butoanele stadiului în celula lui. Verificat
în demo: 770 / 770 px. Solarul (culturi, microclimat) nu intră în bugetul „fără derulare” (demo-ul de test e cel de
fructe de pădure).

### Capturile (1440 × 900 și 360)

`e2e/smoke/capturi-39.spec.ts` (doar la cerere, `CAPTURI_39=<dosar>`), rulat pe build-ul de la `38f3c52` (înainte) și
pe cel de acum (după), fiecare într-un demo nou. Nu scrie nimic în demo. Fișierele: `docs/redesign/capturi-39/inainte/`
și `docs/redesign/capturi-39/dupa/`.

| Fișa | Înainte | După | Panoul fișei, înainte → după |
|---|---|---|---|
| Aplicarea | [1440](capturi-39/inainte/1440-aplicare.jpg) | [1440](capturi-39/dupa/1440-aplicare.jpg) | 746 / 746 → 770 / 770 |
| Capcanele | [1440](capturi-39/inainte/1440-capcane.jpg) | [1440](capturi-39/dupa/1440-capcane.jpg) | **934 / 673 (derula)** → 697 / 697 |
| Magazia | [1440](capturi-39/inainte/1440-magazie.jpg) | [1440](capturi-39/dupa/1440-magazie.jpg) | 746 / 746 → 770 / 770 |
| Analiza | [1440](capturi-39/inainte/1440-analiza.jpg) | [1440](capturi-39/dupa/1440-analiza.jpg) | 746 / 746 → 770 / 770 |
| Parcela | [1440](capturi-39/inainte/1440-parcela.jpg) | [1440](capturi-39/dupa/1440-parcela.jpg) | 746 / 746 → 770 / 770 |
| Carcasa (Acasă) | [1440](capturi-39/inainte/1440-carcasa.jpg) | [1440](capturi-39/dupa/1440-carcasa.jpg) | — |

Înainte, în demo, doar capcanele derulau; celelalte încăpeau, dar cu o singură coloană de rânduri pe jumătate din
lățime. Panoul a crescut cu 24 px fiindcă bannerul demo are acum 32 px în loc de 56.

**Telefonul (360):** pentru fiecare fișă, lista și fișa deschisă de pe primul rând (`360-<fișa>-lista.jpg`,
`360-<fișa>-fisa.jpg`), plus Acasă cu bannerul (`360-carcasa.jpg`), în ambele dosare. Comparate pixel cu pixel
(prag 40 / 255): 8 din 11 perechi sunt **identice**. Celelalte trei diferă doar prin date: la analiză (lista și
fișa) ordinea parcelelor („Maravilla + Delniwa Nord” / „Delniwa Nord + Maravilla”), care vine din ordinea în care
demo-ul a scris parcelele analizei (codul listei și al foii, `lista.ts`, `AnalizaFisa.tsx`, `model.ts`, n-a fost atins
în 39); în Acasă vremea de acum (4° față de 2° cu „vânt 32 km/h”).

**Paznicul:** `e2e/smoke/fise-39.spec.ts` (în `test:e2e:smoke`): într-un demo nou, la 1440 × 900, fiecare dintre
cele cinci fișe se deschide (`data-fisa`), are grila și cel puțin un tabel, iar panoul ei nu derulează. 5 / 5 verzi.


---

## §2 Carcasa compactă pe desktop

Doar de la 1024 px (clase `lg:` din `adaptiv`, „Carcasa”, sau `useEsteDesktop` unde se schimbă mărimea butonului);
sub 1024 nimic nu se schimbă.

Măsurat cu `capturi-39.spec.ts` (`carcasa.json` în `capturi-39/inainte` și `capturi-39/dupa`), pe build-ul de la
`38f3c52` și pe cel de acum, în câte un demo nou, la 1440 × 900. Bannerele actelor și notificărilor nu apar în demo:
coloana „Înainte” spune clasele lor de telefon, nu o măsură.

| Element | Înainte (1440) | După (1440) |
|---|---|---|
| Bannerul demo | **56 px** (măsurat: bara laterală începea la 56), text 16 px, buton rotund `h-8`, „×” de 24 px | **32 px** (măsurat), text 13 px pe un rând, „Creează-ți ferma” `d` (32), „×” `d-icon` (32) |
| Bara laterală (începe sub banner) | `top: 48` fix | `top: 32` pe desktop, 48 între 768 și 1023 |
| Contul (subsolul barei) | **48 px** (măsurat), avatar 36 px, text 15 px, numele pe mai multe rânduri | 32 px, avatar 24 px, text 13.5 px, numele pe un rând (întreg în `title`) |
| „Scrie-mi o problemă sau o sugestie” | **56 px** (măsurat: trei rânduri) | „Scrie-mi o problemă” (decizia 6), textul întreg în `title` și `aria-label` |
| Numele din bară | puteau trece pe două rânduri când lista derulează | pe un rând (`lg:truncate`), cu `title` |
| Subsolul barei | `p-2` | `p-1.5` |
| Bannerul actelor fermei (decizia 9) | clasele de telefon: `py-3`, text 15 px, buton 48 | cel mult 36 px, text 13 px, butonul 32 |
| Bannerul notificărilor (decizia 9) | clasele de telefon: iconița în casetă de 40 px, butoane 48 | cel mult 36 px, caseta de 24 px, butoanele de 32 px |

Celelalte elemente ale carcasei, verificate: rândurile modulelor erau deja de 32 px (37), clopoțelul și „Strânge bara”
32 px, antetul cu logo-ul neschimbat (logo-ul e desen, nu text). Banda „Instalează” e doar pe telefon (`md:hidden`).

**Testul de densitate** măsoară acum și carcasa, pe fiecare pagină: zona `carcasa` = `aside[aria-label="Navigare
desktop"]` + `[data-banner]`, cu regulile comune (text, controale, clase de telefon) plus două noi: `rand-bara`
(un rând al listei sau al subsolului `data-subsol-bara` peste 32 px) și `banda-inalta` (demo peste 32 px, celelalte
peste 36 px). Proba pe Acasă, Comenzi, Tratamente și ferestrele barei a găsit la 1280 × 800 „Scrie-mi o problemă”
la 37 px (lista derulează, bara de derulare îngustează rândul): numele stau acum pe un rând. După: 0 la 1440 și la 1280.
Rularea întreagă e la final.

---

## §4 Admin și Asociație

Fără cont de superadmin în sesiunea asta (decizia 7): `/admin/*` și Asociația nu s-au deschis, iar
`e2e/admin-access.spec.ts` nu a rulat. Rămâne verificarea din promptul 38 (amândouă au `data-desktop-compact`). Ce s-a
schimbat în 39 și le atinge: doar carcasa (bannerul demo, subsolul barei, bannerele), aceeași pentru toate paginile,
măsurată de testul de densitate pe paginile fermei.

---

## §3 „Încasează” doar la proprietar, și pe server

### Migrarea `supabase/migrations/20261211100000_incasare_doar_proprietar.sql` (neaplicată)

Ce face:

1. `mark_comanda_incasata` — doar proprietarul.
2. `adauga_plata_vanzare` — doar proprietarul.
3. `reopen_comanda_atomic` — o comandă cu bani notați (încasată sau cu o parte primită) o redeschide doar proprietarul.
4. **Nou:** `livreaza_comanda_cu_plata(p_comanda_id, p_delivered_qty, p_suma_primita_lei, p_plata_id)` —
   `SECURITY DEFINER`, `search_path` fix (`public`), aceleași verificări ca `set_comanda_delivered` (ferma curentă,
   proprietar sau operator cu „Scrie” pe Comenzi), aceeași ordine a blocărilor (cea de stoc, apoi rândul comenzii),
   livrarea + avansul într-o tranzacție. Idempotentă pe cheie: dacă avansul cu această cheie e deja pe vânzare,
   întoarce rândurile scrise; pe o comandă deja livrată fără cheia ei, **refuză** (`COMANDA_DEJA_LIVRATA`), altfel
   ar fi o cale de încasare după livrare (`set_comanda_delivered` întoarce `already_delivered` fără eroare).
   `revoke ... from public, anon` + `grant ... to authenticated, service_role`.
5. `deliver_order_atomic` — `revoke execute ... from public, anon, authenticated`, `grant ... to service_role`.
   Verificat înainte: nimic din aplicație, din magazin (`src/app/comanda`, rutele `api/shop`) sau din
   `supabase/functions` nu o cheamă; în bază o cheamă doar `deliver_shop_order_atomic` și
   `deliver_shop_order_atomic_partial` (`SECURITY DEFINER`, proprietar `postgres`, deci apelul din interior nu are
   nevoie de dreptul lui `authenticated`); `validate_comanda_status_transition` o pomenește doar într-un mesaj.

**Identitatea corpurilor cu producția** (condiția 1). Imediat înainte de commit am comparat în bază (doar citire), pe
linii, corpul din migrare cu `pg_get_functiondef` pentru fiecare funcție atinsă (`except all` în ambele sensuri).
Rezultatul: toate liniile care apar doar în migrare au „-- 39:”; liniile care apar doar în producție sunt exact
verificările de drepturi înlocuite. Restul corpului e identic, linie cu linie.

| Funcția | Linii scoase (producție) | Linii puse (migrare, toate „-- 39:”) |
|---|---|---|
| `mark_comanda_incasata` | `if not (public.is_tenant_owner(v_tenant_id) or public.operator_can_write('comenzi')) then`<br>`raise exception 'forbidden_read_only';` | `if not public.is_tenant_owner(v_tenant_id) then`<br>`raise exception 'Doar proprietarul fermei încasează.'`<br>`using errcode = '42501', detail = 'INCASARE_DOAR_PROPRIETAR';` |
| `adauga_plata_vanzare` | `if not (` · `public.is_tenant_owner(v_tenant_id)` · `or public.operator_can_write('comenzi')` · `or public.operator_can_write('livrari')` · `) then` · `raise exception 'forbidden_read_only';` | aceleași 3 linii ca la `mark_comanda_incasata` |
| `reopen_comanda_atomic` | — (nimic scos) | 8 linii, după „Doar comenzile livrate pot fi redeschise”: dacă nu e proprietarul și vânzarea are status de încasat sau `suma_incasata_partial_lei > 0` → `raise ... using errcode = '42501', detail = 'REDESCHIDERE_DOAR_PROPRIETAR'` |

`end if;` de după verificare rămâne linia originală. Funcția nouă și cele două `revoke` / `grant` nu au corespondent în
producție.

### Harta, pe persoane (după aplicarea migrării)

| Cine | Înainte | După |
|---|---|---|
| Proprietarul | tot | tot |
| Operator cu „Scrie” pe Comenzi, la livrare | Cash / Transfer / Nu a plătit, avans în a doua cerere | la fel; avansul în aceeași cerere cu livrarea |
| Operator, după livrare | serverul primea `mark_comanda_incasata`, `adauga_plata_vanzare` (interfața le ascundea din 38) | refuzat pe server |
| Operator, „Redeschide” cu bani notați | permis (plata se ștergea) | refuzat pe server, ascuns în interfață |
| Operator doar cu „Scrie” pe Livrări | serverul primea `adauga_plata_vanzare`, `deliver_order_atomic` | ambele refuzate |
| Livratorul cu token | doar „Livrat” la magazin, fără bani | neschimbat |
| Material săditor | doar proprietarul | neschimbat |

Găsit în trecere, neschimbat (e livrare „la ușă”, permisă de decizia A): `deliver_shop_order_atomic` și
`deliver_shop_order_atomic_partial` (proprietar sau operator cu „Scrie” pe Livrări) au `EXECUTE` la `authenticated` și
primesc starea plății. Aplicația nu le cheamă. Dacă vrei să le închizi și pe ele, e un `revoke` de o linie fiecare.

### Aplicația

- `src/lib/vanzari/incasari.ts`: `poateIncasa` (după livrare, doar proprietarul), `poateNotaPlataLaLivrare`,
  `poateRedeschide`.
- `src/lib/comenzi/display.ts`: `comandaAreBaniNotati` (încasată sau cu o parte primită; operatorul are starea plății
  din `comenzi_stare_plata`).
- `src/lib/comenzi/actiuni-fisa.ts` + `useComandaFisa`: „Redeschide” ascuns operatorului când comanda are bani notați.
- `src/lib/supabase/queries/comenzi.ts`: `livreazaComandaCuPlata` — RPC-ul nou; la `PGRST202` / `42883` (fără
  migrare) drumul de dinainte: livrarea neîncasată, apoi `adauga_plata_vanzare` cu aceeași cheie. Dacă a doua cerere
  e refuzată, livrarea rămâne făcută și vânzarea neîncasată (`plataNotata: false`): **operatorul nu rămâne blocat la
  livrare**, nici înainte, nici după migrare (condiția 3).
- `useComandaActions.deliverCuPlata` + `StopSheet` (Livrări): „A dat X lei” trece prin `livreazaComandaCuPlata`;
  Cash / Transfer / Nu a plătit rămân pe `set_comanda_delivered`, ca înainte.
- Mesajele vin de la server, în română („Doar proprietarul fermei încasează.”, „Comanda are bani încasați. Doar
  proprietarul fermei o poate redeschide.”).
- `CLAUDE.md`: paragraful „Banii doar proprietarul”.

### Teste

- `src/lib/vanzari/__tests__/incasare-39.test.ts`: regula pe rol, `comandaAreBaniNotati`, „Redeschide” în acțiunile
  fișei.
- `src/lib/supabase/queries/__tests__/livreaza-cu-plata.test.ts`: o singură cerere cu cheia; căderea pe drumul vechi
  la `PGRST202` (trei cereri, aceeași cheie); la `42883` cu suma refuzată livrarea rămâne; altă eroare se aruncă; suma
  0 nu pleacă.

### De verificat pe server după ce aplici migrarea

Scenariile, într-un demo nou, cu un operator invitat din link în acel demo:

1. proprietarul: `mark_comanda_incasata` și `adauga_plata_vanzare` → merg;
2. operator cu „Scrie” pe Comenzi: `mark_comanda_incasata` → refuzat (`INCASARE_DOAR_PROPRIETAR`);
3. același operator: `adauga_plata_vanzare` → refuzat;
4. același operator, la livrare: `set_comanda_delivered(…, 'platit')` → merge; `livreaza_comanda_cu_plata` cu 50 din
   120 lei → merge (50 primiți, rest 70); aceeași cheie încă o dată → nu dublează; pe o comandă deja livrată, cu altă
   cheie → refuzat (`COMANDA_DEJA_LIVRATA`);
5. același operator: „Redeschide” pe o comandă încasată → refuzat (`REDESCHIDERE_DOAR_PROPRIETAR`); pe una livrată
   neîncasată, fără avans → merge;
6. operator doar cu „Citește”: toate → `forbidden_read_only`;
7. livratorul cu token: `POST /api/livrator/deliver` → neschimbat;
8. `deliver_order_atomic` chemată de un utilizator → `permission denied`.

---

## Rulările de la final

Înainte de fiecare push: `test:critical:unit` (205 fișiere, 1571 de teste), `lint` (0 erori, aceleași 4 avertismente
vechi), `typecheck`, `check:kit` (411 fișiere), `check:brand`, `build`: toate verzi.

`npm run test:e2e:smoke`, întreg, pe build-ul de producție (44,9 min): **39 trec, 5 pică, 7 sărite** (capturile la
cerere). Testul de densitate a trecut la 1440 × 900 și la 1280 × 800, cu bara laterală și bannerele (zona `carcasa`).
Cele 5 eșecuri aveau o singură cauză, a mea: în „Culesul și analiza” de pe fișa parcelei, linkul analizei era tăiat
(`truncate`) în coloana îngustă (108 px la 1280, 36 px la 1440), iar testele „text în chenar” nu primesc text tăiat.
Textul trece acum pe rândul următor (și pragul din fișa Magaziei, din același motiv).

A doua rulare, a fișierelor picate (`desktop-35`, `desktop-36`, `desktop-37`, `text-in-chenar`, `fise-39`): 33 trec, 3
pică, toate legate de fișa parcelei:
- fișa derula iar la 1440 × 900 (rândul analizei pe două rânduri a lungit coloana din dreapta), în `fise-39` și
  `desktop-37`: lăstarii se scriu „An 1” / „An 2” (nu mai trec pe două rânduri), graficul are 90 px în loc de 110;
- `desktop-36` căuta caseta separată „Profit pe parcelă (estimat)” din promptul 36: după plan, profitul stă în grilă,
  cu detaliul în `title`. Testul verifică acum celula „Profit estimat <an>” și detaliul ei (venitul, cheltuielile
  comune).

A treia rulare: `fise-39` 5 / 5, `desktop-36` + `desktop-37` 24 / 24. `desktop-35` și `text-in-chenar` au trecut în
rularea a doua; ultima schimbare (lăstarii mai scurți, graficul mai mic) doar micșorează fișa parcelei, așa că nu le-am
mai rulat. Capturile „după” sunt refăcute pe build-ul final.

`e2e/admin-access.spec.ts` nu a rulat (decizia 7).

## Ce rămâne

1. Aplici migrarea `20261211100000_incasare_doar_proprietar.sql` și rulezi cele 8 scenarii din §3. Până atunci
   aplicația merge pe drumul vechi (calea de rezervă la `PGRST202` / `42883`), fără ca operatorul să rămână blocat la
   livrare.
2. §4: Admin și Asociația, de văzut cu un cont de superadmin.
3. Merge-ul în `main` îl faci tu.


---

## Verificarea de după merge (11.12.2026, branch `redesign/39-verificare`, din `origin/main` `edc0c01`)

Migrarea `20261211100000_incasare_doar_proprietar.sql` e aplicată în producție (de Andrei). Totul a rulat pe un build
de producție al lui `main` (`next start`), cu baza de producție, doar în demo-uri noi create din `/start`. Ferma
`99485d6b-…` nu e atinsă: spec-ul se oprește înainte de orice scriere dacă sesiunea nu e un demo sau dacă ferma e
aceea.

### Încasarea pe server: `e2e/smoke/incasare-server.spec.ts` (nou), cu `INCASARE_SERVER=1`

Spec-ul nu exista pe `main` (era doar în plan), l-am scris acum. Pornește doar cu `INCASARE_SERVER=1` (altfel e
sărit, deci setul smoke obișnuit nu-l rulează). Un demo nou „Fructe de pădure”; proprietarul demo-ului invită din
link (`/api/farm-members/create-invite`) doi operatori, „Scrie” și doar „Citește” pe Comenzi, care intră prin
`POST /api/invite/accept`, în browsere separate (conturi `@operator.caietulfermei.local`). RPC-urile se cheamă cu
cheia publică și tokenul din cookie-ul fiecăruia, fără service role. Comenzile de test (2 kg × 60 lei = 120 lei) le
creează proprietarul, în demo, și le pune „în livrare” cu `set_comanda_in_delivery`.

Rezultatul (demo `a57b24c5-…`): **7 / 7 teste trec, toate cele 8 scenarii ca în plan** (56 s).

| # | Cine · ce | Rezultat |
|---|---|---|
| 1 | proprietarul: `adauga_plata_vanzare` (20 lei), apoi `mark_comanda_incasata` | merg; vânzarea „platit” |
| 2 | operator „Scrie”: `mark_comanda_incasata` | refuzat: `42501` · `INCASARE_DOAR_PROPRIETAR` · „Doar proprietarul fermei încasează.” |
| 3 | operator „Scrie”: `adauga_plata_vanzare` | refuzat: `42501` · `INCASARE_DOAR_PROPRIETAR`; vânzarea neschimbată |
| 4a | operator „Scrie”: `set_comanda_delivered(…, 'platit')` | merge; vânzarea „platit” |
| 4b | operator „Scrie”: `livreaza_comanda_cu_plata` cu 50 din 120 lei | merge; primiți 50, rest 70 |
| 4c | aceeași cheie încă o dată | merge, nu dublează: tot 50 lei, cheia o singură dată în `plati_aplicate` |
| 4d | altă cheie pe comanda deja livrată | refuzat: `P0001` · `COMANDA_DEJA_LIVRATA` |
| 5a | operator „Scrie”: redeschide comanda încasată | refuzat: `42501` · `REDESCHIDERE_DOAR_PROPRIETAR`; rămâne livrată |
| 5b | operator „Scrie”: redeschide comanda livrată neîncasată, fără avans | merge (status „confirmata”, vânzarea ștearsă) |
| 6 | operator „Citește”: `set_comanda_delivered`, `livreaza_comanda_cu_plata`, `reopen_comanda_atomic` | refuzate: `forbidden_read_only` |
| 6 | operator „Citește”: `mark_comanda_incasata`, `adauga_plata_vanzare` | refuzate, dar cu `INCASARE_DOAR_PROPRIETAR` (vezi mai jos) |
| 7 | `POST /api/livrator/deliver` cu un token inexistent | `401`; comanda și vânzarea neschimbate |
| 8 | operator „Scrie”: `deliver_order_atomic` | refuzat: `42501` · „permission denied for function deliver_order_atomic” |

Două abateri de la textul planului, amândouă fără efect asupra regulii:

- **Scenariul 6:** planul scria „toate → `forbidden_read_only`”. După migrare, `mark_comanda_incasata` și
  `adauga_plata_vanzare` verifică întâi proprietarul, deci și operatorul „Citește” primește „Doar proprietarul fermei
  încasează.” (`INCASARE_DOAR_PROPRIETAR`). E tot un refuz, cu mesajul mai precis; celelalte trei RPC-uri dau
  `forbidden_read_only`, ca înainte.
- **Scenariul 7:** n-am creat un livrator în demo. Rândul lui din `farm_members` n-are `user_id`, iar curățarea
  demo-urilor îl numără ca „alt membru” (`semneFermaReala`), deci demo-ul n-ar mai fi fost șters niciodată. Am
  verificat ruta cu un token inexistent (`401`, comanda neatinsă). Ruta și `markShopOrderLivrata` nu sunt atinse de
  migrare și scriu doar `shop_orders.status`, niciodată în `vanzari`.

Operatorii din link legați doar de acest demo pleacă la curățarea demo-ului (după 24 h), împreună cu el.

### Setul smoke întreg, după ultimele reparații ale fișei parcelei

`npm run test:e2e:smoke`, pe același build de producție al lui `main` (`edc0c01`): **72 trec, 0 pică, 14 sărite**
(49,3 min). Sărite: capturile la cerere (`capturi-37` 4, `capturi-38` 1, `capturi-39` 2) și `incasare-server` (7, fără
`INCASARE_SERVER=1`; rulat separat, mai sus).

| Fișierul | Trec |
|---|---|
| `pasi-principali` | 19 / 19 |
| `desktop-35` | 13 / 13 |
| `desktop-36` | 17 / 17 |
| `desktop-37` | 7 / 7 |
| `desktop` | 4 / 4 |
| `fise-39` (fișele la 1440 × 900) | 5 / 5 |
| `densitate-desktop` (1440 × 900 și 1280 × 800, cu carcasa) | 2 / 2 |
| `text-in-chenar` (360, 360 mare, 1440) | 3 / 3 |
| `inapoi-foi` | 1 / 1 |
| `demo-domeniu` | 1 / 1 |

Cele trei eșecuri din a doua rulare a lui 39 (fișa parcelei la 1440 × 900 în `fise-39` / `desktop-37`, caseta de
profit din `desktop-36`) nu mai apar; `desktop-35` și `text-in-chenar`, nerulate după ultima schimbare, trec și ele.

Nimic nu s-a scris în afara demo-urilor create de teste. Punctul 1 din „Ce rămâne” e încheiat; rămân §4 (Admin și
Asociația, cu un cont de superadmin) și curățarea demo-urilor, care le șterge singură după 24 h.
