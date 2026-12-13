# Raport, promptul 46: operatorul vede și atinge doar ce i s-a dat

13 decembrie 2026. Branch `redesign/46`, urcat pe secțiuni, fără merge. Cele cinci migrări **nu sunt aplicate**.
Nimic scris la ferma Zmeurel: toate scrierile au fost în ferme demo noi.

## Pe scurt

| Ce | Stare |
|---|---|
| Migrările și anulările | scrise, probate local pe toate rolurile, cu teste |
| Drumul minim, ales **după drepturi** | în aplicație, testat; aplicația merge la fel înainte și după migrări |
| „Client nou”, „Salvează locația” | ascunse fără „Scrie” pe Clienți |
| Proba „înainte”, pe patru operatori | rulată: azi orice operator citește tot și șterge bonurile și actele fermei |
| Ecranele operatorului, în starea de după migrări | probate cu răspunsuri simulate în browser |
| Proba „după”, pe baza adevărată | de rulat de tine, după aplicare |

**De știut:** pozele produselor **nu se salvează azi deloc**, nici la tine. Baza refuză urcarea așa cum o face aplicația.
Migrarea fișierelor (pasul 4 de mai jos) repară asta.

## De făcut de tine, în ordine

**1. Publici aplicația.** Merge și fără migrări. Invers nu: cu migrările aplicate și aplicația veche, operatorii cu
drepturi parțiale văd liste goale.

**2. Aplici migrările**, în editorul SQL Supabase, fiecare fișier întreg, pe rând:

1. `supabase/migrations/20261213200000_operator_drum_minim.sql`: funcțiile noi; nu schimbă niciun drept
2. `supabase/migrations/20261213210000_operator_citire_pe_module.sql`: citirea pe module
3. `supabase/migrations/20261213220000_operator_citire_comenzi.sql`: comenzile, magazinul, butașii
4. `supabase/migrations/20261213230000_operator_fisiere.sql`: fișierele și pozele produselor
5. `supabase/migrations/20261213240000_asociatie_membri_fara_recursie.sql`: Asociația

Se pot rula de mai multe ori. Dacă apare:

- „lock timeout”: un tabel era ocupat; nu s-a schimbat nimic, rulezi din nou;
- „Politici schimbate sau lipsă față de 13.12.2026”: cineva a modificat o politică între timp; nu s-a schimbat nimic,
  trimite-mi mesajul;
- „Politici ieșite altfel decât în plan”: la fel, nimic nu s-a salvat;
- „must be owner” la a patra: editorul nu are drept pe `storage.objects`; restul rămân bune, îmi spui.

**3. Proba „după”** (aproximativ 7 minute; face două ferme demo noi):

```powershell
npm run build
```

```powershell
$env:RLS_PROBA = '46-dupa'; npm run test:e2e:smoke -- rls-proba-46; Remove-Item Env:RLS_PROBA
```

Trebuie să scrie `0 neașteptate`. Altfel pică și listează fiecare abatere, cu ce era, ce așteptam și ce a ieșit.

**4. Operatorul parțial.** Acum trebuie să treacă toate cinci testele, fără cel sărit:

```powershell
npm run test:e2e:smoke -- operator-partial
```

**Dacă ceva nu merge**, anularea, tot în editorul SQL. Sunt independente, cu o excepție: funcțiile se scot doar după ce ai
anulat citirea pe module.

| Migrarea | Anularea |
|---|---|
| `20261213200000` | `docs/redesign/rls/anulare-46-functii.sql` |
| `20261213210000` | `docs/redesign/rls/anulare-46-citire.sql` |
| `20261213220000` | `docs/redesign/rls/anulare-46-comenzi.sql` |
| `20261213230000` | `docs/redesign/rls/anulare-46-fisiere.sql` |
| `20261213240000` | `docs/redesign/rls/anulare-46-asociatie.sql` |

Probate local: după anulare, politicile ies exact cum sunt azi.

## Condițiile tale

### Drumul se alege după drepturi

`src/lib/supabase/drum-minim.ts` se uită la drepturile operatorului (aceleași din antetele proxy-ului, prin
`resolveFarmMemberAccess`), nu la rezultat:

- proprietarul și operatorul cu „Citește” sau „Scrie” pe modul citesc **mereu tabelul**, chiar dacă vine gol;
- operatorul fără drept cheamă funcția minimă, iar filtrul citirii se repetă pe rezultat;
- dacă funcția nu există încă, se citește tabelul, ca azi. O altă eroare se arată, nu se ascunde.

