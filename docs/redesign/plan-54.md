# Planul promptului 54 — ștergeri curate și ecrane mai rapide

Branch `redesign/54`, din `origin/main`. Până acum am scris doar acest plan. Din producție am făcut doar citiri, iar pentru
măsurători două demo-uri noi, din care am ieșit (le șterge curățarea de noapte). Nicio migrare aplicată.

**De hotărât înainte de orice** (§4): pagina publică `/magazin/<id fermă>` arată orice produs activ, fără să întrebe de acte.
Cu migrarea singură, produsele fără acte ar deveni vizibile și de comandat. Soluția e în §4 și la întrebarea 1.

## §1 Fișierele rămase după ștergere

**Cauza.** Curățarea demo-urilor șterge doar din `bonuri`. „Șterge contul” și „Golește ferma” nu șterg niciun fișier.

| Bucket | Forma drumului | Fișiere | Ale unor ferme șterse | La „Golește ferma” |
|---|---|---|---|---|
| `bonuri` | `<fermă>/<cheltuieli, investitii, magazie>/…` | 12 | 0 | se șterg, fără cele legate de rânduri rămase |
| `legal-docs` | `<fermă>/…` | 699 | **38** | rămân (actele rămân în bază) |
| `analize` | `<fermă>/…` | 0 | 0 | rămân (analizele rămân în bază) |
| `capcane` | `<fermă>/…` | 0 | 0 | se șterg |
| `produse-photos` | `<fermă>/<produs>/…` | 10 | 0 | rămân (produsele rămân) |
| `producer-logos` | `producers/<fermă>/…` | 1 | 0 | rămâne |
| `producer-photos` | `producers/<fermă>/…` | 3 | 0 | rămân |

La `producer-*` ferma e al doilea folder, iar fermele lor există: nu sunt fișiere rămase. `association-config` nu e pe fermă.

**Soluția.** Un singur ajutor, `src/lib/tenant/fisiere-ferma.ts`: lista bucketurilor cu forma drumului, listarea pe pagini,
ștergerea pe loturi și verificarea că n-a rămas nimic.

- **Drumul** se verifică de două ori, la listare și chiar înainte de ștergere: id de fermă valid (UUID întreg), prefixul exact
  cu `/` la capăt, fără segmente goale, `.` sau `..`. Un singur drum greșit oprește tot lotul.
- **Demo-uri**: întâi fișierele, apoi baza, ca azi. Dacă un fișier nu se șterge, ferma rămâne întreagă pentru noaptea următoare.
- **„Șterge contul”**: întâi verific că fișierele se pot lista (altfel mă opresc, cu nimic șters), apoi baza, apoi fișierele,
  apoi contul. Invers, o eroare în bază ar lăsa omul cu ferma fără poze. Un fișier neșters se mai încearcă o dată, apoi ajunge
  în Sentry (bucket, fermă, câte) și îl găsește scriptul de mai jos.
- **„Golește ferma”** (ambele rute): întâi baza, apoi doar fișierele la care nu mai trimite niciun rând. Bonurile din Magazie
  la produsele din catalogul comun rămân, fiindcă rămâne și mișcarea. Dacă nu pot citi ce a rămas în bază, nu șterg nimic.
- **Cele 38**: `scripts/fisiere-ramase.ts`, doar citire, le numără și le listează. Nu are opțiune de ștergere.
- **Confidențialitate**: „Pozele și actele se șterg odată cu contul; dacă vreunul nu se poate șterge atunci, îl ștergem noi.”

**Fișiere**: cel nou, scriptul, `demo-cleanup.ts`, `demo-cleanup-server.ts`, rutele `gdpr/account`, `gdpr/farm`, `farm/reset`,
cronul demo, `TextConfidentialitate.tsx`, `brand.ts` (`VERSIUNE_TERMENI`), `CLAUDE.md`. Fără SQL.

**Teste**: `..`, prefix parțial, id gol, `producers/` cu altă fermă; ordinea pașilor pe fiecare rută; eroare la listare și la
ștergere; la golire rămân fișierele legate de rânduri rămase.

## §2 Conversațiile AI vechi

`STERGE_CONVERSATIILE_AI` devine `true`, iar răspunsul spune câte a șters (`count: 'exact'`). Azi toate cele 144 au peste 90 de
zile (martie–aprilie 2026), deci **prima rulare după publicare le șterge pe toate**, inclusiv cele 130 ale Zmeurelului.
Testele: șterge doar din `ai_conversations`, doar cu `created_at` mai vechi de 90 de zile, iar o eroare aici nu oprește
ceilalți pași. Textul din Confidențialitate și testul lui, comentariul și `CLAUDE.md` se aduc la zi. Fără SQL.

