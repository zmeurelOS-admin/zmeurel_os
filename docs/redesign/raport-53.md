# Raport — promptul 53, pregătirea pentru primii cinci fermieri

Branch: `redesign/53`. Fără merge, fără PR, fără migrări aplicate.

## Pentru Andrei, pe scurt

**Ce s-a schimbat pentru fermier**

- **Prima zi merge cap-coadă**, și fără zmeură: cont, fermă, parcelă, culegător, recoltare, comandă livrată și
  încasată, cheltuială, Rapoarte. Prima recoltare e notată după 16 atingeri.
- **Ferma nouă nu mai e întâmpinată** cu un preț pus din oficiu, cu avertismentul despre acte și cu rapoarte pline de zero.
- **„Descarcă ferma în Excel”**: un singur fișier, câte o foaie pe modul (Setări → Cont).
- **Fermele mari au totalurile întregi**: listele lungi se citesc până la capăt. Azi nicio fermă nu era tăiată.
- **Aceleași nume de culturi peste tot** (Mure, Afine, Mere, Roșii), și la solarii.
- **Când pică internetul**, mesajul spune ce e de făcut, ce s-a scris rămâne, iar „Salvează” din nou nu dublează.
- **Linkul de parolă expirat** e spus din prima, cu buton pentru altul.
- **Pe telefon îngust, cu litera mare**, nu se mai taie text; scrisul de pe verde se citește mai bine.

**Ce n-a mers sau n-a fost încercat**

- „Am uitat parola” e probat doar cu răspunsuri simulate: n-am trimis niciun email.
- Limita la conturi noi nu lucrează până nu aplici migrarea. Conturile făcute cu Google nu trec prin ea.
- Capcanele, Analizele și Magazia s-au încărcat greu la probă (peste 3,5 secunde, cu trei pagini deschise deodată).

**De hotărât**

1. **Produsele și actele.** Baza nu lasă un produs activ fără Actele fermei, deși Asociația e pe pauză. Acum produsul se
   salvează inactiv, cu explicație. *Recomand: regula din bază să ceară actele doar cât Asociația e pornită (migrare separată).*
2. **Prețul la ferma nouă.** Rămâne gol până îl pune omul, iar comanda îl cere. *Recomand: așa.*
3. **Avertismentul despre acte.** Apare doar după ce omul a început să le completeze. *Recomand: așa, cât Asociația e pe pauză.*
4. **Pragurile la conturi noi**, pe o conexiune: 20 de conturi pe oră și 60 pe zi; 40 de demo-uri pe oră și 150 pe zi.
   *Recomand: așa; le strângem dacă apare un abuz.*
5. **Exportul la operator.** Operatorul vede „Alte formate” în Setări → Cont, ca înainte. *Recomand: doar proprietarul.* **Făcut la avizare (1.01.2027): „Datele tale” apare doar la proprietar.**

**Migrările de aplicat, în ordine**

1. `20261231110000_limita_conturi.sql`: limita la conturi și demo-uri.
2. `20261231120000_shop_reguli_ca_in_productie.sql`: în producție nu schimbă nimic; aduce repo-ul la zi.

După migrare și publicare, Confidențialitatea spune deja despre codul făcut din adresa de internet; versiunea termenilor
e `2026-12-31`.

---

## Verificări

| Verificare | Rezultat |
|---|---|
| `check:critical` (lint, typecheck, brand, teste) | trecut: 303 fișiere, 2.660 de teste |
| `check:kit` | trecut: 520 de fișiere |
| `build` | trecut |
| `test:e2e:smoke`, întreg, pe build-ul final | **147 trecute, 35 sărite, 0 picate** (o oră) |
| `prima-zi-53`, separat, cu cont nou | trecut |
| `test:ai-chat:integration` | 17 trecute (înainte picau 8) |
| `reluare-migrari.mjs`, pe bază goală | trecut |
| `proba-53-local.mjs` (limita la conturi) | 12 din 12 |

`check:critical` a rulat înainte de ultimul retuș (un comentariu și așezarea unui import); după el am rulat din nou
typecheck pe tot și lint pe cele două fișiere.

Cele 35 sărite pornesc doar la cerere, cu o variabilă:

- 17 se pornesc după aplicarea unei migrări: încasarea pe server (9), „Pune prețul” (2), registrul (6);
- 8 fac doar capturi; 4 sunt probele de drepturi pe tabele; 3 sunt ferestrele financiare simulate;
- 2 fac un cont nou în baza de producție (`prima-zi-53`, rulat separat, și cel din `lansare-50`, nerulat);
- 1 verifică ferma fără AI, pe un server pornit altfel (nerulat acum; 403-ul e acoperit de testele unitare).

Conturi de probă făcute: **2** din 3 (`lansare53-…@example.test`, ferma „Ferma de probă 53”). Nu le-am șters.

## §1 Citirile lungi — `2a0e73c`

Un răspuns peste limita serverului vine tăiat, fără eroare. `pePagini` (`src/lib/supabase/toate-randurile.ts`) citește
până la capăt, în ordine stabilă, și dă eroare dacă pică o pagină, nu o sumă pe jumătate.

Limita exactă din producție **nu e dovedită**: nu e scrisă în repo, iar cel mai mare răspuns văzut în jurnale are 779 de
rânduri. Ajutorul merge și cu o limită mai mică de 1.000.

| Tabel | Cel mai mult pe o fermă, azi |
|---|---|
| clienți | 779 |
| verificări de capcane | 640 |
| cheltuieli | 630 |
| recoltări | 615 |
| vânzări | 610 |
| comenzi | 382 |
| mișcări de stoc | 61 |
| lucrări / aplicări | 14 / 12 |

