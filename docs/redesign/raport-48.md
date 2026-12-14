# Raport 48 — operatorul citește doar ce îi trebuie

Branch `redesign/48` (din `origin/main`, `ab4447c`). **Nu e îmbinat.** Migrările **nu sunt aplicate**: în baza de producție
nu s-a schimbat nicio politică și nicio funcție. Scrieri doar în ferme demo noi, create de probe.

## Ce se închide la aplicare

| Tabelul | Azi | După | Ceilalți primesc |
|---|---|---|---|
| `recoltari` | orice operator | Recoltări sau Culegători | Parcele: kg pe zi și parcelă, numărul culegătorilor; Tratamente: doar zilele |
| `aplicari_tratament`, `aplicari_tratament_produse` | orice operator | Tratamente | Recoltări: pauza; Parcele: lista scurtă, fără doze |
| `produse` | orice operator | Produse | Comenzi: numele și starea, fără preț |
| `tenant_settings` | orice operator | doar proprietarul | prețul activ și pragurile la „Scrie” pe Comenzi sau Clienți; pragul capcanelor și opțiunile analizei la Tratamente |
| `ajustari_stoc`, `miscari_stoc`, `stock_reservations` | orice operator | doar proprietarul | nimic: cifrele vin prin RPC-uri, ca azi |

Proprietarul și operatorul cu drept pe modul citesc exact ca azi. Niciun ecran nou. Nimic pentru Asociație.

## Ce s-a făcut

- **Migrări** (`supabase/migrations/`): `20261217100000_operator_drum_minim_rest.sql` (patru funcții),
  `20261217110000_operator_citire_recoltari_tratamente_produse.sql` și `20261217120000_operator_citire_setari_stoc.sql`
  (doar `alter policy`, cu gardă pe amprente). Anulările: `docs/redesign/rls/anulare-48-*.sql`.
- **Aplicația:** recoltările, tratamentele aplicate, setările (preț, praguri, capcane, opțiunile analizei, „are loc”) și
  produsul culturii trec prin drumul minim. Înainte de migrare funcția lipsește și se citește tabelul, ca azi.
- **Probe:** `e2e/smoke/rls-proba-48.spec.ts`, `operator-partial.spec.ts` extins, simularea stării de după
  (`simulare-operator.ts`), `docs/redesign/rls/proba-48-local.mjs`, `RLS_48_APLICAT=1` în `rls-proba-46`.
- **Teste unitare:** `drum-minim-48.test.ts`, `migrari-48.test.ts`; `CLAUDE.md` completat.

## Verificările cerute la aprobare

**A. Citirile la pachet.** Singurele `select`-uri care aduc unul dintre cele opt tabele împreună cu altul:

| Unde | Ce aduce | De ce rămâne |
|---|---|---|
| `api/association/offers`, `lib/association/queries.ts` | `produse(...)` | Asociația e pe pauză; neatinsă |
| cronul de dimineață, `lib/analize/raport-server.ts` | pe server, cu service role | politicile nu li se aplică |
| `queries/tratamente.ts` | `aplicari_tratament_produse` la pachet cu aplicarea | același modul; toată citirea trece prin drumul minim |
| `queries/tratamente.ts`, la scriere | la fel | doar cu „Scrie” pe Tratamente |

Nicio aducere la pachet a `recoltari`, `tenant_settings` sau a tabelelor de stoc.

**B. Scrierile directe.** Premisa nu se ține întru totul: scrierile în `tenant_settings` **nu** trec prin funcții
`security definer`, sunt `upsert` direct, iar unul cere rândul înapoi (`farm-settings.ts`). Toate sunt însă ale
proprietarului (politicile de scriere), care păstrează citirea, deci merg. `ajustari_stoc` se scrie doar prin RPC;
`miscari_stoc` doar de seed-ul demo și de curățare, cu service role; `stock_reservations` nu e atinsă din `src/`.
La `produse`, inserarea cu `.select()` rămâne doar la proprietar și la „Scrie” pe Produse.

Rămâne, separat de promptul ăsta: `lib/clienti/import.ts` face `upsert` pe o coloană care nu există în bază
(`whatsapp_b2b_message`), deci acel pas eșuează deja azi.

**C. Prețul activ.** `pret_standard_perioada` poate fi null, `inceput`, `varf`, `mediu`. Fără perioadă = început de sezon;
fără preț sau preț ≤ 0 = rezerva din aplicație. Funcția dă valoarea brută a perioadei active, iar testul unitar compară,
pe 108 combinații scoase din funcția SQL, prețul operatorului cu al proprietarului: identice.

**D. Stările tratamentelor.** Constrângerea permite `planificata`, `aplicata`, `reprogramata`, `anulata`, `omisa`,
`ciorna`. Fișa parcelei arată doar `aplicata` și `planificata`, deci filtrul funcției e complet.

## Diferențe față de planul aprobat