## §3 Ecranele grele

**Măsurat** pe build local, un demo, o singură pagină, câte două rulări. Secunde până la ultima cerere de date, cu meteo inclus.
„După pauză” = nimic cerut timp de 45 de secunde.

| Ecran | Cereri (fără statistică) | Una după alta | După pauză | Serverul, după pauză |
|---|---|---|---|---|
| Magazia | 4 | 1,5 / 4,0 | 2,6 / 2,2 | 1,8 / 1,5 |
| Capcanele | 17 | 1,4 / 1,2 | 2,1 / 2,9 | 0,9 / 1,4 |
| Analizele | 11 | 1,1 / 1,3 | 3,3 / 3,9 | 2,0 / 1,5 |
| Tratamente, Aplicări | 23 | 1,2 / 1,2 | – | – |
| Acasă | 29 | 1,3 / 1,4 | – | – |
| Comenzi | 8 | 1,4 / 1,3 | – | – |
| Recoltări | 7 | 1,4 / 1,2 | – | – |

**Cauza nu e funcția.** `magazie_stoc()` durează 160 ms la primul apel pe o conexiune nouă și 2 ms la următoarele, fără nicio
citire de pe disc. Drepturile, planul, indexurile și triggerele nu contează. Toate interogările din producție arată la fel: minim
sub 2 ms, medie 50–300 ms. Când Magazia a ajuns la 4 secunde, toate cererile din acel moment, și cele banale, au stat circa 2.
Deci costă pornirea la rece și înghesuiala pe o bază mică. Nu schimb nicio funcție SQL aici.

Ce ține de cod:

1. **Serverul face 5 drumuri unul după altul** înainte să trimită pagina: sesiunea, operator?, ferma, fermă + acte, superadmin.
   Rămân 3: operator și fermă deodată, superadmin odată cu ferma. Hotărârea de acces rămâne aceeași.
2. **Toate cererile din Tratamente așteaptă `auth/v1/user`** (90–450 ms): `preferinte-client.ts` cheamă `getUser()`, care ține
   încuiată sesiunea. Trece pe sesiunea locală; RLS verifică oricum. Preferințele se cer doar când e nevoie de memento.
3. **Filele cer ce nu arată.** Capcanele și Analizele cer și lucrările, aplicările, catalogul, volumele și meteo. Le cer doar
   fila Aplicări și formularele, la deschidere. Estimat: Capcanele 17 → 10 cereri, Analizele 11 → 4.
4. **Așteptări fără rost**: grupurile, apoi verificările capcanelor; stadiile, apoi configurările (`useCapcane`, `usePlan`).
   Devin paralele.
5. **Clopoțelul cere de două ori** pe Acasă, Comenzi și Recoltări. Trece pe aceeași memorie ca restul, cu o singură cerere.
6. **Statistica scrie de două ori chiar la deschidere** și e cel mai mare consumator de timp al bazei (circa 58.000 de scrieri).
   Evenimentele pleacă grupat, la 2 secunde după ce ecranul s-a liniștit sau la ieșirea din pagină.
7. **`magazie_stoc()`** e chemată din Mai mult, Magazia, fișa produsului, Aplicări, Plan, fișa parcelei, formularul de tratament,
   factura din poză și export, cu aceeași cheie. În Aplicări se cere după listă. Memoria ține 5 minute în loc de 30 de secunde,
   fiindcă orice scriere din aplicație o reîncarcă oricum.

Acasă, Comenzi și Recoltări câștigă din 1, 2, 5 și 6, fără reparații separate.

**Ținta**: sub 2 secunde la toate trei. Când baza e caldă, cred că se atinge. După o pauză **nu pot promite**: dacă baza se
blochează toată, codul doar reduce cererile care așteaptă. În raport pun același tabel, înainte și după.

**Fișiere**: `proxy.ts`, `(dashboard)/layout.tsx`, `preferinte-client.ts`, `useMementoAnalize.ts`, `TratamentePageClient.tsx`,
`useCapcane.ts`, `usePlan.ts`, `queries/capcane.ts`, `NotificationBell.tsx`, `NotificariPageClient.tsx`, `lib/analytics/*`,
apelurile lui `magazie_stoc`. **Teste**: proxy pentru proprietar, operator, operator oprit și cont fără fermă; ce cere fiecare
filă; o singură cerere la clopoțel; evenimentele nu se pierd la ieșire. Scriptul de măsurat intră în `docs/redesign/viteza/`.

