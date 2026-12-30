# Planul promptului 52 — reparații mici

Branch `redesign/52`, din `origin/main` (`9e10e09`). **Neaprobat încă: niciun rând de cod scris, nicio migrare aplicată.**
După aprobare: commit și push pe secțiuni, fără merge, fără PR, apoi `docs/redesign/raport-52.md`.

Ce am verificat: codul, jurnalele GitHub, producția (doar citire: funcția de metrici, numărul conversațiilor AI, lista
migrărilor) și **toate migrările din repo, reluate de la zero** pe un Postgres în memorie (PGlite), pe o copie.

## Pe scurt: ce am găsit

1. **Pe o bază goală pică 21 de migrări, nu una.** Opt sunt corecturi de date ale fermei Zmeurel. Restul vin din lucruri
   făcute direct în producție, fără migrare (o funcție, un preț, politici, indexuri), și dintr-o migrare dublată. Cu
   reparațiile din §3 puse pe copie și cu cele opt corecturi sărite, trec toate celelalte 350 de fișiere.
2. **Garda reparată nu ajunge pentru metrici.** Cronul rulează la 5–6 dimineața și scrie ziua *curentă*, abia începută.
   Rândul ar ieși aproape gol în fiecare zi (întrebarea 1).
3. **Verificările RLS mai pică dintr-o cauză**, separată de migrări: `version: latest` la Supabase CLI se lovește uneori
   de limita de cereri (așa a picat ultima rulare de pe `main`).
4. **`tsc` cere 3,4 GB**, iar Node dă implicit cam 2 GB. De aici „uneori”.
5. **Ultima definiție din repo a funcției de metrici diferă de producție**, chiar la gardă. Pornesc de la producție.

**Ordinea propusă:** §2 → §3 → §4 → §5 → §1.

---

## §1 Capturile de pe prima pagină

**Fișiere:** `scripts/landing-capturi.mjs`, cele șase `public/landing/captura-*.webp` (780 × 1560, aceleași nume).

**Cum obțin ziua de vară.** Cele șase pagini își citesc datele din browser, deci totul se poate face acolo:

- Ceasul din Playwright (`clock.setFixedTime`) pus pe 14 iulie, ora 10, din anul rulării. Serverul și baza rămân pe azi.
- Scriptul prinde răspunsurile bazei și mută datele cu numărul de zile dintre azi și 14 iulie. Filtrele de dată din
  cereri se mută invers. Nimic mutat nu se scrie înapoi.
- Rămân pe loc datele pe care demo-ul le pune deja vara: începutul culesului (22 iunie, 1 iulie) și analizele (iulie).
- Vremea e un răspuns fix pentru `fetch-meteo`: 24°, vânt slab, trei zile fără ploaie.
- În demo-ul nou se adaugă, cu sesiunea lui, câteva recoltări de azi, ca Recoltări să nu fie goală.

**Ce ascund, doar în script:** banda de demo, bannerul de notificări, banda actelor, „Îți place? Fă-ți contul tău” (nou în
Acasă de la promptul 50), mesajele scurte. „Primii pași” nu apare în demo. Scriptul își oprește și numărarea vizitelor.

**Cifre care ies nepotrivite dacă mut doar datele, și ce fac cu ele, tot în răspuns:**

| Ce | Problema | Rezolvarea |
|---|---|---|
| Recoltările demo | sunt pe 58 de zile, deci ar începe în mai | le strâng între 22 iunie și 13 iulie |
| Comenzile deschise | au livrarea cu 9–14 zile în urmă | le pun azi, mâine și poimâine |
| Stadiile | „După recoltare” la Delniwa Nord și Maravilla | „Recoltare” pe lăstarii de anul 2, „Înflorit” pe cei de anul 1 |
| Capcanele | „Verificare azi” împinge cifrele sub ecran | următoarea verificare trece pe mâine |
| Stocul și prețurile | cam 260 kg disponibile, 15–20 lei/kg | rămân cele calculate; le vezi în raport |

La pornire scriptul scrie ce simulează și se oprește dacă nu e într-un demo nou. Textul „Capturi din aplicație, dintr-o
fermă demo.” rămâne. Cele șase capturi intră în raport înainte de publicare.

**Riscuri:** o cifră calculată pe server poate să nu se lege cu una mutată; compar totalurile între ecrane.

---

## §2 Cronul metricilor

