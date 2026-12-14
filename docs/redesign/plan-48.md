# Planul promptului 48 — operatorul citește doar ce îi trebuie

Branch `redesign/48`, din `origin/main` (`ab4447c`). Aprobat pe 14.12.2026, cu răspunsurile și verificările de la final.
Implementare pe același branch, commit + push pe secțiuni, **fără merge în `main`**, apoi `docs/redesign/raport-48.md`.
Migrările le scriu, nu le aplic.

## Context

După promptul 46, opt tabele au rămas deschise oricărui operator activ, oricare i-ar fi drepturile: recoltările (cu plata
culegătorilor), tratamentele aplicate, setările fermei (cu prețurile), produsele și cele trei tabele de stoc. Le închid la
fel ca în 46: tabelul întreg la modulul lui, iar celelalte ecrane primesc o listă scurtă. Nimic pentru Asociație.

Ce am verificat: promptul, `CLAUDE.md`, planul, raportul și migrările din 46, codul care citește tabelele și, din producție,
**doar citire** (14.12.2026), politicile, funcțiile și coloanele. Interogările din cele patru funcții le-am trecut prin
`explain` pe producție într-o formă foarte apropiată de cea din anexă. **SQL-ul complet nu a rulat încă nicăieri**: îl
probez local la implementare, înainte de commit (vezi „Proba locală”).

## Pe scurt

| Tabelul | Azi | După | Ceilalți primesc |
|---|---|---|---|
| `recoltari` | orice operator | Recoltări sau Culegători | Parcele: kg pe zi și parcelă; Tratamente: doar zilele de cules |
| `aplicari_tratament`, `aplicari_tratament_produse` | orice operator | Tratamente | Recoltări: pauza; Parcele: lista scurtă, fără doze |
| `produse` | orice operator | Produse | Comenzi: numele și starea, fără preț |
| `tenant_settings` | orice operator | doar proprietarul | prețul activ și pragurile la „Scrie” pe Comenzi sau Clienți; pragul capcanelor la Tratamente |
| `ajustari_stoc`, `miscari_stoc`, `stock_reservations` | orice operator | doar proprietarul | nimic: cifrele vin prin RPC-uri, ca azi |

Trei migrări, fiecare cu anularea ei: funcțiile (`…100000`), citirea pe module (`…110000`), doar proprietarul (`…120000`).

**Unde contrazic promptul, cu motivul din cod:**

1. **Parcelele au nevoie de mai mult decât pauza.** Fișa parcelei arată azi jurnalul tratamentelor, câte s-au făcut în
   sezon, ultima fertirigare și „Tratament planificat”. Doar cu pauza ar scrie „0 tratamente”, adică ceva fals
   (întrebarea 1).
2. **Prețul standard trebuie să ajungă la Comenzi.** Fără el, formularul nu dă eroare: propune tăcut **35 lei/kg**, prețul
   de rezervă din cod. Operatorul ar scrie comenzi cu preț greșit (întrebarea 2).
3. **Operatorul nu are Acasă și nu deschide Stocuri.** Ambele sunt doar ale proprietarului, deci perioada, extrasezonul și
   locația fermei nu trebuie date nimănui. Livrările nu citesc locația fermei.
4. **Fără un drum pentru `produse`, comenzile operatorului s-ar salva fără produs** (`produs_id` gol), iar la mai multe
   culturi stocul s-ar scădea mereu de la cultura principală.

---

## §1 Harta

### 1.1 `recoltari`

| Cine citește | Fișierele | Ce folosește | După |
|---|---|---|---|
| Recoltări | `queries/recoltari.ts`, `queries/miscari-stoc.ts` (efectul ștergerii) | tot | tabelul |
| Culegători | `CulegatorPageClient`, `CulegatorStepForm`, `queries/culegatori.ts` | tot: kg, tarif, plata | tabelul |
| Parcele | `useParceleStare`, `queries/estimari.ts` (`getRecoltariParcela`, anii de pe fișă) | zi, parcelă, kg cal. I și II, câți culegători | funcția |
| Parcele, „anul trecut” la estimare | `getRecoltariParcelaAn` | doar cu drept pe Recoltări | tabelul, neschimbat |
| Tratamente (Plan, Capcane, formularul) | `useEstimariCules`, `useMementoAnalize` | parcela și ziua primei recolte de anul trecut | funcția, fără kg |
| Propuneri | `useDatePropuneri` | doar cu „Scrie” pe Recoltări | tabelul |
| Acasă, Stocuri, Rapoarte, registrul, raportul anual | — | doar proprietarul | neschimbat |
| Chatul | `api/chat` | sesiunea utilizatorului | se îngustează singur |

