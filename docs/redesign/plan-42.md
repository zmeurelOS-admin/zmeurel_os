# Planul promptului 42 — RLS mai rapid, funcțiile magazinului închise, `check:server-supabase-boundaries` verde

Branch `redesign/42`, din `origin/main` (`ba3a141`). Acest commit conține **doar planul**. După aprobare implementez pe
același branch, commit + push pe secțiuni, **fără merge în `main`**, apoi raportul `docs/redesign/raport-42.md`.
Migrările le scriu, nu le aplic.

Ce am citit: promptul, `CLAUDE.md`, `raport-39.md` §3, `raport-41.md`, migrarea din 39, scriptul de verificare și, din
**producție, doar citire** (12.12.2026): `pg_policies`, `pg_proc`, `pg_index`, plus `EXPLAIN ANALYZE` în tranzacții
`read only`, cu identitatea unui proprietar demo. Nimic scris în bază, ferma `99485d6b-…` neatinsă.

## Pe scurt

| Secțiunea | Ce iese | Migrare |
|---|---|---|
| §1 RLS | 247 de politici din `public` + 23 din `storage`, doar învelite în `(select …)` | două fișiere, generate |
| §1 indexuri | nu lipsește niciun index pe `tenant_id` | niciuna |
| §2 magazin | `revoke` de la `authenticated` pe cele două funcții; nu le cheamă nimic | un fișier scurt |
| §3 verificarea | 9 abateri, 4 cauze, toate reparate în cod, fără excepții | — |

**Unde se simte câștigul** (diferă de ce presupune promptul). Pe listele fermei, `tenant_id = current_tenant_id()` e
deja condiția indexului și rulează o dată pe interogare, nu pe rând. Costul pe rând vine de la celelalte funcții:

| Funcția | Un apel | Unde rulează azi pe fiecare rând | După |
|---|---|---|---|
| `operator_can_read('tratamente')` | ~0,30 ms | citirea celor 13 tabele de Tratamente (aplicări, planuri, capcane, analize, magazie) | o dată |
| `is_superadmin()` | ~0,13 ms | fiecare fermă din `tenants`, plus `profiles`, `analytics_events`, catalogul de culturi | o dată |
| `operator_can_write(…)` | nemăsurat separat, aceeași formă ca `operator_can_read` | scrierile și citirea cheltuielilor (doar la operator) | o dată |
| `current_tenant_id()` | ~0,03 ms | doar când baza nu folosește indexul sau în subinterogări | o dată |
| `is_tenant_owner(tenant_id)` | ~0,014 ms | 141 de politici; primește coloana rândului | **rămâne pe rând** |

Măsurat pe ferme demo mici:

| Interogarea | Azi | Forma învelită, simulată |
|---|---|---|
| Verificările capcanelor, 40 de rânduri | 22,7 ms | 3,2 ms |
| Cheltuielile, 44 de rânduri | 14,4 ms | 17,5 ms la prima rulare, fără câștig vizibil |
| `tenants`, numărate cu sesiunea unui proprietar | 58,6 ms, câte un apel pentru fiecare dintre cele 439 de ferme | nesimulat |
| Recoltările, 16 rânduri | 7,6 ms | nesimulat; nu mă aștept la diferență |

Sunt rulări unice, cu zgomot de câteva milisecunde. Concluzia sigură: **Tratamentele și citirea fermelor se simt;
Recoltările, Vânzările și Cheltuielile aproape deloc** la mărimile de azi. Migrarea merită și pentru creștere, fiindcă
citirea din `tenants` se scumpește cu fiecare fermă nouă.

---

## §1 RLS: funcțiile o dată pe interogare

### 1.1 Inventarul

| | `public` | `storage.objects` |
|---|---|---|
| Politici | 301, pe 83 de tabele | 23 |
| De învelit | **247**, pe 70 de tabele | **23** |
| Neatinse (nu cheamă funcții sau sunt deja învelite) | 54 | 0 |