Testul `drum-minim.test.ts` are cele trei cazuri cerute pentru citirea filtrată goală (proprietar, operator cu drept,
operator fără drept), plus lista goală, migrarea lipsă și numele clientului pe comandă.

### `operator_can_read` întoarce `true` pentru proprietar

Din definiția din producție, citită pe 13 decembrie:

```sql
select public.current_tenant_id() into v_tenant_id;
if v_tenant_id is null then return false; end if;
if public.is_tenant_owner(v_tenant_id) then return true; end if;
```

Verificarea proprietarului vine înaintea oricărei citiri a drepturilor. Pe sesiuni reale:

| `operator_can_read(…)` | proprietar | operator A | op. Recoltări | op. Tratamente | op. Produse |
|---|---|---|---|---|---|
| `clienti`, `culegatori`, `parcele`, `activitati`, `livrari` | **true** | false | false | false | false |
| `comenzi` | **true** | true | false | false | false |
| `recoltari` | **true** | true | true | false | false |
| `tratamente` | **true** | true | false | true | false |
| `produse` | **true** | false | false | false | true |

Operator A are „Scrie” pe Comenzi și Tratamente și „Citește” pe Recoltări; ceilalți, „Scrie” pe un singur modul. Proba
pică dacă proprietarul primește altceva decât `true` la vreun modul.

### Stocul și rezervările

`get_sellable_cal1_stock_summary` și `stoc_cal1_pe_cultura` sunt `security definer`: citesc tabelele cu drepturile lor, deci
politicile noi nu le ating. Proba compară răspunsul fiecărui operator cu al proprietarului, cifră cu cifră:

| Momentul | operator A (Comenzi) | op. Recoltări | op. Tratamente | op. Produse |
|---|---|---|---|---|
| la început | la fel | la fel | la fel | la fel |
| după ce operatorul A pune 1 kg în livrare | la fel | la fel | la fel | la fel |

Cu comanda în livrare, rezervatul crește cu 1 kg, iar disponibilul scade cu 1 kg. Acestea sunt cifrele **de azi**. Pe cele
de după le confirmă aceeași probă, la pasul 3: pică la orice diferență.

### Vederile

Toate cele șase vederi din `public` sunt `security_invoker = true`: aplică politicile tabelelor din spate, cu drepturile
celui care întreabă. Deci se închid odată cu ele. Aplicația nu folosește niciuna.

| Vederea | Ce vede operatorul azi | După |
|---|---|---|
| `parcele_extended` | toate parcelele fermei | doar cu Parcele |
| `activitati_extended` | toate lucrările | doar cu Lucrări |
| `activitati_extra_extended` | la fel (goală în demo) | doar cu Lucrări |
| `vanzari_butasi_extended` | butașii (goală în demo) | nimic |
| `vanzari_extended` | nimic | nimic |
| `campaign_leaderboard` | nimic: niciun utilizator autentificat n-are drept de citire | neschimbat |

### `list_shop_orders_in_delivery_today()`

Confirmat încă o dată că n-o cheamă nimic: nici aplicația, nici rutele `api/livrator` (ele citesc `shop_orders` cu service
role), nici funcțiile Edge, nici scripturile, nici vreo altă funcție din bază. Apare doar în tipurile generate și
într-un test vechi, care nu rulează în CI. Migrarea a treia o ia de la `authenticated`; azi răspunde oricărui operator.

## Proba „înainte” și ce se schimbă

Fișierul: `docs/redesign/rls-proba-46-inainte.json`. Proba veche din promptul 42 (`RLS_PROBA=dupa`) nu se mai potrivește după
aceste migrări; de acum se folosește cea nouă. Coloana „după” e ce verifică testul, nu ce am măsurat.

| Ce | Azi | După |
|---|---|---|
| Clienți, culegători, parcele, lucrări, la operatorul fără modul | le vede pe toate | nimic, doar lista minimă |
| Comenzile, la operatorii cu Recoltări, Tratamente sau Produse | le văd pe toate | nimic |
| `bonuri` (și `magazie/`), `legal-docs`, la **orice** operator | citește, urcă, înlocuiește, **șterge** | nimic |
| Poza produsului, la proprietar | refuzată, și poza nouă, și înlocuirea | merge |
| Poza produsului, la operatorul cu „Scrie” pe Produse | refuzată | merge |
| Scrierea în `association_members` | eroare `42P17` la toți | refuz curat; adminul poate |
| Recoltarea cap-coadă, operatorul cu Recoltări | merge, cu tarif | la fel |
| „Sar peste” din plan, operatorul cu Tratamente | merge | la fel |