Numele, tariful și plata nu ies din funcție. Pentru „12 kg · 3 culegători” din jurnalul parcelei dau doar **numărul** lor.

### 1.2 `aplicari_tratament`, `aplicari_tratament_produse`

| Cine citește | Ce folosește | După |
|---|---|---|
| Tratamente | tot | tabelele |
| Recoltări (`RecoltareStepForm`), Propuneri | pauza: parcela, ziua, produsul, zilele | funcția, doar aplicările făcute care au pauză |
| Parcele (`useParceleStare`, jurnalul, sezonul) | pauza, plus: starea, ziua planificată, felul tratamentului, numele produselor | funcția, fără doze, cantități, note, cine, vreme |
| Mai mult | doar cu Tratamente | tabelele |
| Acasă, Rapoarte, profitul pe parcele | proprietarul | neschimbat |

Singura diferență vizibilă, la operatorul cu Parcele și fără Tratamente: la tratamentele la sol dispare cantitatea din
jurnal („Gunoi de grajd 0,75 t”). Numele și pauza rămân.

### 1.3 `tenant_settings`

| Cine citește | Ce folosește | După |
|---|---|---|
| Comanda nouă, fișa comenzii, „Din mesaj”, Propuneri („Scrie” pe Comenzi) | prețul standard **activ** și cele două praguri | funcția |
| Fișa clientului („Scrie” pe Clienți) | „Plătește prețul standard: acum X” | funcția |
| Capcanele (Tratamente) | `prag_capcane` | funcția |
| `/notificari/setari` (orice operator) | dacă ferma are loc pentru vreme | funcția: da / nu, fără coordonate |
| Acasă, Setări, Vânzări | restul | doar proprietarul |
| Cronurile, raportul public | service role | neatinse |

Prețurile celorlalte două perioade nu se dau: niciun ecran al operatorului nu le arată. Mesajul WhatsApp citește o coloană
care nu există în bază, deci folosește deja textul implicit; nu se schimbă nimic.

### 1.4 `produse`

| Cine citește | Ce folosește | După |
|---|---|---|
| Produse | tot | tabelul |
| Comanda (`asiguraProdusCultura`, prin `queries/comenzi.ts`) | id, nume, stare, data creării | funcția. **Prețul produsului nu e folosit de nicio comandă**, deci nu iese |
| Formularul parcelei (`ParcelaStepForm`) | se asigură că există produsul culturii | la operatorul fără „Scrie” pe Produse nu se mai cheamă: azi încercarea e refuzată de bază oricum, iar produsul se creează la prima comandă a proprietarului |
| Magazinul, Asociația | service role / pe pauză | neatinse |

### 1.5 Stocul

| Tabelul | Cine îl citește direct | După |
|---|---|---|
| `ajustari_stoc` | doar `/stocuri`, pagină care nu aparține niciunui modul, deci doar a proprietarului | proprietarul |
| `miscari_stoc` | doar chatul | proprietarul |
| `stock_reservations` | nimeni din `src/` | proprietarul |

### 1.6 Ce nu se schimbă pentru nimeni

Funcțiile `security definer` nu trec prin politici, deci răspund la fel: `get_sellable_cal1_stock_summary`,
`stoc_cal1_pe_cultura`, Magazia (`magazie_*`), manopera (`manopera_sincronizeaza_zi`), `create_/update_/delete_recoltare_with_stock`,
`create_ajustare_stoc`, `create_pierdere_stoc`, rezervările (`reserve_*`, `release_*`, `consume_*`).

