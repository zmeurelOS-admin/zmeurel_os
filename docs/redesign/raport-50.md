# Raportul promptului 50 — pregătirea lansării beta

Branch `redesign/50`, pornit din `origin/main`. Fără merge, fără PR, **nicio migrare aplicată**. `public/sw.js` nu e
comis. La ferma `99485d6b…` nu s-a scris nimic; în bază nu s-a șters și nu s-a modificat nimic existent.

## Ce e gata

Toate secțiunile rămase, în ordinea aprobată.

| § | Ce face | Commit |
|---|---|---|
| — | planul; migrările, proba SQL, curățarea în cron separat de metrici | `a6818ae`, `cf81f35` |
| 2 | contul nou de pe prima pagină și din demo; emailul scris vizibil; fără Google în browserul Facebook | `eb900d8` |
| 3 | sursa vizitei, numărată din prima | `5dc7bd9` + ultimul commit |
| 1 | Termeni și Confidențialitate, mențiunea la cont, adrese fără tokenuri spre Vercel Analytics | `b043d64` |
| 6 | unde se opresc oamenii în formulare | `6f033b1` |
| 5 | erorile din browser, curățate de date personale | `c0ee3ab` |
| 4 | `/admin/lansare` | `16edc7f` |

Commitul `5dc7bd9` luat singur pică `check:brand` (un domeniu scris de mână într-un test); `b043d64` îl repară.

## Schimbat după prima predare: nimeni nu mai e întrebat nimic

Cerut de Andrei; ultimul commit de pe branch.

- **Banda de acord e scoasă**, cu `MASURARE_CERE_ACORD`. Măsurarea pornește de la prima pagină publică, pe temei de
  interes legitim.
- **Confidențialitatea** spune ce se strânge, de ce și cât se păstrează și are un singur buton, „Nu mă număra”: oprește
  măsurarea în browserul acela, și la reîncărcare, și șterge `caiet_sursa`. În plus față de cerere, oprește și
  statistica Vercel din același browser, ca butonul să însemne ce spune. Superadminul îl primește automat.
- **Pixelul Meta (§8) e scos de tot**: cod, teste, text. Fișierele de securitate sunt identice cu cele de pe `main`.
- **Întrebarea de feedback (§7) e scoasă de tot**: componenta, interogarea, secțiunea din admin, tabelul
  `feedback_utilizatori`, funcțiile `intreaba_feedback` și `lansare_feedback`, politicile și tipurile. În
  `lansare_conturi` telefonul vine doar din fermă, apoi din profil. Migrările nu erau aplicate, deci sunt modificate pe
  loc; `20261230110000_lansare_erori_feedback.sql` și-a păstrat numele. Rândul „Scrie-mi o problemă sau o sugestie” din
  Mai mult a rămas.
- **`/admin/lansare`**: nota spune că vizitatorii sunt cei care n-au apăsat „Nu mă număra”, iar „Cont creat” are iar
  procent din vizitatori.

## Migrările (le aplic după publicare, nu Andrei)

În ordinea asta: publicare, apoi

1. `20261230100000_lansare_sursa_vizitei.sql`
2. `20261230110000_lansare_erori_feedback.sql`
3. `20261230120000_lansare_admin.sql`

Numai adaugă: trei tabele (`evenimente_vizitatori`, `surse_inscriere`, `erori_client`) și funcțiile lor. Fără ele
aplicația merge, iar `/admin/lansare` spune „După actualizarea bazei de date”. Anularea: `docs/redesign/lansare/anulare-50.sql`.

## Verificări

Pe codul final.

| Ce | Rezultat |
|---|---|
| Proba SQL pe PGlite, cu tipurile din producție (`proba-50-local.mjs`) | 65 din 65 |
| `test:critical:unit` / `check:critical` | 295 de fișiere, 2470 de teste; lint fără erori, 7 avertismente |
| `check:kit` | 514 fișiere, fără abateri |
| `build` | trece |
| `lansare-50.spec.ts` + `pasi-principali` | 32 trecute, 1 sărit (contul nou, fără `LANSARE_CONT_NOU=1`) |
| aceleași, cu `LANSARE_CONT_NOU=1`, înainte de ultima frază din Confidențialitate | 33 din 33 |

Testele noi: pagina publică deschisă prima dată nu arată nicio bandă și trimite o singură „vizita”; după „Nu mă număra”
nu mai pleacă nimic, nici la reîncărcare.

Setul smoke întreg n-a mai fost rulat după scoateri. La prima predare: 164 de teste, 112 trecute, 34 sărite, 3 picate,
15 neajunse din cauza lor. Din cele 3, unul era din promptul 50 (două linkuri „Încearcă fără cont”, îndreptat);
`parcele-44` „fără migrare” e depășit (rulat cu `PARCELE_MIGRAT=1`); `operator-partial` 6 are o eroare de dată în test,
care apare pe 30–31 decembrie, și a rămas neschimbat.