Reparate: recoltări, comenzi, vânzări, cheltuieli, clienți, culegători, investiții, butași, lucrări, estimări, tratamente,
capcane, magazie, stadii, paginile de server, cronurile și notificările, importul de clienți, numărarea din chat,
funcțiile operatorului, exporturile.

Lăsate, cu motiv: ajustările de stoc (200), analizele (500), notificările (30 pe pagină), parcelele, planurile,
estimările și produsele, toate mult sub limită; `admin/analytics` (doar tu); magazinul retras și Asociația.
Neparcurse: funcțiile `lansare_*` și `admin_list_*`.

## §2 Ferma în Excel — `5763fec`

Fișierul se face în telefon, din citirile pe pagini. O foaie care nu se poate citi spune asta în fișier, nu lipsește pe
ascuns. Un text care seamănă a formulă rămâne text. CSV și JSON sunt sub „Alte formate”. Proba: `excel-53.spec.ts`.

## §3 Prima zi — `bb1790f`

`prima-zi-53.spec.ts` face drumul pe 360 px: până la prima recoltare 16 atingeri și 9 ecrane; toată ziua 35 de atingeri și
13 ecrane. Rulează doar cu `LANSARE_CONT_NOU=1`, fiindcă face un cont în baza de producție. Văzute și: solar cu roșii,
livadă cu meri, câmp cu grâu, fermă mixtă (răspunsuri simulate).

Rămas: la operatorul care citește parcelele prin funcția scurtă, cultura solarului nu se completează.

## §4 Culturile — `2098326`

Numele vin dintr-un singur loc (`crop-codes.ts`, `culturi-ferma.ts`), cu teste pe fiecare cultură. Cultura solarului
ajunge la stoc, comenzi și recoltare. În bază nu s-a rescris nimic.

## §5 Când ceva nu merge — `3d664ff`

- `textEroare` și `textEroareAuth` în circa 55 de fișiere: mesajele brute ale bazei, în engleză, nu mai ajung pe ecran.
- Găsit la probă: clientul Supabase aruncă obiecte simple, nu `Error`, iar 24 de formulare pierdeau mesajul „fără
  internet”. Reparat cu `mesajBrut`.
- Parcelele, culturile și produsele se dublau dacă răspunsul se pierdea. Acum primesc id-ul formularului.
- Emailul nu mai ajunge în jurnale la contul nou și la demo.

Proba: `cand-nu-merge-53.spec.ts`, 13 teste; numără rândurile din bază după un răspuns pierdut.

## §6 Conturile noi — `7446a40`

Limita stă în bază, pe o amprentă a adresei (HMAC cu o cheie de pe server), ștearsă după 2 zile de cronul de la 03:00.
Pragurile sunt largi fiindcă oamenii din aceeași rețea mobilă pot împărți adresa. Cererea refuzată nu se numără. Fără
migrare sau la eroare, omul își face contul, iar eroarea se raportează. Proba SQL: `docs/redesign/conturi/proba-53-local.mjs`.

| Rută fără cont | Chemată de o mie de ori | Acum |
|---|---|---|
| cont nou (`beta-signup`) | o mie de ferme goale | limitată, după migrare |
| demo (`beta-guest`) | cel mai scump: multe rânduri de fiecare dată | limitată, după migrare; demo-urile se șterg după 24 h |
| invitația (`invite/accept`) | nimic fără un token bun | neschimbată |
| măsurarea (`masurare`) | numărarea se oprește la 3.000 pe oră; aplicația merge | neschimbată |
| erorile (`erori-client`) | cel mult 300 pe oră se scriu | neschimbată |
| `share/contact` | nu scrie nimic | neschimbată |
| livratorul (`livrator/*`) | nimic fără token | neschimbată |
| magazinul (`shop/*`) | limită doar în memorie, deci slabă; magazinul e retras | neschimbată |
| cronurile, Google | cer secret sau sesiune | neschimbate |

Google și cererile trimise direct la autentificarea Supabase nu trec prin limita noastră; au limitele Supabase.

## §7 Mărunțișuri — `59fcbfd`

- **Culesul din ianuarie** se vede din decembrie (probat pe 30 și 31 decembrie și 1 ianuarie), iar o analiză din
  decembrie îl acoperă.
- **Graficul pe săptămâni**: 1–3 ianuarie cădeau în săptămâna 53, ultimele zile din decembrie în săptămâna 1. Reparat.
- **Ziua de azi** la propunerile din chat, la etapele culturii și la anul sezonului e cea din România, nu UTC.
- Verificate și lăsate: cheltuielile recurente, planul pe anul următor, sezonul butașilor, „acum un an”.
- **Magazinul**: migrarea a doua, probată pe baza goală și pe una ca producția.
- **`AI Chat Gate`**: cele 8 teste picau fiindcă ferma simulată nu era în `FERME_AI`. Acum folosesc una permisă, iar un test nou
  cere 403 pentru celelalte. Regula din aplicație nu s-a atins.

## §8 Lizibilitate — `6b50516`

320 px, text 130%, zi și noapte, pe 5 pagini fără cont, 9 pagini din aplicație și 4 formulare (și cu tastatura deschisă).
Reparate: luna din Cheltuieli, zilele prognozei și sumele din Acasă, plăcile din „Mai mult”; contrastul textului de pe
verde, al benzii de demo noaptea și al notelor din Rapoarte. Proba: `lizibilitate-53.spec.ts`.