Cele 247 includ cele 197 cu `current_tenant_id()`; restul de 50 cheamă doar `is_superadmin()` sau `auth.uid()`.
În `storage` intră toate bucket-urile cu politici: `bonuri`, `analize`, `capcane`, `legal-docs`, `producer-logos`,
`producer-photos`, `produse-photos`.

### 1.2 Ce se învelește și ce nu

| Funcția | Volatilitate | `SECURITY DEFINER` / `search_path` | Se învelește? |
|---|---|---|---|
| `current_tenant_id()` | stable | da / `public` | **Da**: depinde doar de sesiune |
| `auth.uid()` | stable | nu / — | **Da**; 60 de politici o au deja învelită |
| `operator_can_read('…')`, `operator_can_write('…')` | stable | da / `public` | **Da**: argument constant peste tot |
| `is_superadmin()`, `is_superadmin((select auth.uid()))` | **volatile** | da / `public` | **Da**: rezultatul depinde doar de sesiune și de `profiles`; nicio comandă protejată de ea nu schimbă propriul `is_superadmin` |
| `is_tenant_owner(tenant_id)` | stable | da / `public` | **Nu**: primește coloana rândului (întrebarea 1) |
| `profil_campuri_protejate_neschimbate(id, …)` | stable | da / `public` | **Nu**: compară valorile rândului nou |
| `storage.foldername(name)` | immutable | nu / — | **Nu**: citește calea fișierului |
| `length`, `jsonb_typeof`, `jsonb_array_length` (magazinul public) | immutable | — | **Nu**: coloane ale rândului |

Apelurile din interiorul unui `EXISTS (…)` se învelesc la fel: nici acolo nu depind de rând.

### 1.3 Migrările

| Fișier | Conține |
|---|---|
| `20261213100000_rls_inveleste_public.sql` | 247 × `alter policy` |
| `20261213110000_rls_inveleste_storage.sql` | 23 × `alter policy` pe `storage.objects` |

`storage` stă separat fiindcă tabelul e al lui `supabase_storage_admin`. Rolul `postgres` are drept pe politicile lui
(`supautils.policy_grants` îl cuprinde), dar dacă editorul refuză, prima migrare rămâne bună.

**Cum se generează.** Nu avem conexiune directă la Postgres din scripturi, iar prin API nu se citește `pg_policies`.
De aceea:

1. Salvez o fotografie a politicilor din producție, `docs/redesign/rls/politici-productie.json`, citită cu
   `search_path` gol: toate numele ies complete (`public.current_tenant_id()`), deci migrarea nu depinde de setările
   editorului.
2. `scripts/rls-inveleste.mjs` citește doar fotografia și scrie SQL-ul. Aceeași fotografie dă mereu același fișier.
3. Citesc fișierul rezultat înainte de commit. O funcție necunoscută în politici oprește scriptul.

**Extras:**

```sql
begin;
set local lock_timeout = '3s';
set local search_path = '';

-- 1) Politicile din bază sunt cele din fotografie? (blocul do, mai jos)

alter policy capcane_verificari_select on public.capcane_verificari
  using (((tenant_id = (select public.current_tenant_id())) AND (select public.operator_can_read('tratamente'::text))));

alter policy cheltuieli_diverse_select on public.cheltuieli_diverse
  using (((tenant_id = (select public.current_tenant_id())) AND (public.is_tenant_owner(tenant_id) OR ((select public.operator_can_write('recoltari'::text)) AND ((categorie)::text = 'Manoperă cules'::text) AND (descriere ~~ '[AUTO_MANOPERA]%'::text)))));

alter policy tenants_owner_or_superadmin_select on public.tenants
  using (((owner_user_id = ( SELECT auth.uid() AS uid)) OR (select public.is_superadmin())));

-- 2) Aceeași verificare, după: expresiile dezvelite sunt identice și niciun apel nu a rămas neînvelit.
commit;
```

**Garda din migrare.** Un bloc `do` ține amprenta (md5) fiecărei politici din fotografie, calculată pe expresia
„dezvelită”, adică fără `(select …)` în jurul celor cinci funcții. Îl rulează de două ori:

- **înainte:** dacă o politică lipsește sau s-a schimbat între timp, migrarea se oprește și nu face nimic;
- **după:** dacă vreo expresie diferă altfel decât prin învelire, sau a rămas un apel neînvelit, totul se anulează.

Amprenta e aceeași înainte și după, deci fișierul se poate rula de două ori fără efect. `alter policy` nu atinge numele,
comanda (`select` / `insert` …) sau rolurile politicii.

**Blocări.** Fiecare `alter policy` cere o blocare exclusivă scurtă pe tabelul lui, ținută până la `commit`. Cu
`lock_timeout` de 3 s, dacă o altă cerere ține un tabel, migrarea se anulează singură și o rulezi din nou. Recomand
seara, cu aplicația liniștită.

**Anulare:** scriptul scrie și `docs/redesign/rls/anulare-public.sql` și `anulare-storage.sql`, cu expresiile de azi.

### 1.4 Dovada că drepturile nu se schimbă

Trei verificări independente:

1. **Garda din migrare**, în aceeași tranzacție (mai sus).
2. **Testul unitar** `src/lib/security/__tests__/migrari-rls.test.ts`: pe fișierele de migrare, fiecare expresie
   nouă fără `(select …)` e text identic cu cea din fotografie; nicio politică nu lipsește, nu e în plus și nu e de două
   ori; fișierul conține doar `alter policy`, setările și garda.
3. **Proba pe sesiuni reale**, `scripts/rls-proba.ts`.

**Proba.** Creează două ferme demo din `/start` și un operator invitat din link în prima, cu drepturi parțiale („Scrie”
pe Comenzi și Tratamente, „Citește” pe Recoltări, „Nu” la rest). Rulează ca: proprietarul A, operatorul A, proprietarul
B și un vizitator fără cont. Folosește cheia publică, fără service role.

| Ce verifică, pe fiecare tabel cu RLS | Cum |
|---|---|
| Citirea | câte rânduri vede în total și câte din ferma A |
| Inserarea | trimite `id: null` în ferma A |
| Modificarea | pune `id = null` pe un singur rând din ferma A |
| Ștergerea | doar pe rânduri create de probă, pe patru tabele, câte unul pentru fiecare fel de regulă |

Inserarea și modificarea **nu pot salva nimic**: Postgres verifică întâi RLS (refuz = `42501`) și abia apoi coloana
obligatorie (`23502` = RLS a lăsat să treacă). Unde tabelul n-are `id`, folosesc o altă coloană din cheia primară.
Scriptul refuză orice fermă care nu e demo creată de el și, explicit, `99485d6b-…`.

- Înainte: îl rulez eu → `docs/redesign/rls-proba-inainte.json` (fără emailuri sau tokenuri).
- După: îl rulezi tu. Scrie `rls-proba-dupa.json` și arată diferențele; trebuie să fie zero. Refolosește aceleași ferme
  demo cât timp sesiunea lor, ținută local și ignorată de git, e valabilă; altfel face altele noi și compară dreptul
  (tot / nimic / parțial), nu numărul.

**Ce nu acoperă proba:** sesiunea de superadmin și rolurile din Asociație (nu am conturi) și modificarea în tabelele
goale din demo. Acolo rămân primele două verificări.

### 1.5 Măsurătoarea

**Nu există o fermă demo mare**: cea mai plină are 16 recoltări, 18 vânzări și 44 de cheltuieli. Propun să umplu o fermă
demo nouă, a mea, cu aproximativ 600 de rânduri din fiecare și 600 de verificări de capcane (întrebarea 2).

Patru interogări, fiecare rulată de cinci ori, cu mediana: recoltările pe sezon, vânzările cu clientul, cheltuielile,
datele Raportului anual. Adaug verificările capcanelor și citirea din `tenants`, unde aștept diferența. Le pun în
`docs/redesign/rls/explain-42.sql`, în tranzacții `read only`, ca să le repeți după aplicare.

### 1.6 Indexuri

- **Nu lipsește niciunul.** Toate tabelele cu `tenant_id` din `public` au cel puțin un index complet care începe cu el.
  Cel mai mare tabel e `analytics_events` (38.239 de rânduri, 7,4 MB), apoi `miscari_stoc` (11.443, 2,5 MB).
