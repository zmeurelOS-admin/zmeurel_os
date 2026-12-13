# Planul 44: Producția estimată pe parcelă și profitul pe parcelă, pe ani

## Context

Azi „Profit pe parcelă (estimat)” arată o singură perioadă, cu aproape toate cheltuielile la „Comune”. Producție
estimată nu există. Vrem: cât estimează omul pe parcelă, cât s-a cules din estimare, și rezultatul parcelei pe ani.

Branch: `redesign/44`, din `origin/main` (`69d45cf`, după 47). Nimic nou pentru Asociație. Fără pachete noi.

## Ce am găsit în cod și în bază

1. **Migrările până la 43 și 46 sunt aplicate în producție**, inclusiv drepturile pe module: `configurari_parcela_sezon`
   se citește cu „Parcele” sau „Tratamente” și se scrie cu „Scrie” pe Parcele. Exact drepturile cerute; nu e nevoie de
   politici noi.
2. **Recoltarea nu știe de pe ce lăstar e.** `recoltari` n-are coloană pentru lăstar. „Anul trecut, aceeași recoltă”
   are nevoie de o zi care desparte recolta de vară de cea de toamnă (§1.3, întrebarea 3).
3. **Parcela ține doar numărul de plante de azi.** Cu el, „kg pe plantă anul trecut × plantele de acum” dă mereu kg de
   anul trecut. Ca formula să însemne ceva după completări sau scoateri, țin minte plantele sezonului (§1.2).
4. **În toate fermele există recoltări doar din 2026.** Tabelul pe mai mulți ani îl pot proba doar cu date de test și
   într-un demo, nu pe ferma ta.
5. **Unele citiri se opresc la 1.000 de rânduri** (recoltările, pagina Rapoarte, profitul). Azi nu taie nimic: cea mai
   mare fermă are 615 recoltări pe an. Pe mai mulți ani ar pierde rânduri fără să spună, deci tot ce e pe ani citește cu
   `toateRandurile`, ca Raportul anual.
6. O cheltuială făcută din Magazie („Am cumpărat” cu „Trece și la cheltuieli”) ajunge pe parcelă prin tratament. Dacă ar
   primi și parcelă, s-ar număra de două ori (§2.2).

## §1 Producția estimată

### 1.1 Ce scrie omul

Pe fișa parcelei, „Cât estimezi anul acesta?” deschide o foaie cu două câmpuri legate, **goale**:

- **kg pe plantă** și **total kg**. Ce scrii într-unul îl calculează pe celălalt: 2,5 kg × 500 de plante = 1.250 kg.
  Se salvează kg; kg pe plantă se calculează la afișare.
- Parcela fără plante: doar total kg, cu „Pune numărul de plante ca să vezi și kg pe plantă”.
- Parcela cu „An 1 + an 2”: „Toată parcela” sau „Pe lăstari” (an 2 · vara, an 1 · toamna). Poți completa doar unul;
  totalul parcelei apare când le ai pe amândouă.
- „Șterge estimarea” o golește.

Parcelele personale nu au estimare. Solarul are una pe parcelă, nu pe cultură.

### 1.2 Propunerea

`kg de anul trecut ÷ plantele de anul trecut × plantele de acum`, pe aceeași parcelă și aceeași recoltă.

- Plantele de anul trecut = cele ținute minte în sezonul acela, altfel cele de azi (scrie „socotit cu plantele de azi”,
  cu „Schimbă”: numărul pus de tine se ține minte pe anul trecut, fără să atingă parcela).
- Apare ca text, cu butonul „Folosește 1.800 kg”, care doar completează câmpul. Se salvează numai cu „Salvează”.
- Fără recoltări anul trecut: nicio propunere.

Ce ar propune în 2027, din datele tale: Maravilla 1 **1.799,98 kg** (3,60 kg pe plantă), Delniwa **368,65** (0,74),
Maravilla 2 **304,80** (0,76), Maravilla 3 nimic. Dacă Maravilla 2 ar ajunge la 450 de plante: 304,8 ÷ 400 × 450 = 342,9.
La Delniwa, din care ai desființat o parte, cifra depinde de câte plante au rămas (întrebarea 5).

### 1.3 Cele două recolte

O zi pe parcelă și an: **„Recolta de toamnă a început pe …”**. Ce s-a cules înainte e de pe lăstarii de an 2, din ziua
aceea încolo de pe cei de an 1. Ordinea surselor:

