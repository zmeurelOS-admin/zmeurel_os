# Raport 44: producția estimată și profitul pe parcelă, pe ani

Branch `redesign/44`, din `origin/main`. Fără merge în `main`. **Migrarea nu e aplicată.** În baza de date s-a scris doar în
demo-urile noi create de testele smoke; la ferma `99485d6b…` doar `SELECT`. Planul: [plan-44.md](plan-44.md).

## Ce s-a făcut

| § din plan §8 | Commit | Ce |
|---|---|---|
| plan | `6c06a96` | planul, cu cele 5 întrebări |
| 1 | `5e512ca` | migrarea `20261215100000` (neaplicată), tipurile, `schema-features` (`estimareParcela`, `cheltuieliParcela`) |
| 2 | `a79c3bc` | logica pură: estimarea (`src/lib/parcele/estimare.ts`) și profitul pe ani (`profit-parcela.ts`), cu testele |
| 3 | `4cb9f88` | estimarea pe fișa parcelei (telefon și desktop), în Acasă și în Recoltări |
| 4 | `e24bfdb` | parcela, opțional, pe cheltuieli; mesajul pentru `PARCELA_ALTA_FERMA` |
| 5 | `f4fa3dc` | `/rapoarte/parcele`, „Anii” pe fișă, caseta din Bani |
| 6 | `e5c57b5` | „Pe parcele” în raportul anual și pagina a 5-a din PDF |
| 7 | `8510edd` și următorul | smoke, densitate, `CLAUDE.md`, raportul; reparațiile găsite de teste |

Cele 4 răspunsuri sunt în cod cum le-ai aprobat: investițiile au coloana lor și nu scad din Rezultat; „încă ~N kg” =
estimarea − recoltatul, cu zilele la ritmul pe 7 zile; recoltele se despart după ziua pusă de om, iar pauza de cules e
doar o întrebare; parcela plantată în an primește din comune când comutatorul e pornit.

Cele două corecturi:

1. Triggerul `verifica_parcela_cheltuiala` (`before insert or update of parcela_id`) refuză parcela altei ferme cu
   `PARCELA_ALTA_FERMA`. Funcția are `search_path = ''` și **nu** e `SECURITY DEFINER`. Numele lui vine alfabetic după
   `set_tenant_id_before_insert_cheltuieli`, deci `tenant_id` e deja pus. Testele: `migrare-estimare.test.ts` și
   mesajul din formular în `parcela-pe-cheltuiala.test.tsx`.
2. Fișierul migrării scrie „NEAPLICATĂ la scriere”. O aplici tu (Claude), prin MCP, după raport.

## Migrarea, înainte de aplicare

Verificat cu `SELECT` în producție (13.12.2026): `20261215100000` nu e în lista migrărilor, coloanele noi nu există,
triggerul nu există. Politicile rămân cele de acum:

- `configurari_parcela_sezon`: citește cine are „Parcele” sau „Tratamente”, scrie proprietarul și operatorul cu „Scrie”
  pe Parcele.
- `cheltuieli_diverse`: proprietarul; operatorul cu „Scrie” pe Recoltări doar rândurile automate de manoperă, care nu
  primesc parcelă.

După aplicare: `PARCELE_MIGRAT=1 npx playwright test -c playwright.smoke.config.ts parcele-44` (scrie doar în demo). **Nu
s-a rulat.** Triggerul nu a fost probat pe bază; e acoperit doar de testul pe textul migrării.

## Verificările din §6

| Verificare | Rezultat |
|---|---|
| `test:critical:unit` | **2049 / 2049** (263 de fișiere) |
| `lint` | 0 erori, 4 avertismente în fișiere pe care nu le-am atins |
| `typecheck` | trece |
| `check:kit` | 473 de fișiere, fără abateri |
| `check:brand` | trece |
| `check:critical` | trece |
| `build` | trece |
| `test:e2e:smoke` complet | **106 trecute, 1 picat, 33 sărite** (1 oră) |

**Cel picat** era `financiar-38`: cerea un PDF de 4 pagini, iar acum are 5 („Pe parcele”). Am schimbat testul și am făcut
„Descarcă PDF” să aștepte încărcarea parcelelor. După reparații am rulat din nou doar testele atinse, nu tot setul:
`financiar-38` cu `parcele-44` simulat (7 trecute, 1 sărit), `parcele-44` cu `fise-39` fără simulare (10 / 2),
`densitate-desktop` cu `text-in-chenar` (5 / 0). Toate trec.

Ultima reparație („pe plantă” cu două zecimale) a venit după: am rulat testele unitare ale parcelelor (100 / 100),
`typecheck`, `check:kit`, `build`, apoi `parcele-44` în ambele variante și `fise-39` (6 / 1 și 10 / 2).

Cele sărite cer un comutator de mediu (capturi, probe RLS, pași care cer migrări anume). La `parcele-44`, fiecare variantă
sare pașii celeilalte.

### Ce acoperă testele unitare

- Estimarea: kg ↔ kg pe plantă, fără plante, fără istoric, plante schimbate, recoltele cu și fără zi, ritm 0, peste
  estimare, parcele fără estimare.
- Profitul: an fără recoltări, an fără vânzări, parcelă desființată, cheltuială cu parcelă, manoperă și cheltuială din
  Magazie fără dublare, vânzare la 0 lei, împărțirea la ban, parcelă fără plante sau plantată mai târziu, tabelul din
  plan §2.4 la ban.
- PDF: pagina 5, rândul comunelor, coloana „Comune împărțite (după …)”, regula.
- Migrarea (triggerul, fără `SECURITY DEFINER`) și mesajul din formular.