**Fișiere:** migrarea `supabase/migrations/20261231100000_metrici_garda_service_role.sql`, ruta cronului și testul ei,
`AnalyticsDashboard.tsx`, `CLAUDE.md`, proba `docs/redesign/metrici/proba-52-local.mjs`, un test unitar care compară corpul
cu producția.

### SQL-ul complet

```sql
-- Promptul 52, §2: cronul metricilor pică în fiecare noapte cu FORBIDDEN, fiindcă vine cu service role, fără utilizator.
-- NEAPLICATĂ la scriere. Se poate rula de mai multe ori. Nu atinge niciun rând.
-- Corpul e cel din producție (md5 al prosrc: 781c767f9c1a759770671a81378dc03e), nu cel din 20260402100000, care diferă.
-- Singura schimbare e garda, marcată cu `-- 52:`. Drepturile rămân doar pentru service_role.

begin;

do $garda$
declare
  v_md5 text;
begin
  select md5(replace(p.prosrc, chr(13), '')) into v_md5
  from pg_proc p
  where p.oid = to_regprocedure('public.refresh_tenant_metrics_daily(date)');

  -- A doua valoare: corpul de mai jos, deci o a doua rulare.
  if v_md5 is not null and v_md5 not in ('781c767f9c1a759770671a81378dc03e', '0be591a63414852b288c23ac19c74ac9', '667fec45e5fbbf612ea0f8ceafaeedec') then
    raise exception 'refresh_tenant_metrics_daily s-a schimbat între timp (md5 %). Nu s-a modificat nimic.', v_md5;
  end if;
end
$garda$;

create or replace function public.refresh_tenant_metrics_daily(p_date date default current_date)
returns public.tenant_metrics_daily
language plpgsql
security definer
set search_path = public
as $function$
declare
  target_date  date := coalesce(p_date, current_date);
  metrics_row  public.tenant_metrics_daily;
begin
  if auth.role() is distinct from 'service_role' -- 52: cronul vine cu service role, fără utilizator
     and (auth.uid() is null or not public.is_superadmin(auth.uid())) then -- 52: pentru restul, regula de până acum
    raise exception 'FORBIDDEN';
  end if;

  insert into public.tenant_metrics_daily (
    date, total_tenants, total_parcele, total_recoltari, total_vanzari,
    total_kg_cal1, total_kg_cal2, total_revenue_lei, updated_at
  )
  values (
    target_date,
    (select count(distinct x.tenant_id)::int from (
       select r.tenant_id from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.exclude_from_analytics = false where r.data = target_date
       union all
       select v.tenant_id from public.vanzari v inner join public.tenants te on te.id = v.tenant_id and te.exclude_from_analytics = false where v.data = target_date
       union all
       select a.tenant_id from public.activitati_agricole a inner join public.tenants te on te.id = a.tenant_id and te.exclude_from_analytics = false where a.data_aplicare = target_date
     ) x where x.tenant_id is not null),
    (select count(*)::int from public.parcele p inner join public.tenants te on te.id = p.tenant_id and te.exclude_from_analytics = false where p.tenant_id is not null),
    (select count(*)::int from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.exclude_from_analytics = false where r.data = target_date),
    (select count(*)::int from public.vanzari v inner join public.tenants te on te.id = v.tenant_id and te.exclude_from_analytics = false where v.data = target_date),
    (select coalesce(sum(coalesce(r.kg_cal1,0)),0) from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.exclude_from_analytics = false where r.data = target_date),
    (select coalesce(sum(coalesce(r.kg_cal2,0)),0) from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.exclude_from_analytics = false where r.data = target_date),
    (
      coalesce((select sum(coalesce(v.cantitate_kg,0)*coalesce(v.pret_lei_kg,0)) from public.vanzari v inner join public.tenants te on te.id = v.tenant_id and te.exclude_from_analytics = false where v.data = target_date), 0)
      +
      coalesce((select sum(coalesce(vb.cantitate_butasi,0)*coalesce(vb.pret_unitar_lei,0)) from public.vanzari_butasi vb inner join public.tenants te on te.id = vb.tenant_id and te.exclude_from_analytics = false where vb.data = target_date), 0)
    ),
    now()
  )
  on conflict (date) do update set
    total_tenants = excluded.total_tenants, total_parcele = excluded.total_parcele,
    total_recoltari = excluded.total_recoltari, total_vanzari = excluded.total_vanzari,
    total_kg_cal1 = excluded.total_kg_cal1, total_kg_cal2 = excluded.total_kg_cal2,
    total_revenue_lei = excluded.total_revenue_lei, updated_at = now()
  returning * into metrics_row;

  return metrics_row;
end;
$function$;

revoke execute on function public.refresh_tenant_metrics_daily(date) from public, anon, authenticated;
grant execute on function public.refresh_tenant_metrics_daily(date) to service_role;

commit;

notify pgrst, 'reload schema';
```