Registrul, raportul anual și profitul pe parcele nu sunt funcții: citesc tabelele cu sesiunea proprietarului, care vede
tot. Doar două funcții rulează cu drepturile utilizatorului: `create_recoltare_idempotent` (cere „Scrie” pe Recoltări, care
include citirea) și triggerul `check_stock_not_negative` (la operator se declanșează doar din funcții `security definer`).
Nicio vedere și nicio politică a altui tabel nu citește cele opt tabele; `aplicari_tratament_produse` întreabă
`aplicari_tratament` la scriere, dar cine scrie are și citirea.

### 1.7 Ecranele operatorului cu „Nu”

| Operatorul | Ecranul | Înainte | După |
|---|---|---|---|
| Parcele, fără Recoltări | lista și fișa | kg, anii, jurnalul | la fel |
| Parcele, fără Tratamente | fișa | jurnal, pauză, planificat | la fel, fără cantitatea la sol |
| Recoltări, fără Tratamente | recoltarea nouă | avertizarea de pauză | la fel |
| Tratamente, fără Recoltări | Plan, Capcane, tratamentul nou | culesul estimat | la fel |
| Tratamente | Capcane | pragul fermei | la fel |
| Comenzi, fără Produse | comanda nouă | prețul standard, produsul culturii | la fel |
| Culegători, fără Recoltări | fișa culegătorului | kg, plata | la fel (tabelul) |
| orice operator | Ce primești | „Meteo” cu sau fără loc | la fel |

Operatorii vechi, fără drepturi salvate, au doar Comenzi și Livrări. `operator_can_read` nu îi cunoaște, dar
`operator_can_write` da, deci funcțiile pentru Comenzi întreabă scrierea.

---

## §2 Migrările

SQL-ul complet e în anexă. Pe toate: `begin` / `commit`, `lock_timeout = '3s'`, se pot rula de două ori, „NEAPLICATĂ la
scriere”.

| Migrarea | Ce face | Anularea |
|---|---|---|
| `20261217100000_operator_drum_minim_rest.sql` | patru funcții noi; nicio politică | `anulare-48-functii.sql` |
| `20261217110000_operator_citire_recoltari_tratamente_produse.sql` | `alter policy` pe 4 politici, cu gardă | `anulare-48-module.sql` |
| `20261217120000_operator_citire_setari_stoc.sql` | `alter policy` pe 4 politici, cu gardă | `anulare-48-proprietar.sql` |

**Ordinea:** aplicația publicată → `…100000` → `…110000` → `…120000`. Ultimele două nu depind una de alta. La anulare:
politicile întâi, funcțiile la urmă.

**Proba locală**, înainte de commit: un Postgres 17 în memorie (PGlite), instalat în folderul temporar, **nu în proiect**,
deci fără pachet nou. Verific: migrările de două ori la rând, cine ce vede, garda care se oprește la o politică schimbată,
anularea care lasă exact amprentele de azi.

---

## §3 Aplicația

| Fișierul | Schimbarea |
|---|---|
| `src/lib/supabase/drum-minim.ts` | patru funcții noi; tabelul poate fi al mai multor module (`recoltari`: Recoltări sau Culegători) sau doar al proprietarului (`tenant_settings`). Regula rămâne: drumul după drepturi; tabelul doar dacă funcția lipsește (`PGRST202` / `42883`); altă eroare se arată |
| `queries/recoltari.ts`, `queries/estimari.ts` | `getRecoltari`, `getRecoltariParcela` prin drumul minim; filtrele de dată și parcelă se repetă pe rezultat |
| `src/lib/parcele/jurnal-parcela.ts` | numărul culegătorilor vine din `nr_culegatori` când rândurile nu au culegător |
| `queries/tratamente.ts` | `getAplicariTratament`: lista scurtă devine `AplicareRow`, cu dozele goale |
| `src/lib/farm-settings.ts`, `queries/capcane.ts` | prețul activ, pragurile, `prag_capcane` din `setari_pentru_module()`; restul setărilor rămân pe implicit |
| `notificari/setari/page.tsx` | pe server, la operator: `are_loc` din aceeași funcție; fără ea, citirea de azi |
| `queries/produse-cultura.ts`, `ParcelaStepForm.tsx` | produsul culturii prin drumul minim; fără „Scrie” pe Produse nu încearcă să creeze unul |
| `types/supabase.ts`, `CLAUDE.md` | funcțiile noi; secțiunea din 46 completată |