Drepturile operatorului („kg și estimarea, nu lei”) sunt în cod: pagina pe ani, rezultatul din „Anii” și profitul din
fișă apar doar la proprietar, iar RLS nu-i dă operatorului cheltuielile. **Nu am un smoke cu un operator pentru
ecranele noi.**

### Ce acoperă `parcele-44.spec.ts`

- Fără migrare: estimarea și „Pe parcelă” lipsesc; tabelul pe ani merge cu o recoltare de anul trecut notată din
  aplicație; comutatorul pornește pe „Nu”, iar totalul nu se schimbă la „Suprafață” și „Plante”.
- Cu `PARCELE_SIMULAT=1`: estimarea pusă, progresul pe fișă, în Recoltări și în Rapoarte, cheltuiala pe parcelă.
  Simularea stă în browserul testului, deci **citirile de pe server nu o văd**: în Bani, cheltuiala simulată rămâne la
  comune.
- Acasă: rândul estimării din „De făcut azi” (demo-ul e încă în sezon). Într-un demo în extrasezon testul îl sare și
  scrie asta în jurnal.

## Cifrele fermei tale, 2026 (până pe 13.12, doar `SELECT`)

120 de cheltuieli, 43.811,28 lei, din care 17 rânduri „estimare” (3.150 lei). Încasat 74.252,50 lei pentru 2.390,25 kg,
deci **31,06 lei/kg**. Nicio mișcare în Magazie. Investiții fără parcelă: 3.091,70 lei.

Am dat agregatele citite funcției din cod (`profitPeParcele` și `cuComuneImpartite`); ies cifrele din plan, la ban:

| Parcela | kg | Plante | Venit estimat | Cules | Rezultat | După suprafață | După plante |
|---|---|---|---|---|---|---|---|
| Maravilla 1 | 1.799,98 | 500 | 55.907,38 | 8.999,90 | 46.907,48 | 38.474,19 | 38.632,71 |
| Delniwa | 368,65 | 500 | 11.450,27 | 1.843,25 | 9.607,02 | 1.776,10 | 1.332,25 |
| Maravilla 2 | 304,80 | 400 | 9.467,09 | 1.524,00 | 7.943,09 | 1.196,46 | 1.323,27 |
| Maravilla 3 | 0 | 500 | 0 | 0 | 0 | −8.433,29 | −8.274,77 |
| Comune | | | | | −31.444,13 | împărțite | împărțite |
| **Total** | 2.473,43 | | 76.824,74 | 12.367,15 | **33.013,46** | 33.013,46 | 33.013,46 |

Profitul din Bani e 30.441,22 lei (74.252,50 − 43.811,28). Diferența de 2.572,24 lei vine din cele 83,18 kg culese și
neîncasate, și e scrisă sub tabel.

**Cele două recolte.** La Maravilla 1 și 2 nu e notată nicio coacere pe lăstarii de an 1 în 2026, deci pentru anul
acesta recolta **nu se desparte** până nu pui ziua. În 2027, foaia va întreba despre 2026:

| Parcela | Pauza | Ziua propusă | An 2 · vara | An 1 · toamna |
|---|---|---|---|---|
| Maravilla 1 | 11 zile | 11 august | 722,09 kg | 1.077,89 kg |
| Maravilla 2 | 42 de zile | 4 septembrie | 237,12 kg | 67,68 kg |

## Abateri și lucruri de știut

- **Fișa de desktop:** cu estimarea și profitul, „Pe plantă” intră în celula recoltatului („128 kg · 0,05 kg/plantă”),
  ca grila să rămână pe trei rânduri și fișa să încapă la 1440 × 900. Jurnalul scurt are 4 rânduri când există „Anii”.
- **Bani pe desktop:** progresul din estimare stă sub numele parcelei, nu în coloană separată, iar caseta cu tabelul e
  mai lată decât graficul (3 / 5). Altfel sumele se rupeau pe două rânduri.
- **Cheltuiala pe telefon:** lângă parcelă, butonul scrie scurt „Furnizor”, iar un nume lung de parcelă trece pe două
  rânduri.
- **„Pe plantă”** de pe fișă era rotunjit la o zecimală (0,05 kg apărea „0,1”). Acum are două, ca în caseta „Anii”.
- **Cheltuiala completată din chat, pe telefon:** cu lista de parcele și nota „verifică suma”, rândul „Plata și documentul”
  ajunge sub tastatură până derulezi.
- **PDF-ul raportului anual** are acum 5 pagini, iar „Descarcă PDF” așteaptă să se încarce parcelele. Testul
  `financiar-38` cerea 4 pagini; l-am schimbat la 5.
- Planul spune că propunerea folosește plantele de azi când cele de anul trecut nu sunt ținute minte. Pentru 2026 nu e
  ținut minte nimic, deci kg pe plantă pe anul acesta sunt cu plantele de azi.

## Ce îți rămâne

1. Aplicarea migrării, apoi proba `PARCELE_MIGRAT=1`.
2. Întrebarea 5 din plan: câte plante are Delniwa după partea desființată (acum scrie 500). O pui tu pe fișa parcelei;
   n-am scris nimic pe parcele.
3. Opțional: parcela pe cele trei cheltuieli „desființare parte Delniwa” (650 lei). Pusă, rezultatul Delniwei scade la
   8.957,02 lei, iar totalul rămâne 33.013,46.

## Capturi

[capturi-44/](capturi-44/): telefon (360 și 412) și desktop 1440 × 900, din demo, cu simularea pornită; `fisa-fara-migrare`
arată aplicația de dinainte de migrare. În `1440-bani` cheltuiala simulată nu apare pe parcelă (se citește pe server).
