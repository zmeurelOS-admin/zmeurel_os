# Raport, promptul 42: RLS evaluat o dată pe interogare, livrările vechi ale magazinului, verificarea roșie din CI

12 decembrie 2026. Branch `redesign/42`, din `origin/main` (`ba3a141`), urcat pe secțiuni, fără merge.
Cele trei migrări **nu sunt aplicate**. Nimic scris la ferma Zmeurel: toate scrierile au fost în ferme demo noi.

## Pe scurt

| Secțiune | Stare |
|---|---|
| §3. `check:server-supabase-boundaries` | verde, fără excepții; `check:critical` trece întreg |
| §2. Livrările vechi ale magazinului | migrarea scrisă (`revoke`), testată; funcțiile rămân în bază |
| §1. Politicile RLS învelite | două migrări scrise: 247 de politici în `public`, 23 în `storage` |
| §1. Proba drepturilor, „înainte” | rulată: 84 de tabele, 5 vederi, 7 depozite de fișiere, 4 sesiuni |
| §1. Măsurătoarea „înainte” | făcută pe o fermă demo umplută |
| Proba și măsurătoarea „după” | de rulat de tine, după aplicare |

Cel mai mare câștig așteptat e la **capcane**: o fermă cu 640 de verificări așteaptă acum 203 ms la citire, iar salvarea
unui singur rând recitește tot grupul, în 170 ms. Simulat cu politicile învelite: aproximativ 1 ms fiecare.

## De făcut de tine, în ordine

**1. Aplici migrările**, în editorul SQL Supabase, fiecare fișier întreg, pe rând:

1. `supabase/migrations/20261213100000_rls_inveleste_public.sql`
2. `supabase/migrations/20261213110000_rls_inveleste_storage.sql`
3. `supabase/migrations/20261213120000_livrare_magazin_fara_authenticated.sql`

Nu depind de publicarea aplicației și pot fi rulate de mai multe ori. Dacă apare:

- „lock timeout”: un tabel era ocupat; nu s-a schimbat nimic, rulezi din nou;
- „Politici schimbate sau lipsă față de fotografie”: cineva a modificat o politică între timp; nu s-a schimbat nimic,
  trimite-mi mesajul și refac fotografia;
- „must be owner” la a doua: editorul nu are drept pe `storage.objects`; prima rămâne bună, îmi spui.

**2. Proba „după”** (aproximativ 5 minute; face două ferme demo noi):

```powershell
npm run build
```

```powershell
$env:RLS_PROBA = 'dupa'; npm run test:e2e:smoke -- rls-proba; Remove-Item Env:RLS_PROBA
```

Trebuie să scrie `[rls-proba] zero diferențe`. Altfel, testul pică și listează fiecare diferență.

**3. Măsurătoarea „după”**: rulezi tot fișierul `docs/redesign/rls/explain-42.sql` în editorul SQL. Arată tabelul de la
§1, cu valorile noi.

**4. Livrările magazinului închise:**

```powershell
$env:INCASARE_SERVER = '1'; $env:MAGAZIN_INCHIS = '1'; npm run test:e2e:smoke -- incasare-server; Remove-Item Env:INCASARE_SERVER, Env:MAGAZIN_INCHIS
```

**Dacă ceva nu merge**, anularea, tot în editorul SQL:

| Migrarea | Anularea |
|---|---|
| `20261213100000` (`public`) | `docs/redesign/rls/anulare-public.sql` |
| `20261213110000` (`storage`) | `docs/redesign/rls/anulare-storage.sql` |
| `20261213120000` (magazin) | `docs/redesign/rls/anulare-magazin.sql` |

## §1. RLS evaluat o dată pe interogare

**Fotografia politicilor** a fost citită din producție la **12 decembrie 2026, 23:43:03 (ora României; 21:43:03 UTC)**, chiar înainte de ultimul commit al migrărilor:
324 de politici, din care 270 de învelit, neschimbate față de citirea de la 21:51. Migrările sunt generate din ea de `scripts/rls-inveleste.mjs`.