Proprietarul și operatorul cu drept pe modul citesc exact ca azi. Niciun ecran nou.

---

## §4 Proba: `e2e/smoke/rls-proba-48.spec.ts`

`RLS_PROBA=48-inainte|48-dupa`, pe două ferme demo noi, cu ajutoarele din `rls-ajutoare.ts`. Cei patru operatori din 46, plus
unul cu „Scrie” doar pe Culegători. Rulez „înainte”; „după” îl rulezi tu, după aplicare.

| Rândurile | Înainte | După (ce verifică testul) |
|---|---|---|
| `recoltari` | toți văd tot | A, op. Recoltări, op. Culegători: tot. Op. Tratamente, op. Produse: nimic |
| `aplicari_tratament*` | toți văd tot | A, op. Tratamente: tot. Ceilalți: nimic |
| `produse` | toți văd tot | op. Produse: tot. Ceilalți: nimic |
| `tenant_settings`, cele trei de stoc | toți văd tot | niciun operator |
| modificarea pe aceste tabele, la cine nu le mai citește | refuzat | nu vede rândul |
| cele patru funcții | lipsesc | rânduri și coloane pe fiecare operator, față de ale proprietarului |
| RPC-urile de stoc | = proprietarul | = proprietarul, cifră cu cifră |

Proprietarul A, proprietarul B și vizitatorul: nicio schimbare. Orice altă diferență pică testul.

**Cap-coadă**, în `operator-partial.spec.ts` cu `OPERATOR_SIMULAT=1`: op. Recoltări salvează o recoltare și vede pauza; op.
Tratamente un tratament și vede culesul estimat; operatorul A o comandă cu **prețul fermei, diferit de 35**, și cu
`produs_id` completat. Jurnalul simulării trebuie să arate zero întrebări către tabelele închise.

**De știut despre `rls-proba-46`:** verifică și că `recoltari`, `produse`, `tenant_settings`, `ajustari_stoc` și
`aplicari_tratament` sunt deschise. Înainte de migrările 48 rămâne `0 neașteptate`. După aplicarea lor ar pica pe bună
dreptate, așa că îi adaug `RLS_48_APLICAT=1`, care schimbă așteptarea doar pe aceste tabele.

## Testele

- **Unitare:** drumurile minime (proprietar, operator cu drept, operator fără drept, funcția lipsă, altă eroare, lista
  goală); aceeași pauză din tabel și din lista scurtă, inclusiv la aplicările vechi cu produsul în antet; același jurnal de
  parcelă; prețul activ pe fiecare perioadă; migrările 48 (doar `alter policy`, amprente, `revoke` / `grant`, anularea
  completă, coloanele interzise absente).
- **Toate cele cerute în prompt:** `test:critical:unit`, `lint`, `typecheck`, `check:kit`, `check:brand`, `check:critical`,
  `build`, `test:e2e:smoke`, `operator-partial`, `rls-proba-46` cu `46-dupa`, proba nouă „înainte”, `incasare-server`.

Commit + push pe secțiuni: SQL și anulări → drumurile minime → setările și produsele → probele → documentația și raportul.

## Riscuri

| Riscul | Ce îl ține |
|---|---|
| Se aplică politicile înaintea aplicației: prețul propus ar fi tăcut 35, pauza n-ar mai apărea | ordinea scrisă în antetul fiecărei migrări; anularea durează o secundă |
| O filă deschisă cu aplicația veche după aplicare | același efect până la reîncărcare; aplică la câteva ore după publicare |
| O politică schimbată între timp | garda se oprește și nu modifică nimic |
| Chatul, la operatori: nu mai răspunde despre mișcările de stoc | acceptat; e doar la fermele din `FERME_AI` |
| Lista scurtă și tabelul se despart în timp | testele unitare compară rezultatele pe aceleași date |

