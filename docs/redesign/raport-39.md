# Raportul promptului 39 — fișele pe forma tabelară, carcasa compactă, „Încasează” doar la proprietar și pe server

Branch `redesign/39` (din `origin/main` `38f3c52`), planul în `plan-39.md`, aprobat cu răspunsurile lui Andrei
(1 A · 2 da · 3 da · 4 da · 5 32 px · 6 da · 7 fără cont · 8 da · 9 da · 10 da). Fără merge în `main`.

> Raport în lucru: secțiunile se completează pe măsură ce se încheie; „Starea” de jos spune ce e gata și ce rămâne.

## Starea

| Secțiunea | Starea |
|---|---|
| §3 încasarea (migrarea + aplicația) | gata (migrarea scrisă, **neaplicată**) |
| §2 carcasa + densitatea extinsă | urmează |
| §1 fișele (aplicare, capcane, magazie, analiză, parcelă) | urmează |
| §4 Admin / Asociație | fără cont de superadmin: rămâne verificarea din 38 (decizia 7) |
| Capturile și rulările de la final | urmează |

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