**Ce se schimbă**: doar `f()` → `(select f())`, la `auth.uid()`, `current_tenant_id()`, `is_superadmin()`,
`operator_can_read('…')`, `operator_can_write('…')`. `is_tenant_owner(tenant_id)` rămâne cum e, cum ai ales. Numele,
comenzile și rolurile politicilor nu se ating.

**Siguranța migrării.** O singură tranzacție pe fișier, cu o gardă la început și una la sfârșit:

- am refăcut local schema goală, cu cele 324 de politici din producție, și am rulat migrările de două ori la rând: 270
  schimbate, zero apeluri rămase neînvelite, zero diferențe în afara învelirii;
- anularea aduce înapoi exact textele din producție;
- garda a oprit fiecare din cele patru stricări încercate (politică schimbată, politică lipsă, condiție slăbită, apel
  uitat neînvelit), fără nicio modificare rămasă;
- copia locală e Postgres 19, producția 17.6. De aceea am calculat amprentele gărzii și în producție, doar prin citire:
  identice cu cele din migrări, pentru toate cele 270.

**Proba drepturilor** (`e2e/smoke/rls-proba.spec.ts`, rezultatul în `docs/redesign/rls-proba-inainte.json`). Ca
proprietar A, operator A, proprietar B și vizitator fără cont, cu cheia publică:

- proprietarul B și vizitatorul nu văd, nu modifică și nu șterg nimic din ferma A, nici fișiere;
- rulată de două ori, pe ferme diferite, înainte de migrare: zero diferențe, deci comparația e repetabilă.

Față de plan: proba e un test Playwright, nu `scripts/rls-proba.ts`, ca să folosească ajutoarele setului smoke, și face
de fiecare dată ferme noi, fără sesiuni păstrate pe disc. Am adăugat vederile și fișierele, fiindcă a doua migrare atinge
doar fișierele.

**Ce nu acoperă proba:** superadminul și rolurile din Asociație (nu am conturi); modificarea în 36 de tabele goale în
demo (listate în JSON, la `fara_randuri_in_demo`). Acolo rămân citirea, inserarea și garda din migrare.

### Măsurătoarea „înainte”

Ferma demo `869fb87a-7e1a-4290-a0ad-71ea79db5986`, umplută de mine: 615 recoltări, 610 vânzări, 630 de cheltuieli, 640 de
verificări de capcane. Rămâne pe loc, o șterge curățarea zilnică. Timpul de execuție în bază, în ms, ca proprietar:

| Interogarea | Rânduri | **Mediana** | Cele cinci rulări |
|---|---|---|---|
| Recoltările pe sezon | 612 | **0,7** | 35,2 · 0,7 · 0,7 · 0,7 · 0,7 |
| Vânzările cu clientul | 610 | **10,3** | 75,3 · 9,9 · 10,3 · 10,3 · 9,9 |
| Cheltuielile | 630 | **9,4** | 33,8 · 9,2 · 9,5 · 9,4 · 9,2 |
| Datele Raportului anual (8 citiri) | 1.891 | **21,2** | 39,4 · 20,9 · 21,4 · 21,1 · 21,2 |
| Verificările capcanelor | 640 | **203,0** | 196,2 · 220,8 · 205,3 · 194,0 · 203,0 |
| Salvarea unei verificări: recitirea grupului, pe fiecare rând salvat | 1 | **170,4** | 164,9 · 194,4 · 171,7 · 159,2 · 170,4 |
| Ferma mea (`tenants`) | 1 | **7,1** | 35,6 · 7,1 · 7,1 · 6,8 · 7,2 |

La ce să te aștepți după aplicare:

- **capcanele**: simulat, mediana coboară la 1,1 ms la citire și 1,1 ms la salvare; `tenants` la 0,2 ms;
- **vânzările, cheltuielile, Raportul anual**: aproape la fel. Costul lor e `is_tenant_owner(tenant_id)`, care rămâne pe
  rând;
- **recoltările**: la fel, sunt deja rapide.

La umplerea fermei, salvarea a 100 de verificări odată a depășit limita de timp a bazei, din cauza recitirii de mai sus.
O verificare obișnuită are câteva rânduri, dar încetinirea crește cu istoricul.

### Regula pentru promptele următoare

`CLAUDE.md`, „Database Migrations”: exemplu și lista funcțiilor. O păzește
`src/lib/security/__tests__/politici-noi.test.ts`, pe toate migrările de la `20261213100000` încolo.

## §2. Livrările vechi ale magazinului

Nimic nu cheamă `deliver_shop_order_atomic` și `deliver_shop_order_atomic_partial`: nici aplicația, magazinul, livratorul,
cronurile, scripturile, nici altă funcție din bază. Migrarea ia dreptul de la `public`, `anon` și `authenticated` și se
oprește dacă a rămas vreunul. Un test refuză orice migrare viitoare care l-ar reda. Scenariul 10 din `incasare-server`
verifică refuzul pe sesiuni reale, după aplicare.

## §3. `check:server-supabase-boundaries`

Nouă lanțuri de importuri duceau din codul de server la clientul de browser, pentru câte o funcție mică. Le-am mutat în
fișiere proprii, fără import de client, și fișierele vechi le reexportă:
`src/lib/supabase/erori-schema.ts`, `src/lib/clienti/tip.ts`, `src/lib/vanzari-butasi/sursa.ts`,
`src/lib/bonuri/bucket.ts`. Regula verificării nu s-a schimbat. Nu se schimbă nimic pe ecran.

## Indexurile duble (doar lista)

26 de perechi identice. Migrarea de ștergere vine separat, după 45. Mărimile, în kB:

| Tabelul | Perechea | kB |
|---|---|---|
| `analytics_events` | `analytics_events_created_at_idx` = `idx_analytics_events_created_at` | 1.560 + 1.544 |
| `analytics_events` | `analytics_events_module_idx` = `idx_analytics_events_module` | 464 + 464 |
| `analytics_events` | `analytics_events_event_name_idx` = `idx_analytics_events_event_name` | 464 + 440 |
| `analytics_events` | `analytics_events_tenant_id_idx` = `idx_analytics_events_tenant_id` | 408 + 384 |
| `recoltari` | `idx_recoltari_parcela` = `recoltari_parcela_id_idx` | 160 + 152 |
| `vanzari` | `idx_vanzari_client` = `vanzari_client_id_idx` | 160 + 152 |
| `cheltuieli_diverse` | `idx_cheltuieli_tenant` = `idx_cheltuieli_diverse_tenant_id` | 104 + 104 |
| `recoltari` | `idx_recoltari_tenant` = `idx_recoltari_tenant_id` | 104 + 104 |
| `activitati_agricole` | `idx_activitati_tenant` = `idx_activitati_agricole_tenant_id` | 88 + 88 |
| `vanzari` | `idx_vanzari_tenant` = `idx_vanzari_tenant_id` | 88 + 88 |
| `comenzi` | `comenzi_tenant_idx` = `idx_comenzi_tenant_id` | 72 + 72 |
| `clienti` | `idx_clienti_tenant` = `idx_clienti_tenant_id` | 56 + 56 |
| `culegatori` | `idx_culegatori_tenant` = `idx_culegatori_tenant_id` | 56 + 56 |
| `investitii` | `idx_investitii_tenant` = `idx_investitii_tenant_id` | 56 + 56 |
| `parcele` | `idx_parcele_tenant` = `idx_parcele_tenant_id` | 56 + 56 |
| `profiles` | `profiles_tenant_id_idx` = `idx_profiles_tenant_id` | 40 + 40 |
| `ajustari_stoc` | `idx_ajustari_stoc_tenant` = `ajustari_stoc_tenant_idx` | 16 + 16 |
| `alert_dismissals` | `alert_dismissals_user_tenant_idx` = `alert_dismissals_tenant_user_day_idx` | 16 + 16 |
| `crop_varieties` | `crop_varieties_tenant_id_idx` = `idx_crop_varieties_tenant_id` | 16 + 16 |
| `crops` | `crops_tenant_id_idx` = `idx_crops_tenant_id` | 16 + 16 |
| `farm_invites` | `farm_invites_token_key` (constrângere, rămâne) = `farm_invites_token_idx` | 16 + 16 |
| `shop_campaign_milestones` | `…_campaign_id_threshold_key` (constrângere, rămâne) = `…_campaign_id_threshold_idx` | 16 + 16 |
| `tenant_settings` | `tenant_settings_tenant_id_key` (constrângere, rămâne) = `idx_tenant_settings_tenant_id` | 16 + 16 |
| `vanzari_butasi` | `idx_vanzari_butasi_tenant` = `idx_vanzari_butasi_tenant_id` | 16 + 16 |
| `vanzari_butasi_items` | `vanzari_butasi_items_tenant_id_idx` = `idx_vanzari_butasi_items_tenant_id` | 16 + 16 |
| `activitati_extra_season` | `idx_activitati_extra_tenant` = `idx_activitati_extra_season_tenant_id` | 8 + 8 |