## §4 Produsul și Actele fermei

**Ce se bazează pe „activ înseamnă acte complete”:**

| Loc | Ce cere azi | După migrare |
|---|---|---|
| `/magazin/<id fermă>` (public) | doar `activ` | **ar arăta produse fără acte** |
| `/api/shop/order`, magazinul fermei | doar `activ` | **le-ar și vinde** |
| catalogul și profilul din asociație, comenzile ei | `activ` și listat | neschimbat (listarea cere actele) |
| politicile RLS, rapoartele, comenzile fermei | nu se bazează pe acte | neschimbat |

**Soluția.** Cele două locuri publice cer singure `is_legal_docs_complete`: fără acte, magazinul fermei e gol și comanda e
refuzată, ca azi. Dacă verificarea pică, nu se arată nimic. **Ordinea e obligatorie: întâi aplicația publicată, apoi migrarea.**

Produsul culturii și cel scris de om încearcă deja întâi „activ” și cad pe „inactiv” când baza refuză, deci merg și fără
migrare, și cu ea. Se schimbă textele care spun că activarea cere actele. Un produs listat la asociație cere actele și la
reactivare. Produse inactive la ferme ne-demo: **4**, toate la 2 conturi `@example.test`; la fermele reale, **0**.

**Fișiere**: `load-public-shop.ts`, `api/shop/order/route.ts`, `queries/produse.ts`, `ProdusePageClient.tsx`, `ProdusForm.tsx`,
migrarea. **Teste**: magazinul și comanda fără acte, cu acte și la eroare; proba PGlite; restul corpului comparat cu producția.

```sql
-- 20270101100000_produs_activ_fara_acte.sql (promptul 54, §4). NEAPLICATĂ la scriere.
-- Ordinea: întâi aplicația publicată (magazinul public cere singur actele), apoi migrarea.
begin;

create or replace function public.enforce_produse_requires_legal_docs()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    (tg_op = 'INSERT' and coalesce(new.association_listed, false) = true) -- 54: produsul activ nu mai cere actele
    or
    (tg_op = 'UPDATE' and (
      (coalesce(new.association_listed, false) = true and coalesce(new.status, 'inactiv') = 'activ' and coalesce(old.status, 'inactiv') is distinct from coalesce(new.status, 'inactiv')) -- 54: reactivarea cere actele doar la un produs listat
      or
      (coalesce(new.association_listed, false) = true and coalesce(old.association_listed, false) is distinct from coalesce(new.association_listed, false))
      or
      (old.tenant_id is distinct from new.tenant_id and coalesce(new.association_listed, false) = true) -- 54: la fel la mutarea pe altă fermă
    ))
  ) then
    if not public.is_legal_docs_complete(new.tenant_id) then
      raise exception 'Completează documentele legale înainte de publicarea produselor.';
    end if;
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_produse_requires_legal_docs() from public, anon, authenticated;
grant execute on function public.enforce_produse_requires_legal_docs() to service_role;

commit;
```

## §5 Cifrele fără demo-uri

**Cauza.** `exclude_from_analytics` e pus doar la 23 de ferme, iar `is_demo` e fals la toate. Se numără 661 de demo-uri și 11
ferme de test: azi ar ieși 4.001 de parcele, după regulă **21**, la 18 ferme. Una dintre cele 18 aparține unui cont de operator.

**Soluția.** O singură listă de ferme și conturi numărate, calculată la citire, pentru funcția zilnică și pentru panou. În
`/admin/analytics`, evenimentele se cer doar pentru fermele numărate și pe pagini (azi se cer toate într-o singură cerere, iar
demo-urile au 57.000 din 58.000). Fără migrare, panoul merge ca azi și spune asta. Zilele deja scrise rămân, deci graficul va
avea o cădere în ziua aplicării.

**Fișiere**: `analytics-dashboard-data.ts`, `analytics-url.ts`, `AdminAnalyticsDashboardView.tsx`, tipurile, migrarea.
**Teste**: domeniile din SQL sunt exact `DOMENII_DEMO` plus `example.test`; proba PGlite; restul corpului comparat cu producția.