1. ziua pusă de om în foaia estimării (pentru anul acesta și pentru anul trecut);
2. prima zi cu „Primele fructe colorate” sau „Recoltare pe primocane” notată pe lăstarul de an 1, în anul acela;
3. altfel, recolta **nu se desparte**: se vede doar totalul.

Pentru anul trecut, foaia sugerează ziua de după cea mai lungă pauză de cules, de cel puțin 7 zile, dintre 1 iulie și
30 septembrie. E o întrebare cu „Da” și „Altă zi”, niciodată aplicată singură. Pe datele tale din 2026:

| Parcela | Pauza | Recolta de toamnă | An 2 | An 1 |
|---|---|---|---|---|
| Maravilla 1 | 11 zile | 11 august | 722,09 kg | 1.077,89 kg |
| Maravilla 2 | 42 de zile | 4 septembrie | 237,12 kg | 67,68 kg |

### 1.4 Progresul

- **Recoltat X din ~Y kg (Z %)**: X = cal. I + cal. II de la 1 ianuarie până azi.
- **Ritmul** = kg din ultimele 7 zile, cu azi, împărțit la 7.
- **„Încă ~N kg”**: N = estimarea − recoltatul; zile = N ÷ ritm. Textul: „În ultimele 7 zile: 21 kg pe zi. La ritmul
  ăsta, încă ~754 kg ar ține cam 36 de zile.” Formula stă sub text, mic (întrebarea 2).
- Nimic cules în ultimele 7 zile: fără ritm. Peste estimare: „Ai trecut de estimare cu 50 kg”. Sezon încheiat: doar
  „Recoltat X din ~Y kg”.

Exemplu pe 10 septembrie 2026, dacă estimai 1.800 la Maravilla 1: 1.045,56 din ~1.800 kg (58 %); 147,7 kg în 7 zile =
21,1 pe zi; rămân 754,44 kg, cam 36 de zile. În realitate culesul a mai ținut 46 de zile și a dat tot 754,42 kg.

**Pe mai multe parcele** (Acasă, Recoltări, Rapoarte) se adună doar parcelele care au estimare, și kg, și estimarea:
„pe 3 din 4 parcele”. Altfel procentul ar ieși umflat.

### 1.5 Unde apare

| Locul | Ce |
|---|---|
| Fișa parcelei | rândul estimării, cu „Schimbă”; pe lăstari, câte un progres |
| Acasă | un singur rând, pe toată ferma, doar în sezon și doar cu estimare; duce la Parcele |
| Recoltări | un rând cu bară pe fiecare cultură, sub totalul zilei; pe desktop, deasupra listei zilelor |
| Rapoarte | pe telefon, la fila „Parcele”; pe desktop, în tabelul „Pe parcele” |

Cine n-are nici „Parcele”, nici „Tratamente” nu vede estimarea. Aplicația hotărăște după drepturi, nu după „lista a
venit goală” (regula din 46).

## §2 Profitul pe parcelă, pe ani

### 2.1 Formulele

Se extinde `profitPeParcele` (`profit-parcela.ts`); peste el, `profitPeAni`, care îl cheamă pe fiecare an cu date
(recoltări, vânzări încasate sau cheltuieli). Anul curent merge până azi.

| Coloana | Regula |
|---|---|
| kg, kg/plantă | recoltat în an; ÷ plantele sezonului, altfel cele de azi |
| Venit estimat | kg × prețul mediu încasat în anul acela (ca azi) |
| Cules | `valoare_munca_lei` din recoltările parcelei |
| Tratamente | ieșirile din Magazie × prețul mediu al produsului |
| **Alte directe** (nou) | cheltuielile cu parcela pusă |
| Rezultat | venit − cules − tratamente − alte directe (− partea din comune, doar cu comutatorul pornit) |
| **Investiții** (nou) | investițiile cu parcela pusă, informativ (întrebarea 1) |
| Comune | cheltuielile anului − toate directele, cel puțin 0 |

Trei precizări:

- Vânzările la 0 lei nu mai intră în prețul mediu (azi l-ar scădea). La tine nu schimbă nimic: n-ai niciuna.
- Un an fără vânzări încasate are „—” la venit și rezultat. Un an fără recoltări apare cu cheltuielile lui.
- Materialul săditor rămâne neinclus, ca în Raportul anual.

### 2.2 Cheltuiala pe parcelă