- Două politici caută după `campaign_id` în tabele fără index pe el: `shop_campaign_adjustments` (practic gol) și
  `shop_orders` (62 de rânduri). Nu propun nimic, indexul nu ar fi folosit.
- **Există însă 26 de perechi de indexuri identice** (3,9 MB), de exemplu `idx_recoltari_tenant` și
  `idx_recoltari_tenant_id`. Încetinesc puțin scrierile. Promptul nu permite `drop index`, deci le listez în raport
  (întrebarea 3).

### 1.7 Regula pentru 43–45

- `CLAUDE.md`, „Database Migrations”: în politici, funcțiile care nu depind de rând se scriu `(select f())`, cu un
  exemplu bun și lista celor care rămân neînvelite.
- `src/lib/security/__tests__/politici-noi.test.ts`: citește toate migrările cu versiunea ≥ `20261213100000` și pică la
  un `create policy` / `alter policy` cu una dintre cele cinci funcții neînvelită. Are și exemple greșite scrise în
  test, ca să se vadă că le prinde.

---

## §2 Funcțiile magazinului, închise pentru operator

### Ce am găsit

| Funcția (producție) | Cine trece azi | Plata |
|---|---|---|
| `deliver_shop_order_atomic(uuid, text)` | proprietar sau operator cu „Scrie” pe Livrări | o alege cine cheamă, **implicit „platit”** |
| `deliver_shop_order_atomic_partial(uuid, numeric, text, date)` | la fel | la fel |

**Cine le cheamă: nimeni.** În `src/` apar doar în tipurile generate. Am căutat în aplicația fermierului, magazin
(`src/app/comanda`, `src/app/api/shop`), livrator, cronuri, `supabase/functions`, `scripts/` și `e2e/`; în bază nu le
cheamă nicio funcție sau vedere. Livrarea din magazin merge prin `set_shop_order_delivered`, iar documentația spune deja
că cele două sunt păstrate doar pentru revenire.

### Migrarea `20261213120000_livrare_magazin_fara_authenticated.sql`

```sql
begin;
revoke execute on function public.deliver_shop_order_atomic(uuid, text) from public, anon, authenticated;
revoke execute on function public.deliver_shop_order_atomic_partial(uuid, numeric, text, date) from public, anon, authenticated;
commit;
```

`service_role` își păstrează dreptul, dar corpurile cer un utilizator conectat (`auth.uid()`), deci practic ies din
folosință. Corpurile nu se schimbă. Anulare: `grant execute … to authenticated`.

### Testele

- Unitar (`src/lib/security/__tests__/functii-magazin.test.ts`): nicio migrare de la a mea încolo nu redă `EXECUTE` la
  `authenticated`, `anon` sau `public` pe cele două și pe `deliver_order_atomic`, nici printr-un `grant` pe toate
  funcțiile, nici ștergând și recreând funcția.
- `incasare-server.spec.ts`, scenariul 10: operatorul cheamă ambele funcții cu un id inexistent și primește
  `permission denied`. Pornește doar cu `MAGAZIN_INCHIS=1`, după migrare. Restul scenariilor rulează și acum.

---

## §3 `check:server-supabase-boundaries`

Cele 9 lanțuri au 4 cauze: cod de server ia o funcție mică și pură dintr-un fișier care importă și clientul de browser.
Clientul nu se creează niciodată pe server și service role nu e folosit greșit, deci nu e o scurgere de date. Repar
mutând partea pură:

| Ce se mută | De unde | Unde | Lanțuri |
|---|---|---|---|
| `isMissingColumnError` | `src/lib/schema-features.ts` | `src/lib/supabase/erori-schema.ts` | raportul public, ruta raportului, cronul de dimineață, `memento-cron`, `raport-server` (5) |
| `normalizeClientTip`, `ClientTip` | `src/lib/supabase/queries/clienti.ts` | `src/lib/clienti/tip.ts` | pagina Clienți (2) |
| `SURSE_COMANDA_BUTASI`, `isSursaComandaButasi` și tipul | `src/lib/supabase/queries/vanzari-butasi.ts` | `src/lib/vanzari-butasi/sursa.ts` | pagina Material săditor (1) |
| `BONURI_BUCKET` | `src/lib/bonuri/index.ts` | `src/lib/bonuri/bucket.ts` | curățarea demo-urilor (1) |