```sql
-- 20270101110000_cifre_fara_demo.sql (promptul 54, §5). NEAPLICATĂ la scriere.
-- Fără scrieri în `tenants`; zilele deja scrise în `tenant_metrics_daily` rămân.
begin;

-- Aceeași regulă ca `esteEmailDemo` (src/lib/auth/domenii-ascunse.ts), plus conturile de test. Un test compară domeniile.
create or replace function public.email_de_proba(p_email text)
returns boolean
language sql immutable set search_path = ''
as $f$
  select lower(btrim(coalesce(p_email, ''), E' \t\r\n')) ~ '@(demo\.caietulfermei\.local|demo\.zmeurel\.local|example\.test)$';
$f$;

-- Fermele și conturile care se numără: sursa unică pentru funcția de mai jos și pentru /admin/analytics.
create or replace function public.statistica_numarate()
returns table (fel text, id uuid)
language sql stable security definer set search_path = ''
as $f$
  select 'ferma', t.id
  from public.tenants t left join auth.users u on u.id = t.owner_user_id
  where t.exclude_from_analytics = false and not public.email_de_proba(u.email)
  union all
  select 'cont', p.id
  from public.profiles p left join auth.users u on u.id = p.id
  where p.exclude_from_analytics = false and not public.email_de_proba(u.email);
$f$;

-- Corpul din producție (md5 0be591a63414852b288c23ac19c74ac9), cu liniile schimbate marcate.
create or replace function public.refresh_tenant_metrics_daily(p_date date default current_date)
returns public.tenant_metrics_daily
language plpgsql
security definer
set search_path = public
as $function$
declare
  target_date  date := coalesce(p_date, current_date);
  metrics_row  public.tenant_metrics_daily;
  v_ferme      uuid[]; -- 54: fermele care se numără
begin
  if auth.role() is distinct from 'service_role' -- 52: cronul vine cu service role, fără utilizator
     and (auth.uid() is null or not public.is_superadmin(auth.uid())) then -- 52: pentru restul, regula de până acum
    raise exception 'FORBIDDEN';
  end if;

  select coalesce(array_agg(s.id), '{}') into v_ferme from public.statistica_numarate() s where s.fel = 'ferma'; -- 54

  insert into public.tenant_metrics_daily (
    date, total_tenants, total_parcele, total_recoltari, total_vanzari,
    total_kg_cal1, total_kg_cal2, total_revenue_lei, updated_at
  )
  values (
    target_date,
    (select count(distinct x.tenant_id)::int from (
       select r.tenant_id from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.id = any (v_ferme) where r.data = target_date -- 54: fără demo-uri și @example.test
       union all
       select v.tenant_id from public.vanzari v inner join public.tenants te on te.id = v.tenant_id and te.id = any (v_ferme) where v.data = target_date -- 54: fără demo-uri și @example.test
       union all
       select a.tenant_id from public.activitati_agricole a inner join public.tenants te on te.id = a.tenant_id and te.id = any (v_ferme) where a.data_aplicare = target_date -- 54: fără demo-uri și @example.test
     ) x where x.tenant_id is not null),
    (select count(*)::int from public.parcele p inner join public.tenants te on te.id = p.tenant_id and te.id = any (v_ferme) where p.tenant_id is not null), -- 54: fără demo-uri și @example.test
    (select count(*)::int from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.id = any (v_ferme) where r.data = target_date), -- 54: fără demo-uri și @example.test
    (select count(*)::int from public.vanzari v inner join public.tenants te on te.id = v.tenant_id and te.id = any (v_ferme) where v.data = target_date), -- 54: fără demo-uri și @example.test
    (select coalesce(sum(coalesce(r.kg_cal1,0)),0) from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.id = any (v_ferme) where r.data = target_date), -- 54: fără demo-uri și @example.test
    (select coalesce(sum(coalesce(r.kg_cal2,0)),0) from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.id = any (v_ferme) where r.data = target_date), -- 54: fără demo-uri și @example.test
    (
      coalesce((select sum(coalesce(v.cantitate_kg,0)*coalesce(v.pret_lei_kg,0)) from public.vanzari v inner join public.tenants te on te.id = v.tenant_id and te.id = any (v_ferme) where v.data = target_date), 0) -- 54: fără demo-uri și @example.test
      +
      coalesce((select sum(coalesce(vb.cantitate_butasi,0)*coalesce(vb.pret_unitar_lei,0)) from public.vanzari_butasi vb inner join public.tenants te on te.id = vb.tenant_id and te.id = any (v_ferme) where vb.data = target_date), 0) -- 54: fără demo-uri și @example.test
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

revoke execute on function public.email_de_proba(text) from public, anon, authenticated;
revoke execute on function public.statistica_numarate() from public, anon, authenticated;
revoke execute on function public.refresh_tenant_metrics_daily(date) from public, anon, authenticated;
grant execute on function public.email_de_proba(text) to service_role;
grant execute on function public.statistica_numarate() to service_role;
grant execute on function public.refresh_tenant_metrics_daily(date) to service_role;

commit;

notify pgrst, 'reload schema';
```