## `association_members_read_products` (neatinsă aici)

Azi orice membru al Asociației (3 conturi, toate admin) citește produsele **tuturor** fermelor, cu prețuri. În bază sunt 546
de ferme cu produse neaprobate în Asociație și una aprobată. **Propun** o migrare mică, separată, care cere și ca ferma să fie
aprobată, așa cum face deja politica de modificare a Asociației:

```sql
alter policy association_members_read_products on public.produse using (
  exists (select 1 from public.association_members m where m.user_id = (select auth.uid()))
  and exists (select 1 from public.tenants t where t.id = produse.tenant_id and t.is_association_approved)
);
```

E o schiță neprobată: înainte trebuie verificat că membrii pot citi rândul fermei din `tenants`. Momentul potrivit e cel
târziu la repornirea Asociației.

---

## Întrebări

1. **Parcele fără Tratamente: ce vede din tratamente?** Recomand **lista scurtă** (numele, ziua, felul, pauza, planificatele),
   fără doze și cantități. Varianta promptului, doar pauza, ar cere scoaterea jurnalului de tratamente, a numărului și a
   ultimei fertirigări de pe fișa lui.
2. **Prețul standard și pragurile: cine le primește?** Recomand **„Scrie” pe Comenzi sau pe Clienți**, doar prețul activ. Fără
   Clienți, fișa clientului ar arăta 35 în locul prețului fermei.
3. **Stocul, inclusiv rezervările: doar proprietarul?** Recomand **da**: niciun ecran de operator nu le citește.
4. **Numărul culegătorilor pe zi la Parcele?** Recomand **da**: un număr, fără nume. Altfel jurnalul pierde „· 3 culegători”.
5. **Politica Asociației pe `produse`:** recomand **separat**, la repornire sau când spui tu. Aici rămâne neatinsă.

---

## Anexă: SQL-ul

### A. `20261217100000_operator_drum_minim_rest.sql`