Niciun tabel cu `tenant_id` nu e fără index pe el, deci nu am adăugat indexuri.

## Găsite pe drum, neatinse

Migrările nu schimbă niciun drept, deci acestea rămân exact cum erau. Le-a scos la iveală proba:

1. **Operatorul ajunge la fișierele proprietarului.** Un operator cu drepturi doar pe Comenzi, Tratamente și Recoltări
   poate citi, înlocui și șterge bonurile (`bonuri`) și actele fermei (`legal-docs`), dacă ocolește ecranele aplicației:
   regulile acestor depozite verifică doar ferma.
2. **„Nu” la un modul oprește ecranul, nu citirea din bază.** Același operator poate citi direct din bază clienții,
   culegătorii, parcelele și lucrările. Scrierea îi e refuzată.
3. **Pozele produselor nu se șterg.** Pe `produse-photos` lipsește regula de citire, așa că ștergerea și înlocuirea nu
   fac nimic, nici pentru proprietar. Pozele vechi rămân în depozit.
4. **Adăugarea unui membru în Asociație cu sesiunea unui utilizator** dă eroare (`42P17`, politica se citește pe ea
   însăși).

Primele două merită un prompt de securitate separat.

## Verificări

| Comanda | Rezultat |
|---|---|
| `npm run check:critical` (lint, tipuri, brand, boundaries, teste) | trece; 1.716 teste, 0 erori de lint |
| `npm run check:kit` | trece |
| `npm run build` | trece |
| `npm run test:e2e:smoke`, complet, cu `INCASARE_SERVER=1` | 95 trecute, 0 picate, 15 sărite intenționat (capturi, simulări, proba RLS, scenarii care cer migrări neaplicate) |
| scenariul 10 (`MAGAZIN_INCHIS=1`) | nerulat: cere migrarea 3 |

Workflow-ul „RLS Tenant Isolation Tests” din GitHub pică și pe `main`, din alt motiv (o migrare veche care presupune
date din ferma ta); nu l-am atins.

**Ce a rămas în producție din probe:** ferme demo noi, create din `/start` (le șterge curățarea zilnică, dacă e pe
`sterge`), între ele și `653d43bb-e9d3-47bc-8755-fff80e89d530`, umplută pe jumătate la prima încercare; două fișiere de
sub 1 kB în `produse-photos`, în dosarele fermelor demo, care nu se pot șterge din cauza punctului 3.