Proprietarul câștigă doar pozele produselor și pierde funcția nefolosită de mai sus; restul îi rămâne identic.

## Ce s-a schimbat pe ecrane

- **Comandă nouă:** fără „Scrie” pe Clienți, „Client nou” nu apare. Căutarea fără rezultat spune „Un client nou îl adaugă
  proprietarul.”
- **Fișa comenzii:** „Salvează în Clienți” se ascunde la fel. Nu era în plan, dar e aceeași acțiune și se termina cu eroare.
- **„Din mesaj”:** comanda se salvează cu numele și telefonul scrise pe ea, fără client nou. Tu o poți lega apoi cu
  „Salvează în Clienți”.
- **Livrări:** „Salvează locația” nu apare și nici nu se mai cere poziția telefonului.

Operatorul cu Recoltări, Comenzi și Tratamente a făcut din aplicație o recoltare, o comandă și un tratament, de două ori:
pe baza de azi și cu starea de după migrări simulată în browser (`OPERATOR_SIMULAT=1`). În simulare, aplicația n-a
întrebat niciun tabel închis. Simularea verifică ecranele, nu politicile; pe ele le verifică proba locală și pasul 3.

## Verificările

| Verificarea | Rezultatul |
|---|---|
| `npm run check:critical` (cu `check:brand`, `lint`, `typecheck`, `test:critical:unit`) | trece; 228 de fișiere, 1768 de teste |
| `npm run check:kit` | trece, 432 de fișiere |
| `npm run build` | trece |
| `npm run test:e2e:smoke`, complet | 91 trecute, 0 picate, 25 sărite (capturi, simulări, probele care se pornesc separat, scenarii cu migrări neaplicate) |
| `incasare-server`, cu `INCASARE_SERVER=1` | 8 trecute, 1 sărit (scenariul 10 cere `MAGAZIN_INCHIS=1`) |
| `operator-partial`, pe baza de azi și cu `OPERATOR_SIMULAT=1` | 4 trecute de fiecare dată; testul 5 sărit până aplici migrările |
| `rls-proba-46`, „înainte” | trece |
| Migrările și anulările, pe o bază locală | fiecare migrare de două ori, fără eroare; drepturile pe roluri ca în plan |

## Ce nu acoperă proba

- **Starea de după migrări, pe baza adevărată.** Până la pasul 3, politicile noi sunt probate doar local.
- **Superadminul și adminul Asociației:** nu pot face astfel de conturi fără drepturi speciale. Calea bună a Asociației e
  probată local; pe producție, proba verifică doar refuzul.
- **Butașii și comenzile magazinului:** demo-ul nu are rânduri, deci proba nu poate arăta diferența. Politicile lor sunt
  probate local, cu rânduri.
- **Ultimul admin al Asociației:** protecția „rămâne cel puțin unul” e doar în ruta aplicației, nu în bază.
- Pozele de probă urcate azi în `produse-photos` rămân în folderele fermelor demo, fiindcă baza refuză ștergerea lor.
  Sunt câteva fișiere de câteva sute de octeți.

## Pentru un prompt separat

Tabele pe care orice operator activ le citește în continuare, indiferent de module:

| Tabelul | De ce contează | Cine îl citește legitim |
|---|---|---|
| `recoltari` | plata culegătorilor | Recoltări, Culegători, Tratamente, Parcele, stocul |
| `tenant_settings` | prețurile standard, locația fermei | mai multe ecrane |
| `produse` | prețurile produselor | Comenzi, Produse |
| `ajustari_stoc`, `miscari_stoc`, `stock_reservations` | cantități | stocul |
| `aplicari_tratament`, `aplicari_tratament_produse` | puțin sensibile | pauza, în Recoltări și Parcele |

Fără nimic sensibil, rămân cum sunt: `nomenclatoare`, `meteo_cache`, `produse_fitosanitare`, `crops*`, `shop_campaigns*`,
`farmer_weekly_summary_runs`.

Aș începe cu `recoltari` și `tenant_settings`.