**Probat deja în PGlite:** migrarea trece de două ori; fără liniile `-- 52:`, corpul are exact md5-ul din producție.

| Cine | Rezultatul |
|---|---|
| `service_role` | trece |
| superadmin, garda singură | trece |
| cont obișnuit și fără sesiune, garda singură | `FORBIDDEN` |
| superadmin, cont obișnuit, `anon`, prin API | refuzați înainte de gardă (`42501`): `EXECUTE` are doar `service_role` |

Deci superadminul trece de gardă, dar nu poate chema funcția din browser, cum cere promptul („drepturile rămân”).

### Codul

- **Pașii cronului** devin trei funcții independente: măsurarea, metricile, conversațiile AI. Fiecare raportează eroarea cu
  numele pasului. Răspunsul e 500 dacă a picat vreunul. Fără migrarea din promptul 50, primul pas nu e o eroare, ca azi.
- **Ziua scrisă**: propun *ieri*, după ora României (întrebarea 1). Zilele din iunie până acum nu se completează.
- **Apelul din panou**: îl scot. Ajunge cronul, iar o pagină care doar se deschide n-ar trebui să scrie. Panoul va arăta
  ultima zi încheiată.
- **Conversațiile AI**: ștergerea rămâne oprită printr-o constantă, cu motivul lângă ea și un test că nu se șterge nimic.
  Am verificat: 159 în total, toate mai vechi de 90 de zile (21 martie – 2 aprilie 2026), 130 ale fermei Zmeurel.
- `CLAUDE.md`: ștergerea conversațiilor e oprită; metricile se scriu pentru ziua încheiată.

---

## §3 Verificările din GitHub

### `Check`

- `NODE_OPTIONS=--max-old-space-size=6144` la pasul de verificare, și la `AI Chat Gate` și la build-ul din checkout.
- Node 20 → **22** în toate cele patru fișiere: `package.json` cere `22.x`, iar Vercel ia versiunea de acolo.
- `actions/checkout` și `actions/setup-node` la v6, care rulează pe Node 24; dispare avertizarea despre Node 20.

### Migrările, pe o bază goală

**Corecturi de date ale fermei: 13 fișiere primesc aceeași gardă**, „dacă ferma lipsește, nu face nimic”. Numele, versiunea
și SQL-ul dinăuntru rămân.

- Pică azi (8): `20260622104101`, `20260624195129`, `20260624195237`, `20260624195349`, `20260624195452`,
  `20260711110000`, `20260711110001`, `20260711110002`.
- Nu pică, dar nu verifică ferma (5): `20260622103413`, `20260622103741`, `20260622103806`, `20260622161529`,
  `20260622173229`. Două dintre ele șterg după nume („Andrei Popa”, „PARCELA_REPORTS_SUITE”), la orice fermă.
- `20260624203143` și `20260625061010` sunt deja legate de fermă: neatinse.

**Restul opririlor nu sunt corecturi de date:**

| Migrarea | Cauza | Reparația |
|---|---|---|
| `20260625000001` | face a doua oară politicile din `20260624212141` | `drop policy if exists` înainte de fiecare |
| `20260712100000`, `20260712120000` | prețul zmeurei a fost pus de mână în producție; în repo e gol | fără preț: mesaj și ieșire, nu eroare |
| `20261212120000` | `update_updated_at_column()` există doar în producție | fișierul de aliniere |
| `20261213100000` și șase care depind de ea | 15 politici sunt altfel în producție decât în repo, iar una din stocare nu mai există acolo | fișierul de aliniere |
| `20261218110000` | șase indexuri există doar în producție | fișierul de aliniere |

**Fișierul de aliniere**, `20261212090000_aliniere_baza_goala.sql`, e nou și servește doar bazelor goale: funcția, cele 15
politici din fotografia `politici-productie.json`, politica din stocare și cele șase indexuri.
**Nu trebuie rulat în producție:** ar scrie politicile vechi peste cele de acum. De aceea prima linie îl oprește dacă
`update_updated_at_column()` există, iar în producție există (întrebarea 3).