Fișierele vechi le reexportă, deci restul aplicației nu se schimbă. Scriptul rămâne neatins, fără excepții. De aici
pică și workflow-ul „Check” la fiecare push pe `main`.

---

## Ordinea și verificările

1. §3 (independentă, face `check:critical` verde).
2. §2 (migrarea + testele).
3. §1: fotografia, generatorul, migrările, testele unitare, regula din `CLAUDE.md`.
4. §1: proba „înainte” și măsurătoarea „înainte”.
5. Verificările finale și raportul.

Rulez: `lint`, `typecheck`, `test:critical:unit`, `check:kit`, `check:brand`, `check:critical`, `build`,
`test:e2e:smoke` complet și `incasare-server` cu `INCASARE_SERVER=1`. Pachete noi: niciunul; scriptul de probă folosește
Playwright și `supabase-js`, deja instalate.

**De făcut de tine, după verificare:** aplici `…100000`, `…110000`, `…120000` (nu depind de versiunea aplicației și pot
fi rulate oricând față de publicare), rulezi proba „după”, `explain-42.sql` și `incasare-server` cu `MAGAZIN_INCHIS=1`.
Comenzile exacte vor fi în raport.

## Riscuri

| Riscul | Ce îl ține în frâu |
|---|---|
| O politică schimbată între fotografie și aplicare | garda oprește migrarea înainte de orice modificare |
| O expresie greșit transformată | garda de după (anulează tot) + testul unitar |
| Aplicația așteaptă după blocări | `lock_timeout` 3 s, rulare seara; tranzacția durează puțin |
| Baza alege alt plan de execuție, fiindcă nu mai știe ferma dinainte | la ~440 de ferme indexul pe `tenant_id` rămâne cel mai ieftin; se vede în măsurătoare |
| `storage` refuză modificarea | e în fișierul ei, separat |
| 43–45 scriu politici în forma veche | testul din 1.7 pică |

## Observații, în afara promptului

- **393 din cele 439 de ferme sunt demo**, cea mai veche din 20 martie 2026. Curățarea zilnică pare să fie încă pe
  probă. Fiecare citire din `tenants` trece prin ele; după §1 contează mai puțin.
- Workflow-ul „RLS Tenant Isolation Tests” pică pe `main` din alt motiv: o migrare veche scrie date direct în ferma ta,
  care nu există într-o bază goală. Nu îl ating aici. De aceea nu mă pot baza pe el ca dovadă.

## Întrebări

1. **`is_tenant_owner(tenant_id)` rămâne pe rând?** Lângă `tenant_id = current_tenant_id()` ar putea fi scrisă
   `(select is_tenant_owner((select current_tenant_id())))`, cu același rezultat. Câștigul e de ~4 ms la 300 de vânzări,
   iar expresia n-ar mai fi identică text cu cea din producție. **Recomand: o las cum e**, cum cere și promptul.
2. **Pe ce măsor?** A) o fermă demo nouă, umplută de mine cu ~600 de rânduri pe tabel; B) ferma ta, doar `EXPLAIN` pe
   citiri. **Recomand A.**
3. **Cele 26 de indexuri duble:** A) doar lista în raport; B) și o migrare separată cu `drop index`, pe care o aplici
   când vrei. **Recomand A acum**, B după 45.
4. **Cele două funcții din magazin:** A) `revoke`, rămân în bază; B) le ștergem. **Recomand A**: promptul nu permite
   `drop`, iar ele sunt păstrate pentru revenire.
5. **O singură tranzacție pentru toate cele 247 de politici?** Totul sau nimic, cu blocări scurte pe 70 de tabele.
   Varianta cealaltă e câte o tranzacție pe tabel: blocări mai mici, dar se poate opri la jumătate. **Recomand una
   singură**, seara.