- În formular, butonul mic „Pe parcelă (opțional)”, lângă „Furnizor / ce ai cumpărat”. Lista are parcelele de vânzare și
  „Toată ferma”. La investiții există deja; primește același nume. Parcela se vede și în fișa cheltuielii.
- **Manopera culesului** nu primește parcelă: vine din recoltări, pe parcela lor.
- **Cheltuiala venită din Magazie** nu primește parcelă. Formularul spune „Intră pe parcelă la tratament, din Magazie”,
  iar calculul o ține la comune și dacă are una.
- **Recurentele**: regula n-are parcelă. O poți pune pe câte o lună, iar schimbarea regulii nu o șterge.
- Parcela ștearsă: cheltuiala rămâne și trece la comune.

### 2.3 Împărțirea comunelor

Comutatorul „Împarte comunele după: Nu / Suprafață / Plante”, pornit mereu pe **Nu** și neținut minte între deschideri.
Pornit, apare coloana „Comune împărțite (după plante)”, cu regula sub tabel.

- Intră parcelele de vânzare plantate până în anul acela și active azi, plus cele inactive care au kg sau cheltuieli în
  an (parcela desființată în an).
- Parcela fără suprafață sau fără plante nu primește nimic, iar sub tabel scrie care. Dacă niciuna nu are, comunele
  rămân neîmpărțite.
- Se lucrează în bani întregi; diferența de rotunjire merge la resturile cele mai mari, ca suma să iasă exact.

### 2.4 Exemplu: ferma ta, 2026

Preț mediu încasat 74.252,50 ÷ 2.390,25 = **31,06 lei/kg**. Cheltuieli 43.811,28. Comune 43.811,28 − 12.367,15 (cules) =
**31.444,13**. Nu ai mișcări în Magazie și nicio cheltuială cu parcelă.

| Parcela | kg | kg/plantă | Venit estimat | Cules | Rezultat | după suprafață | după plante |
|---|---|---|---|---|---|---|---|
| Maravilla 1 | 1.799,98 | 3,60 | 55.907,38 | 8.999,90 | 46.907,48 | 38.474,19 | 38.632,71 |
| Delniwa | 368,65 | 0,74 | 11.450,27 | 1.843,25 | 9.607,02 | 1.776,10 | 1.332,25 |
| Maravilla 2 | 304,80 | 0,76 | 9.467,09 | 1.524,00 | 7.943,09 | 1.196,46 | 1.323,27 |
| Maravilla 3 | 0 | 0 | 0 | 0 | 0 | −8.433,29 | −8.274,77 |
| Comune | | | | | −31.444,13 | împărțite | împărțite |
| **Total** | 2.473,43 | | 76.824,74 | 12.367,15 | **33.013,46** | 33.013,46 | 33.013,46 |

**Totalul nu e profitul tău din Bani** (30.441,22 lei). Ai cules cu 83,18 kg mai mult decât ai vândut, iar estimarea le
socotește la prețul mediu: 2.572,24 lei în plus. Diferența va fi scrisă sub tabel.

Ce se schimbă cu o parcelă pusă pe cheltuială: ai trei rânduri „desființare parte Delniwa” (250 + 200 + 200 = 650 lei).
Puse pe Delniwa, rezultatul ei scade la 8.957,02, comunele la 30.794,13, iar totalul rămâne același. Nu le pun eu: le
alegi tu, din fișa fiecărei cheltuieli.

Cheltuielile includ și cele 17 rânduri ale tale care încep cu „estimare” (3.150 lei), exact ca în Bani. Doar Registrul
le lasă afară.

### 2.5 Textul regulii

> Estimat: venitul = kg recoltate pe parcelă × prețul mediu încasat pe kg în perioadă, același pentru toate culturile.
> Directe = plata culesului + tratamentele din Magazie + cheltuielile cu parcela pusă. Restul cheltuielilor stă pe rândul
> „Comune, neîmpărțite pe parcele”. Vânzările nu au parcelă în caiet, de aceea cifrele sunt aproximative. Investițiile și
> materialul săditor nu intră în rezultat.

Cu comutatorul pornit, propoziția despre „Comune” spune după ce s-au împărțit.

## §3 Migrarea `20261215100000_estimare_si_cheltuieli_pe_parcela.sql`

Doar coloane noi, opționale. Nu atinge niciun rând, nicio funcție și nicio politică. **Nu o aplic eu.**

Pun estimarea pe `configurari_parcela_sezon`: are deja un rând pe parcelă și an, drepturile potrivite și același fel de
salvare ca data culesului. Un tabel nou ar repeta totul.