1. `setari_pentru_module()` dă în plus `analize_public_implicit` (la Tratamente). Găsit la verificarea B: fără el,
   operatorul ar fi văzut comutatoarele raportului de analiză pe valorile aplicației și le-ar fi salvat pe analiză, deci
   putea face public ceva ce proprietarul oprise. Anexa din plan nu are coloana.
2. Operatorul fără „Scrie” pe Produse nu mai încearcă să creeze produsul culturii: verificarea stă în
   `asiguraProdusCultura`, nu în `ParcelaStepForm`.
3. `stock_reservations`: aplicația nu mai scrie rezervări, așa că proba creează rândul din demo cu funcția veche
   `set_comanda_in_delivery_with_reservation`.

## Rezultatele probelor

Toate pe 14.12.2026. Serverul local folosește baza de producție; scrierile au fost doar în ferme demo noi.

| Proba | Rezultat |
|---|---|
| `test:critical:unit` | 273 de fișiere, 2270 de teste trecute |
| `lint` | 0 erori, 4 avertismente vechi |
| `typecheck`, `check:kit` (497 de fișiere), `check:brand`, `check:critical`, `build` | trecute |
| SQL local (PGlite): migrările de două ori, cine ce vede, 108 combinații de preț, garda, anulările | trecute |
| `rls-proba-48`, `48-inainte` | trecută: funcțiile lipsesc la toți, stocul e la fel ca la proprietar, niciun tabel gol |
| `rls-proba-46`, `46-dupa` | 80 de schimbări, **0 neașteptate** |
| `operator-partial` cu `OPERATOR_SIMULAT=1` | 7 din 7 |
| `test:e2e:smoke` complet (cu `AI_FERMA_SIMULATA=1` pe server) | 108 trecute, 33 sărite, **1 picat**, 5 nerulate |
| `parcele-44` cu `PARCELE_MIGRAT=1` | 6 trecute, 1 sărit |
| `incasare-server` cu `INCASARE_SERVER=1` | 8 trecute, 1 sărit |

Cel picat e `parcele-44`, „fără migrare: estimarea și «Pe parcelă» lipsesc”. Migrarea 44 (`20261215100000`) e deja
aplicată în producție (coloanele există, verificat doar în citire), deci testul nu mai are ce verifica; cele 5 nerulate
sunt restul fișierului, oprit după el. Rulate cu `PARCELE_MIGRAT=1`, trec. Nu ține de promptul 48 și n-am schimbat testul.

Nerulate aici: probele `48-dupa` (cer migrările aplicate).

## Ce se schimbă în probă la aplicare

`rls-proba-48`, „după”: la cele opt tabele, `A: tot` devine `A: nimic` doar la operatorii din tabelul de mai jos; la
proprietari și vizitator nimic. Funcțiile trec de la „lipsește” la coloanele de mai sus. Stocul rămâne identic.

| Operatorul din probă | Mai citește | Nu mai citește |
|---|---|---|
| A (Scrie Comenzi și Tratamente, Citește Recoltări) | recoltările, aplicările | produsele, setările, stocul |
| Recoltări | recoltările | aplicările, produsele, setările, stocul |
| Tratamente | aplicările | recoltările, produsele, setările, stocul |
| Produse | produsele | recoltările, aplicările, setările, stocul |
| Culegători | recoltările | aplicările, produsele, setările, stocul |

## Ce rămâne pentru tine

1. Îmbini și publici aplicația. **Politicile aplicate înaintea aplicației** ar face ca un operator să primească tăcut
   prețul de rezervă (35 lei) și să nu vadă pauza.
2. La câteva ore după publicare, aplici `…100000`, apoi `…110000` și `…120000`.
3. Rulezi, pe build-ul publicat:

```powershell
$env:RLS_PROBA='48-dupa'; npm run test:e2e:smoke -- rls-proba-48
```

```powershell
$env:RLS_PROBA='46-dupa'; $env:RLS_48_APLICAT='1'; npm run test:e2e:smoke -- rls-proba-46
```

Dacă ceva nu merge: întâi `anulare-48-module.sql` și `anulare-48-proprietar.sql`, apoi `anulare-48-functii.sql`.

De știut: operatorii cu chatul AI (doar fermele din `FERME_AI`) nu mai primesc răspunsuri despre mișcările de stoc.

## Pentru un prompt separat: `association_members_read_products`

Neatinsă aici. Azi orice membru al Asociației (3 conturi, toate admin) citește produsele **tuturor** fermelor, cu prețuri;
la scrierea planului erau 546 de ferme cu produse neaprobate în Asociație și una aprobată. Propunere, **neprobată** (înainte
de ea trebuie verificat că membrii pot citi rândul fermei din `tenants`), cel târziu la repornirea Asociației:

```sql
alter policy association_members_read_products on public.produse using (
  exists (select 1 from public.association_members m where m.user_id = (select auth.uid()))
  and exists (select 1 from public.tenants t where t.id = produse.tenant_id and t.is_association_approved)
);
```