```sql
-- Promptul 48: listele scurte pentru ecranele care au nevoie de un tabel al altui modul. Nu schimbă nicio politică: se
-- aplică PRIMA, DUPĂ ce aplicația din promptul 48 e publicată. NEAPLICATĂ la scriere. Se poate rula de mai multe ori.
-- `operator_can_read` întoarce adevărat și pentru proprietar. Comenzi se întreabă cu `operator_can_write`, fiindcă
-- operatorii vechi, fără drepturi salvate, au doar scrierea.
-- Anulare: docs/redesign/rls/anulare-48-functii.sql (după anularea celorlalte două).

begin;
set local lock_timeout = '3s';

-- Recoltările pe zi și parcelă: fără culegător, tarif, bani, observații. Tratamentele primesc doar ziua și parcela.
create or replace function public.recoltari_pentru_module()
returns table (data date, parcela_id uuid, kg_cal1 numeric, kg_cal2 numeric, nr_culegatori integer, created_at timestamptz)
language sql stable security definer set search_path = ''
as $f$
  with d as materialized (
    select public.operator_can_read('recoltari') or public.operator_can_read('culegatori')
             or public.operator_can_read('parcele') as kg,
           public.operator_can_read('tratamente') as zile
  )
  select r.data, r.parcela_id,
         case when d.kg then sum(r.kg_cal1) end,
         case when d.kg then sum(r.kg_cal2) end,
         case when d.kg then count(distinct r.culegator_id)::integer end,
         case when d.kg then max(r.created_at) end
  from public.recoltari r
  cross join d
  where r.tenant_id = (select public.current_tenant_id())
    and (d.kg or d.zile)
  group by r.data, r.parcela_id, d.kg
  order by r.data desc;
$f$;

-- Tratamentele aplicate. Recoltările primesc doar aplicările făcute, cu pauză, și doar produsele care o dau. Parcelele
-- primesc și planificatele, felul și numele produselor. Nimeni nu primește de aici doze, cantități, note, cine, vreme.
-- `produse`: rândurile aplicării, altfel produsul din antet (aplicările vechi din plan), ca pauzaAplicarii din aplicație.
create or replace function public.aplicari_pentru_module()
returns table (
  id uuid, parcela_id uuid, status text, data_planificata date, data_aplicata timestamptz,
  metoda_aplicare text, tip_interventie text, lot_id uuid, created_at timestamptz, produse jsonb
)
language sql stable security definer set search_path = ''
as $f$
  with d as materialized (
    select public.operator_can_read('tratamente') or public.operator_can_read('parcele') as fisa,
           public.operator_can_read('recoltari') as pauza
  )
  select a.id, a.parcela_id, a.status,
         case when d.fisa then a.data_planificata end,
         a.data_aplicata,
         case when d.fisa then a.metoda_aplicare end,
         case when d.fisa then a.tip_interventie end,
         case when d.fisa then a.lot_id end,
         a.created_at,
         case when d.fisa then p.toate else c.cu_pauza end
  from public.aplicari_tratament a
  cross join d
  left join public.produse_fitosanitare f
    on f.id = a.produs_id and (f.tenant_id is null or f.tenant_id = a.tenant_id)
  cross join lateral (
    select coalesce(
      (
        select jsonb_agg(jsonb_build_object(
                 'ordine', x.ordine, 'nume', x.produs_nume_snapshot, 'tip', x.tip_snapshot, 'pauza_zile', x.phi_zile_snapshot
               ) order by x.ordine)
        from public.aplicari_tratament_produse x
        where x.aplicare_id = a.id and x.tenant_id = a.tenant_id
      ),
      case when f.id is not null or a.produs_nume_manual is not null then
        jsonb_build_array(jsonb_build_object(
          'ordine', 1, 'nume', coalesce(f.nume_comercial, a.produs_nume_manual), 'tip', f.tip, 'pauza_zile', f.phi_zile
        ))
      end,
      '[]'::jsonb
    ) as toate
  ) p
  cross join lateral (
    select jsonb_agg(e.rand) as cu_pauza
    from jsonb_array_elements(p.toate) as e(rand)
    where (e.rand ->> 'pauza_zile')::integer > 0
  ) c
  where a.tenant_id = (select public.current_tenant_id())
    and (
      (d.fisa and a.status in ('aplicata', 'planificata'))
      or (d.pauza and a.status = 'aplicata' and c.cu_pauza is not null)
    )
  order by a.created_at desc;
$f$;

-- Setările fermei, cât folosește ecranul operatorului: fără coordonate, fără celelalte perioade, fără Acasă.
create or replace function public.setari_pentru_module()
returns table (
  are_loc boolean, pret_standard_perioada text, pret_standard_activ_lei_kg numeric,
  pret_prag_minim_lei_kg numeric, pret_prag_maxim_lei_kg numeric, prag_capcane jsonb
)
language sql stable security definer set search_path = ''
as $f$
  with d as materialized (
    select public.operator_can_write('comenzi') or public.operator_can_write('clienti') as pret,
           public.operator_can_read('tratamente') as capcane
  )
  select s.latitudine_default is not null and s.longitudine_default is not null,
         case when d.pret then s.pret_standard_perioada end,
         case when d.pret then
           case s.pret_standard_perioada
             when 'varf' then s.pret_standard_varf_lei_kg
             when 'mediu' then s.pret_standard_mediu_lei_kg
             else s.pret_standard_inceput_lei_kg
           end
         end,
         case when d.pret then s.pret_prag_minim_lei_kg end,
         case when d.pret then s.pret_prag_maxim_lei_kg end,
         case when d.capcane then s.prag_capcane end
  from public.tenant_settings s
  cross join d
  where s.tenant_id = (select public.current_tenant_id());
$f$;

-- Produsul culturii pentru comanda nouă: fără preț, descriere, poze.
create or replace function public.produse_pentru_comenzi()
returns table (id uuid, nume text, status text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $f$
  select p.id, p.nume, p.status, p.created_at
  from public.produse p
  where p.tenant_id = (select public.current_tenant_id())
    and (
      (select public.operator_can_read('produse'))
      or (select public.operator_can_read('comenzi')) or (select public.operator_can_write('comenzi'))
    )
  order by p.nume;
$f$;

revoke execute on function public.recoltari_pentru_module() from public, anon;
revoke execute on function public.aplicari_pentru_module() from public, anon;
revoke execute on function public.setari_pentru_module() from public, anon;
revoke execute on function public.produse_pentru_comenzi() from public, anon;
grant execute on function public.recoltari_pentru_module() to authenticated, service_role;
grant execute on function public.aplicari_pentru_module() to authenticated, service_role;
grant execute on function public.setari_pentru_module() to authenticated, service_role;
grant execute on function public.produse_pentru_comenzi() to authenticated, service_role;

notify pgrst, 'reload schema';
commit;
```