## §6 Mărunțișuri

- **Testul instabil**: „abc” poate apărea într-un UUID. Valoarea devine `PROBA-clic`, cu litere care nu există într-un UUID.
  Am căutat același tipar în `src`, `e2e` și `scripts`: nu mai e altul (`abc123` din `redaction.test.ts` nu stă lângă un UUID).
- **Cultura solarului la operator**: stă în tabelul `culturi`, pe care îl citește doar cine are Parcele, deci nu se poate fără
  migrare. Adaug o funcție mică, cu aceleași drepturi ca `parcele_pentru_module()`, care rămâne neatinsă. Operatorul cu doar
  Comenzi primește cultura, nu și numărul de plante. Fără migrare rămâne ca azi. Fișiere: `queries/parcele.ts`,
  `queries/comenzi.ts`, `drum-minim.ts`, tipurile, `simulare-operator.ts` și testele lor.

```sql
-- 20270101120000_culturi_solar_pentru_module.sql (promptul 54, §6). NEAPLICATĂ la scriere.
-- Aceleași drepturi ca `parcele_pentru_module()`, care rămâne neschimbată.
begin;

create or replace function public.culturi_solar_pentru_module()
returns table (id uuid, solar_id uuid, tip_planta text, soi text, nr_plante integer, activa boolean, created_at timestamptz)
language sql stable security definer set search_path = ''
as $f$
  select c.id, c.solar_id, c.tip_planta, c.soi, case when d.da then c.nr_plante end, c.activa, c.created_at
  from public.culturi c
  cross join (
    select public.operator_can_read('parcele') or public.operator_can_read('recoltari')
        or public.operator_can_read('tratamente') or public.operator_can_read('activitati') as da
  ) d
  where c.tenant_id = (select public.current_tenant_id())
    and (
      d.da
      or (select public.operator_can_read('culegatori'))
      or (select public.operator_can_read('comenzi')) or (select public.operator_can_write('comenzi'))
      or (select public.operator_can_read('livrari')) or (select public.operator_can_write('livrari'))
    )
  order by c.created_at, c.id;
$f$;

revoke execute on function public.culturi_solar_pentru_module() from public, anon;
grant execute on function public.culturi_solar_pentru_module() to authenticated, service_role;

commit;

notify pgrst, 'reload schema';
```

Am probat deja cele trei migrări pe o bază goală în memorie, cu tabele reduse: numărarea, regula actelor, drepturile. La
implementare fac probele complete și `reluare-migrari.mjs`.

## Ordinea și verificările

§1, §2, §4, §5, §6, apoi §3, cu câte un commit pe secțiune. La final `check:critical`, `check:kit`, `build`, smoke întreg,
reluarea migrărilor, probele PGlite, măsurătoarea „după” și raportul. Migrările le aplici tu, după publicare, în ordinea lor.

## Riscuri

- **Ștergerea fișierelor nu se poate da înapoi.** De aceea drumul se verifică de două ori, iar la îndoială nu se șterge nimic.
- **`proxy.ts` hotărăște accesul.** Schimb doar ordinea citirilor, cu teste pe fiecare fel de cont.
- **Migrarea din §4 aplicată înaintea aplicației** ar face publice produse fără acte.
- **Statistica amânată** poate pierde un eveniment dacă telefonul închide aplicația brusc.

## Întrebări

1. Magazinul public și comanda lui cer singure actele, iar migrarea din §4 o aplici doar după publicare. E bine?
   **Recomand: da.**
2. La „Șterge contul”, dacă un fișier nu se poate șterge, contul se șterge totuși, iar fișierul se raportează?
   **Recomand: da**; altfel omul rămâne blocat în cont din cauza unei poze.
3. La „Golește ferma” rămân actele, analizele, pozele produselor și ale fermei, fiindcă rămân și în bază?
   **Recomand: da.** Dacă vrei să plece și ele, e altă schimbare.
4. Scot din `/admin/analytics` butoanele „Toate / Fără demo / Doar demo”? Azi nu filtrează nimic.
   **Recomand: da**; demo-urile se văd în `/admin/lansare`.
5. Statistica pleacă grupat, la 2 secunde după deschiderea ecranului? **Recomand: da.**
6. Mărim baza Supabase acum? **Recomand: nu încă.** Hotărâm după măsurătoarea „după”; dacă ecranele trec tot de 2 secunde
   după o pauză, mărirea e pasul care rămâne.