```sql
-- Promptul 44: producția estimată pe parcelă și sezon; parcela (opțională) pe cheltuieli.
-- NEAPLICATĂ la scriere. O aplică Andrei, în editorul SQL Supabase.
--
-- Doar coloane noi, fără valori: niciun rând existent nu se schimbă. Politicile rămân cele din 20261213210000 și
-- 20261213100000: estimarea o scrie proprietarul și operatorul cu „Scrie” pe Parcele, cheltuiala doar proprietarul.
--
-- Anulare (pierde estimările și parcelele puse pe cheltuieli):
--   alter table public.cheltuieli_diverse drop column if exists parcela_id;
--   alter table public.configurari_parcela_sezon
--     drop column if exists estimare_kg, drop column if exists estimare_kg_an2, drop column if exists estimare_kg_an1,
--     drop column if exists nr_plante_sezon, drop column if exists data_recolta_an1;

begin;

alter table public.configurari_parcela_sezon
  add column if not exists estimare_kg numeric(10,2) null,
  add column if not exists estimare_kg_an2 numeric(10,2) null,
  add column if not exists estimare_kg_an1 numeric(10,2) null,
  add column if not exists nr_plante_sezon integer null,
  add column if not exists data_recolta_an1 date null;

alter table public.configurari_parcela_sezon
  drop constraint if exists configurari_parcela_sezon_estimare_valida;
alter table public.configurari_parcela_sezon
  add constraint configurari_parcela_sezon_estimare_valida check (
    (estimare_kg is null or estimare_kg > 0)
    and (estimare_kg_an2 is null or estimare_kg_an2 > 0)
    and (estimare_kg_an1 is null or estimare_kg_an1 > 0)
    and (nr_plante_sezon is null or nr_plante_sezon > 0)
    -- Ori pe toată parcela, ori pe lăstari: totalul pe lăstari se adună la citire.
    and (estimare_kg is null or (estimare_kg_an2 is null and estimare_kg_an1 is null))
    and (data_recolta_an1 is null or extract(year from data_recolta_an1) = an)
  );

comment on column public.configurari_parcela_sezon.estimare_kg is
  'Producția estimată pe toată parcela în sezonul `an`, în kg, scrisă de om. Null = fără estimare sau estimată pe lăstari.';
comment on column public.configurari_parcela_sezon.estimare_kg_an2 is
  'Estimarea de pe lăstarii de an 2 (recolta de vară), în kg.';
comment on column public.configurari_parcela_sezon.estimare_kg_an1 is
  'Estimarea de pe lăstarii de an 1 (recolta de toamnă), în kg.';
comment on column public.configurari_parcela_sezon.nr_plante_sezon is
  'Câte plante avea parcela în sezonul `an` (ținut minte la estimare sau scris de om), pentru kg pe plantă.';
comment on column public.configurari_parcela_sezon.data_recolta_an1 is
  'Ziua din care recoltările parcelei sunt de pe lăstarii de an 1. Null = din stadiile notate, altfel nedespărțit.';

alter table public.cheltuieli_diverse
  add column if not exists parcela_id uuid null references public.parcele(id) on delete set null;

create index if not exists cheltuieli_diverse_parcela_idx
  on public.cheltuieli_diverse (parcela_id) where parcela_id is not null;

comment on column public.cheltuieli_diverse.parcela_id is
  'Parcela pe care s-a cheltuit (opțional). Null = toată ferma, rândul „Comune” din profitul pe parcele.';

notify pgrst, 'reload schema';

commit;
```

**Fără migrare:** două grupuri noi în `schema-features`, `estimareParcela` și `cheltuieliParcela`. Estimarea, progresul
și „Pe parcelă” lipsesc de pe ecrane. Tabelul pe ani și împărțirea comunelor merg oricum, cu „Alte directe” 0.

## §4 Ecranele

### Telefon (360)

- **Fișa parcelei**, sub rândul culesului:

```text
┌──────────────────────────────────────┐
│ ⚖  Recoltat 1.046 din ~1.800 kg      │
│    ███████████░░░░░░░░  58 %         │
│    21 kg pe zi în ultimele 7 zile    │
│                             Schimbă  │
└──────────────────────────────────────┘
```

  Fără estimare: „Cât estimezi anul acesta?”, cu „Anul trecut: 1.800 kg” dedesubt. Foaia e un `BottomSheet`, cu câmpuri
  `BigInput` și „Salvează” de 56 px.