## Ce n-am putut proba

- **Drumul cap-coadă din prompt** (link cu UTM → cont → recoltare → rândul din pâlnie; eroare → admin; formular
  abandonat → admin). Cere migrările aplicate și un cont superadmin. Testul pentru el **nu e scris**.
- **`/admin/lansare` cu date reale.** Nu există cont superadmin de test: pagina e probată cu date simulate
  (capturile `admin-lansare-*` sunt randarea conținutului, fără meniul aplicației), iar funcțiile SQL, în proba locală.
  Un cont obișnuit e trimis în Acasă (testat).
- **Browserul din aplicația Facebook**: simulat prin identificatorul de browser. De încercat pe un telefon, dintr-o
  reclamă.
- **Contul cu Google venit dintr-un link de reclamă**: de făcut o dată de mână și văzut că sursa apare la cont.

## De văzut în producție, după migrări

1. O intrare de pe telefon din `https://caietulfermei.ro/?utm_source=facebook&utm_medium=cpc&utm_campaign=test-1`,
   cont nou, fermă, o parcelă.
2. `/admin/lansare`, cu „Arată conturile de test” dacă emailul e `@example.test`: rândul campaniei, contul, numele
   fermei, „Au notat ceva real”. Campaniile `test-…` apar doar cu bifa.
3. Un formular deschis și închis fără salvare apare la „Unde se opresc”.
4. A doua zi: cronul `admin-metrics-daily` a chemat `curata_masurarea` (metricile pică în continuare cu `FORBIDDEN`;
   se repară în promptul 52).

## De hotărât și de făcut înainte de reclamă

- **Datele operatorului** (`OPERATOR` în `src/lib/brand.ts`) și adresa de contact (`NEXT_PUBLIC_CONTACT_EMAIL`):
  lipsesc; paginile spun că se completează.
- **Un jurist** pe Termeni și Confidențialitate, inclusiv pe temeiul numărării.
- **Curățarea demo-urilor**: o pornește Andrei. `/start` spune „Se șterg după o zi”, iar banda din demo „Datele vor fi
  șterse”; cât cronul e pe „probă”, nu se șterg. Textele existau și nu le-am schimbat. Confidențialitatea nu promite
  un termen pentru demo sau pentru conversațiile AI.

## Riscul contului creat fără verificarea emailului

`/api/auth/beta-signup` creează contul cu emailul deja confirmat; n-am schimbat asta.

- **Ce se poate întâmpla**: cineva își face cont cu adresa altcuiva sau cu o adresă greșită. Cu o literă greșită,
  omul intră și lucrează, dar „Am uitat parola” nu-l mai ajunge; dacă adresa greșită e a cuiva, acela poate cere parolă
  nouă și intra în fermă.
- **Cum merge „Am uitat parola”**: `/reset-password-request` cere Supabase să trimită un link pe adresa scrisă, fără să
  spună dacă are cont; linkul duce la `/update-password`. N-am trimis niciun email. **De verificat în Supabase → Auth →
  SMTP**: cu trimiterea implicită a Supabase pleacă doar câteva emailuri pe oră.
- **Ce am făcut**: emailul scris se arată sub câmp, ca să fie ușor de corectat.
- **Limita de cereri**: 5 pe minut pe IP, ținută în memoria fiecărei instanțe (și împărțită cu demo-ul). Oprește un
  om grăbit, nu un atac. Înainte de reclamă, o regulă de limitare în Vercel (Firewall) pe `/api/auth/beta-signup`.

## De știut

- Cine trece din browserul Facebook în Chrome își pierde `utm_*`.
- O eroare apărută înainte de hidratarea paginii nu se prinde.
- Ștergerea contului nu șterge fișierele urcate (poze, acte) din stocare; Confidențialitatea spune să ne scrie.
- Termenele de 12 luni (vizite) și 90 de zile (erori) se țin doar cu migrările aplicate și cronul pornit.
- „Nu mă număra” privește vizitele. Evenimentele din aplicație (cele de dinainte), din conturile intrate, se scriu în
  continuare.
- După ce începe curățarea demo-urilor, „Unde se opresc” din demo mai are doar ultima zi.
- Pe telefon, antetul primei pagini scrie „Cont gratuit”.

## Rămase în producție din probe

Trei conturi de test, cu fermele „Ferma de test a lansării” (localitate „Test”):
`lansare50-1798621907674@example.test`, `lansare50-1798624711666@example.test` și
`lansare50-1798634436968@example.test`. Plus fermele demo pornite de teste,
pe care le ia curățarea demo-urilor. Nu le-am șters.

## Capturi (`docs/redesign/lansare/capturi/`, la 360 și 1440 px)

`prima-pagina-*`, `confidentialitate-*` (pagina întreagă), `cont-nou-*`, `admin-lansare-*` (date simulate).