### B. `20261217110000_operator_citire_recoltari_tratamente_produse.sql`

Amprentele: `i` = politica de azi (aceeași ca în 46), `d` = cea de după, calculate cu aceeași formulă; formula reproduce
amprentele cunoscute din 46. Proba locală le confirmă pe o bază reală.

```sql
-- Promptul 48: recoltările, tratamentele aplicate și produsele se citesc întreg doar cu dreptul pe modulul lor.
-- NEAPLICATĂ la scriere. Se aplică DUPĂ 20261217100000 și după publicarea aplicației, tot fișierul odată.
-- Anulare: docs/redesign/rls/anulare-48-module.sql

begin;
set local lock_timeout = '3s';
set local search_path = '';

set local caiet.politici = $lista$[
  {"s":"public","t":"recoltari","p":"recoltari_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"9be16bdf954dfc0b199127ed784297f3"},
  {"s":"public","t":"aplicari_tratament","p":"aplicari_tratament_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"883ed8e7826db674a86bad1992c04a40"},
  {"s":"public","t":"aplicari_tratament_produse","p":"aplicari_tratament_produse_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"883ed8e7826db674a86bad1992c04a40"},
  {"s":"public","t":"produse","p":"produse_select_tenant","i":"4a038d3458ca540971c6c90756e1ad60","d":"d4f1ed9d80feba1637c1b09d45972c6c"}
]$lista$;

do $garda_inainte$
declare v_rele text; v_nr integer;
begin
  select count(*), string_agg(t || ' / ' || p, ', ') filter (where (a is null and i is not null) or a not in (coalesce(i, d), d))
  into v_nr, v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_nr = 0 then raise exception 'Lista politicilor e goală: rulează tot fișierul.'; end if;
  if v_rele is not null then raise exception 'Politici schimbate sau lipsă față de 14.12.2026 (nimic nu s-a modificat): %', v_rele; end if;
end;
$garda_inainte$;

alter policy recoltari_select on public.recoltari
  using (tenant_id = (select public.current_tenant_id())
    and ((select public.operator_can_read('recoltari')) or (select public.operator_can_read('culegatori'))));

alter policy aplicari_tratament_select on public.aplicari_tratament
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('tratamente')));

alter policy aplicari_tratament_produse_select on public.aplicari_tratament_produse
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('tratamente')));

alter policy produse_select_tenant on public.produse
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('produse')));

do $garda_dupa$
declare v_rele text;
begin
  select string_agg(t || ' / ' || p, ', ') filter (where a is null or a <> d) into v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_rele is not null then raise exception 'Politici ieșite altfel decât în plan (nimic nu s-a salvat): %', v_rele; end if;
end;
$garda_dupa$;

commit;
```

### C. `20261217120000_operator_citire_setari_stoc.sql`

Antetul, `begin`, cele două `set local` și blocurile `$garda_inainte$` / `$garda_dupa$` sunt **identice** cu cele din B.
Diferă doar lista și politicile:

```sql
-- Anulare: docs/redesign/rls/anulare-48-proprietar.sql
set local caiet.politici = $lista$[
  {"s":"public","t":"tenant_settings","p":"tenant_settings_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"c5d905458db695262eb8cffc244805e1"},
  {"s":"public","t":"ajustari_stoc","p":"ajustari_stoc_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"c5d905458db695262eb8cffc244805e1"},
  {"s":"public","t":"miscari_stoc","p":"miscari_stoc_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"c5d905458db695262eb8cffc244805e1"},
  {"s":"public","t":"stock_reservations","p":"stock_reservations_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"c5d905458db695262eb8cffc244805e1"}
]$lista$;

alter policy tenant_settings_select on public.tenant_settings
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));

alter policy ajustari_stoc_select on public.ajustari_stoc
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));

alter policy miscari_stoc_select on public.miscari_stoc
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));

alter policy stock_reservations_select on public.stock_reservations
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));
```

### D. Anulările

```sql
-- docs/redesign/rls/anulare-48-proprietar.sql
begin;
set local lock_timeout = '3s';
alter policy tenant_settings_select on public.tenant_settings using (tenant_id = (select public.current_tenant_id()));
alter policy ajustari_stoc_select on public.ajustari_stoc using (tenant_id = (select public.current_tenant_id()));
alter policy miscari_stoc_select on public.miscari_stoc using (tenant_id = (select public.current_tenant_id()));
alter policy stock_reservations_select on public.stock_reservations using (tenant_id = (select public.current_tenant_id()));
commit;

-- docs/redesign/rls/anulare-48-module.sql
begin;
set local lock_timeout = '3s';
alter policy recoltari_select on public.recoltari using (tenant_id = (select public.current_tenant_id()));
alter policy aplicari_tratament_select on public.aplicari_tratament using (tenant_id = (select public.current_tenant_id()));
alter policy aplicari_tratament_produse_select on public.aplicari_tratament_produse using (tenant_id = (select public.current_tenant_id()));
alter policy produse_select_tenant on public.produse using (tenant_id = (select public.current_tenant_id()));
commit;

-- docs/redesign/rls/anulare-48-functii.sql (DUPĂ celelalte două)
begin;
set local lock_timeout = '3s';
drop function if exists public.recoltari_pentru_module();
drop function if exists public.aplicari_pentru_module();
drop function if exists public.setari_pentru_module();
drop function if exists public.produse_pentru_comenzi();
notify pgrst, 'reload schema';
commit;
```

---

## Răspunsuri (14.12.2026)

1. **Parcele fără Tratamente:** lista scurtă (numele, ziua, felul, pauza, planificatele), fără doze, cantități, note, cine, vreme.
2. **Prețul activ și cele două praguri:** la „Scrie” pe Comenzi sau pe Clienți. Celelalte perioade nu se dau.
3. **Stocul și rezervările:** doar proprietarul.
4. **Numărul culegătorilor pe zi la Parcele:** da, doar numărul.
5. **`association_members_read_products`:** rămâne neatinsă. Schița merge în raport, la „Pentru un prompt separat”.

### Verificări în plus, înainte de SQL-ul final

- **A. Citirile la pachet:** orice `select` din `src/` care aduce unul dintre cele opt tabele împreună cu altul
  (`produse(...)`, `recoltari(...)`, `aplicari_tratament(...)` etc.). După migrări vin `null` fără eroare: în hartă, apoi pe
  drumul minim sau cu motivul pentru care rămân.
- **B. Scrierile directe:** nicio scriere din `src/` în `stock_reservations`, `miscari_stoc`, `ajustari_stoc`,
  `tenant_settings` nu cere rândul înapoi și toate trec prin funcții `security definer`; la `produse`, insertul cu
  `.select()` rămâne doar la cine are „Scrie” pe Produse.
- **C. Prețul activ:** `setari_pentru_module` dă exact prețul comenzii proprietarului, pe toate valorile
  `pret_standard_perioada`, inclusiv `null` și perioada fără preț; test unitar care compară funcția SQL cu aplicația.
- **D. Stările tratamentelor:** `aplicata` și `planificata` sunt toate stările pe care le arată fișa parcelei (din
  constrângere sau din cod); altfel completez filtrul.

Asociația e pe pauză: nimic nou pentru ea. Nimic scris la ferma `99485d6b-f186-49db-a379-bb9a12d34968`.