- **Caseta „Anii”**, în fila „Sezon”: câte un rând pe an, cu kg, kg pe plantă, tendința față de anul dinainte (↑ 12 %) și
  rezultatul estimat. Atingerea deschide calculul anului. Operatorul vede doar kg și kg pe plantă.
- **Rapoarte**: rândul nou „Profit pe parcele, pe ani”, lângă „Raport anual” și „Registrul”.

### Pagina nouă `/rapoarte/parcele` (doar proprietarul)

Zece coloane nu încap în jumătatea de ecran din Bani. Fac o pagină, ca Registrul și Raportul anual.

- **Desktop:** un tabel pe toată lățimea, grupat pe ani (cel mai nou sus), cu totalul și rândul „Comune” la fiecare an;
  comutatorul de împărțire e în antet, regula sub tabel. Caseta din Bani rămâne, primește „Alte directe” și „Pe ani”.
- **Telefon:** anul în pastile, comutatorul, apoi câte un rând pe parcelă, cu rezultatul și kg; atingerea deschide
  calculul complet într-o foaie.

### Desktop (1440 × 900)

- **Fișa parcelei:** celula „Estimat” în grilă, cu „Schimbă”, și caseta „Anii” (`TabelMic`, ultimii 3 ani, apoi „Toți
  anii”) sub Jurnal. Fișa trebuie să încapă fără derulare (`fise-39`): dacă nu încape, Jurnalul scurt trece de la 6 la 4
  rânduri.
- **Acasă:** rândul din „De făcut azi”, același ca pe telefon.

### Raportul anual

Secțiunea „Pe parcele”, pe perioada aleasă, cu același comutator. PDF-ul primește pagina 5, cu tabelul, regula și
împărțirea aleasă pe ecran. Cifrele sunt aceleași ca în `/rapoarte/parcele`: prețul e cel **încasat**, deci poate diferi
de „Preț mediu” din raport, care numără și vânzările neîncasate. Scriu asta sub tabel.

## §5 Fișierele

| Fișier | Ce |
|---|---|
| `src/lib/parcele/estimare.ts` (nou) | propunerea, despărțirea recoltelor, progresul, ritmul, textele; pur |
| `src/lib/rapoarte/profit-parcela.ts` | alte directe, investiții, `imparteComune`, `profitPeAni`, regula |
| `src/lib/rapoarte/date-profit.ts` | citirea tuturor anilor, cu `toateRandurile` |
| `src/lib/supabase/queries/estimari.ts` (nou) | citirea și salvarea estimării; scrie doar coloanele ei |
| `src/lib/supabase/queries/cheltuieli.ts` | `parcela_id`, trimis doar când coloana există |
| `src/components/parcele/` | `EstimareParcela`, `AniiParcelei`; fișele de telefon și desktop |
| `src/components/rapoarte/parcele/`, `src/app/(dashboard)/rapoarte/parcele/` (noi) | pagina pe ani |
| `src/lib/rapoarte/anual/`, `src/components/rapoarte/anual/` | secțiunea „Pe parcele” și PDF-ul |
| `CheltuialaStepForm`, `Acasa`, `RecoltariPageClient`, `RapoartePageClient`, `BaniDesktop` | câte un punct de legătură |
| `schema-features.ts`, `query-keys.ts`, `src/types/supabase.ts`, `CLAUDE.md` | completări |

Cheia estimărilor stă sub `['parcele', …]`, cea a kg pe ani sub `['recoltari', …]`: invalidările existente le reîncarcă.

## §6 Teste

**Unitare**
- Estimarea: kg ↔ kg pe plantă; fără plante; fără istoric; plante schimbate; cele două recolte, cu și fără zi; ritm 0;
  peste estimare; câteva parcele fără estimare.
- Profitul: ani fără recoltări; an fără vânzări; parcelă desființată în an; cheltuială cu parcelă; manoperă și cheltuială
  din Magazie cu parcelă (fără dublare); vânzare la 0 lei; împărțirea după suprafață și plante, cu suma exactă la ban;
  parcelă fără plante; parcelă plantată mai târziu; tabelul din §2.4, la ban.
- PDF-ul: secțiunea, regula și împărțirea aleasă. Drepturile: operatorul nu primește niciun leu.