### Rulările

- Supabase CLI fixat la o versiune, nu `latest`. Fără asta, testele ar pica în continuare din când în când.
- Docker nu e pornit local, iar comenzile `supabase` îmi sunt interzise aici. Probez întâi local, cu PGlite, apoi pe GitHub.
- Azi cele două workflow-uri pornesc doar pe `main` și la PR. Adaug `redesign/52` la `push` cât lucrez și îl scot la final;
  adaug și declanșatorul manual, care merge abia după ce ajunge pe `main`.
- **`E2E Checkout Tests`: recomand doar la cerere.** Probează magazinul asociației, care e oprit (întrebarea 4).
- Regula celor trei opriri o număr de la prima rulare pe GitHub, după reparațiile de mai sus.
- Dacă testele RLS pornesc și găsesc o problemă reală de izolare, trece înaintea restului: tabelul și rolul în raport, testul
  rămâne neslăbit.

**Riscuri:** PGlite nu are serviciile reale de conturi și stocare, deci pe GitHub pot apărea alte opriri. Testele RLS n-au
ajuns de mult să ruleze; nu știu ce vor arăta.

---

## §4 Testele

- **`operator-partial` 6.** Testul pune culesul „peste două zile”. Pe 30–31 decembrie ziua cade în anul următor, iar
  recoltarea „de acum un an” ajunge în anul curent. Aplicația o caută în anul trecut și n-o găsește. Repar testul: cel mult
  două zile, dar nu peste 31 decembrie (culesul „azi” declanșează și el avertizarea).
- **În aplicație există aceeași limită**, mică: în ultimele zile din decembrie, estimarea nu vede un cules din primele zile
  ale lui ianuarie. Contează cel mult la o seră cu recoltă de iarnă. Nu o schimb.
- **`parcele-44` „fără migrare”:** scot testul. Migrarea e aplicată, deci restul testelor rulează direct, fără
  `PARCELE_MIGRAT=1`. Rămâne simularea la cerere.

---

## §5 Nota despre Google în browserul din Facebook

**Fișiere:** `GoogleInAplicatie.tsx`, `LoginPageClient.tsx`, `StartPageClient.tsx`, `e2e/smoke/lansare-50.spec.ts`.

Nota devine text ajutător (13 px, culoare estompată), fără casetă și fără „sau” deasupra, imediat sub „Fă contul”. La fel
pe `/login` și pe `/start`, sub butonul cu email. Textul și condiția rămân. Testul cere în plus ca nota să fie sub buton.

---

## Verificări

- `check:critical`, `check:kit`, `build`, apoi `test:e2e:smoke` pe build-ul nou. Ce pică se rulează separat și se scrie.
- PGlite: garda (tabelul de mai sus) și reluarea tuturor migrărilor de la zero, păstrată ca script (durează câteva secunde).
- PGlite, cu ferma prezentă: cele opt corecturi care scriu rânduri dau același rezultat înainte și după gardă.
- GitHub: `Check`, RLS și checkout pe `redesign/52`.

**Ce nu pot proba:** cronul real în producție. Se vede în dimineața de după migrare: un rând nou în `tenant_metrics_daily`.
**Ordinea la publicare:** întâi migrarea, apoi aplicația; invers, cronul mai pică o noapte, ca acum.

---

## Întrebări

1. **Ce zi scrie cronul?** Recomand *ieri*, după ora României: ziua e încheiată și cifrele sunt întregi. Dacă rămâne „azi”,
   rândurile ies aproape goale.
2. **Ce fac cu cele 159 de conversații AI?** Recomand ștergerea după 90 de zile, dar numai după ce scrii „da, șterge-le”: nu
   se pot recupera, iar 130 sunt ale fermei tale. Le poți salva înainte. Până răspunzi, nu se șterge nimic.
3. **Repar și opririle care nu sunt corecturi de date**, cu fișierul de aliniere? Recomand da. Fără ele, testele RLS nu
   pornesc deloc, oricâte gărzi aș pune.
4. **`E2E Checkout Tests` doar la cerere?** Recomand da, până repornește asociația.
5. **Pot scrie câteva recoltări în demo-ul nou folosit la capturi?** Recomand da: altfel „Recoltări” de azi e goală. Se șterg
   odată cu demo-ul.
