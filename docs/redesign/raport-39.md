# Raportul promptului 39 — fișele pe forma tabelară, carcasa compactă, „Încasează” doar la proprietar și pe server

Branch `redesign/39` (din `origin/main` `38f3c52`), planul în `plan-39.md`, aprobat cu răspunsurile lui Andrei
(1 A · 2 da · 3 da · 4 da · 5 32 px · 6 da · 7 fără cont · 8 da · 9 da · 10 da). Fără merge în `main`.

> Raport în lucru: secțiunile se completează pe măsură ce se încheie; „Starea” de jos spune ce e gata și ce rămâne.

## Starea

| Secțiunea | Starea |
|---|---|
| §3 încasarea (migrarea + aplicația) | gata (migrarea scrisă, **neaplicată**) |
| §2 carcasa + densitatea extinsă | gata |
| §1 fișele (aplicare, capcane, magazie, analiză, parcelă) | gata (capturile înainte / după urmează) |
| §4 Admin / Asociație | fără cont de superadmin: rămâne verificarea din 38 (decizia 7) |
| Capturile și rulările de la final | urmează |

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

---

## §2 Carcasa compactă pe desktop

Doar de la 1024 px (clase `lg:` din `adaptiv`, „Carcasa”, sau `useEsteDesktop` unde se schimbă mărimea butonului);
sub 1024 nimic nu se schimbă.

| Element | Înainte (1440) | După (1440) |
|---|---|---|
| Bannerul demo | ~56 px, text 14 px, buton rotund `h-8`, „×” de 24 px | **32 px** exact, text 13 px pe un rând, „Creează-ți ferma” `d` (32), „×” `d-icon` (32) |
| Bara laterală (începe sub banner) | `top: 48` fix | `top: 32` pe desktop, 48 între 768 și 1023 |
| Contul (subsolul barei) | 48 px, avatar 36 px, text 15 px, numele pe mai multe rânduri | 32 px, avatar 24 px, text 13.5 px, numele pe un rând (întreg în `title`) |
| „Scrie-mi o problemă sau o sugestie” | pe două rânduri (~37 px) | „Scrie-mi o problemă” (decizia 6), textul întreg în `title` și `aria-label` |
| Numele din bară | puteau trece pe două rânduri când lista derulează | pe un rând (`lg:truncate`), cu `title` |
| Subsolul barei | `p-2` | `p-1.5` |
| Bannerul actelor fermei (decizia 9) | ~72 px, text 15 px, buton 48 | cel mult 36 px, text 13 px, butonul 32 |
| Bannerul notificărilor (decizia 9) | ~64 px, iconița în casetă de 40 px | cel mult 36 px, caseta de 24 px, butoanele de 32 px |

Celelalte elemente ale carcasei, verificate: rândurile modulelor erau deja de 32 px (37), clopoțelul și „Strânge bara”
32 px, antetul cu logo-ul neschimbat (logo-ul e desen, nu text). Banda „Instalează” e doar pe telefon (`md:hidden`).

**Testul de densitate** măsoară acum și carcasa, pe fiecare pagină: zona `carcasa` = `aside[aria-label="Navigare
desktop"]` + `[data-banner]`, cu regulile comune (text, controale, clase de telefon) plus două noi: `rand-bara`
(un rând al listei sau al subsolului `data-subsol-bara` peste 32 px) și `banda-inalta` (demo peste 32 px, celelalte
peste 36 px). Proba pe Acasă, Comenzi, Tratamente și ferestrele barei a găsit la 1280 × 800 „Scrie-mi o problemă”
la 37 px (lista derulează, bara de derulare îngustează rândul): numele stau acum pe un rând. După: 0 la 1440 și la 1280.
Rularea întreagă e la final.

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