**Smoke nou, `parcele-44.spec.ts`**, pe un demo nou, la 360 și 1440 × 900
- Fără migrare: estimarea și „Pe parcelă” lipsesc; tabelul pe ani merge, cu o recoltare din 2025 adăugată din aplicație;
  comutatorul pornește pe „Nu”, iar totalul nu se schimbă când împart.
- Cu `PARCELE_SIMULAT=1`: estimarea pusă, progresul pe fișă, în Acasă și în Recoltări, cu răspunsuri simulate doar în
  browserul testului, ca la 40.
- Cu `PARCELE_MIGRAT=1`, după ce aplici migrarea: același drum, scris cu adevărat în demo.

**La final:** `test:critical:unit`, `lint`, `typecheck`, `check:kit`, `check:brand`, `check:critical`, `build` și
`test:e2e:smoke` complet, cu ruta și stările noi în densitate și în `text-in-chenar`. Verific cifrele fermei tale cu
SELECT și le pun în raport.

## §7 Riscuri

| Riscul | Ce fac |
|---|---|
| Rezultatul estimat e citit ca profit real | „estimat” în titlu, regula sub tabel, diferența față de încasat scrisă |
| La ferma cu mai multe culturi, un singur preț mediu avantajează cultura ieftină | scris în regulă; prețul pe cultură ar fi un prompt separat |
| Ziua dintre recolte e aproximativă când se culeg amândouă deodată | o pune omul și o poate schimba; fără ea nu despart nimic |
| Plantele din 2026 nu sunt ținute minte | kg pe plantă pe 2026 folosește plantele de azi, cu notă; numărul se poate corecta pe an |
| Ritmul din vârful sezonului dă prea puține zile | textul spune din ce e făcut |
| Două salvări pe același rând (data culesului, estimarea) | fiecare scrie doar coloanele ei |
| Fișa de desktop nu mai încape | `fise-39` măsoară; jurnalul scurt se micșorează |

## §8 Ordinea commiturilor

1. Migrarea, tipurile, `schema-features`.
2. Logica pură și testele ei (estimarea, profitul pe ani).
3. Estimarea pe fișa parcelei, în Acasă și în Recoltări.
4. Parcela pe cheltuieli.
5. `/rapoarte/parcele`, „Anii” pe fișă, Bani.
6. Raportul anual și PDF-ul.
7. Smoke-ul, densitatea, `CLAUDE.md`, `raport-44.md` cu capturi.

---

## Întrebări

**1. Investiția cu parcelă scade din rezultatul parcelei?** Promptul spune că intră la directele ei. În restul aplicației
însă, investițiile stau separat și nu scad din profit, iar un spalier pus într-un an ar arunca parcela pe minus, deși ține
zece.
*Recomand: coloană separată, „Investiții”*, care nu scade din Rezultat. Tu ai 3.091,70 lei investiții, niciuna cu parcelă.

**2. Cum citim „la ritmul ăsta, încă ~N kg”?**
- *Recomand: N = cât a rămas până la estimarea ta, cu zilele la ritmul ultimelor 7 zile.* Nu promite kg pe care nu
  le-ai estimat tu.
- Alternativa: ritm × zilele până la ultima recoltare de anul trecut. La Maravilla 1, în vârful din 12 iulie, ar fi zis
  886 kg rămase de pe lăstarii de an 2. Au fost 244.

**3. Despărțim cele două recolte după o zi pusă de tine?** Alternativa e să alegi lăstarul la fiecare recoltare: exact,
dar încă o întrebare în fiecare seară, la fiecare culegător.
*Recomand: ziua*, cu sugestia din pauza de cules.

**4. Parcela plantată anul acesta primește și ea din comune?** Maravilla 3 n-are nicio recoltă în 2026, dar a folosit apă,
motorină și muncă.
*Recomand: da*, când pornești tu comutatorul. Iese pe minus (−8.274,77 lei după plante), ceea ce e adevărat pentru un an
de plantare. Dacă nu, partea ei s-ar muta pe celelalte trei.

**5. Cele 500 de plante și 650 m² de la Delniwa sunt dinainte sau de după desființare?** Culesul din 2026 s-a făcut pe
parcela întreagă.
*Recomand:* dacă sunt cele dinainte, treci pe parcelă numărul rămas abia după ce aplici migrarea, iar 500 îl pui pe 2026.
Cu 300 de plante rămase, de exemplu, propunerea pe 2027 ar fi 368,65 ÷ 500 × 300 = 221,19 kg, nu 368,65.
