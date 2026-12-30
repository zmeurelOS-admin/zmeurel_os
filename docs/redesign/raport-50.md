# Raportul promptului 50 — pregătirea lansării beta

Branch `redesign/50`, pornit din `origin/main`. Fără merge, fără PR, **nicio migrare aplicată**. `public/sw.js` nu e
comis. La ferma `99485d6b…` nu s-a scris nimic; în bază nu s-a șters și nu s-a modificat nimic existent.

## Ce e gata

Toate secțiunile, în ordinea aprobată.

| § | Ce face | Commit |
|---|---|---|
| — | planul; migrările, proba SQL, curățarea în cron separat de metrici | `a6818ae`, `cf81f35` |
| 2 | contul nou de pe prima pagină și din demo; emailul scris vizibil; fără Google în browserul Facebook | `eb900d8` |
| 3 | sursa vizitei, cu acord (`MASURARE_CERE_ACORD = true`) | `5dc7bd9` |
| 1 | Termeni și Confidențialitate, mențiunea la cont, adrese fără tokenuri spre Vercel Analytics | `b043d64` |
| 6 | unde se opresc oamenii în formulare | `6f033b1` |
| 5 | erorile din browser, curățate de date personale | `c0ee3ab` |
| 7 | „Ce te-a încurcat până acum?” (rândul „Scrie-mi o problemă” era deja în Mai mult) | `0ad26e2` |
| 4 | `/admin/lansare` | `16edc7f` |
| 8 | pixelul Meta, implicit oprit | `8f9b691` |

Commitul `5dc7bd9` luat singur pică `check:brand` (un domeniu scris de mână într-un test); `b043d64` îl repară.

O abatere găsită și îndreptată la §8: „Au început înregistrarea” se număra la deschiderea formularului. Acum se numără
la trimiterea emailului sau la apăsarea Google, cum scria planul.

## Migrările (le aplic după publicare, nu Andrei)

În ordinea asta: publicare, apoi

1. `20261230100000_lansare_sursa_vizitei.sql`
2. `20261230110000_lansare_erori_feedback.sql`
3. `20261230120000_lansare_admin.sql`

Numai adaugă: patru tabele (`evenimente_vizitatori`, `surse_inscriere`, `erori_client`, `feedback_utilizatori`) și
funcțiile lor. Fără ele aplicația merge; `/admin/lansare` spune „După actualizarea bazei de date”, iar cardul de
feedback nu apare. Anularea: `docs/redesign/lansare/anulare-50.sql`.

## Verificări

| Ce | Rezultat |
|---|---|
| Proba SQL pe PGlite, cu tipurile din producție (`proba-50-local.mjs`) | 80 din 80 |
| `test:critical:unit` / `check:critical` | 298 de fișiere, 2489 de teste; lint fără erori, 7 avertismente |
| `check:kit` | 519 fișiere, fără abateri |
| `build` | trece |
| `test:e2e:smoke` | 164 de teste: 112 trecute, 34 sărite, 3 picate, 15 neajunse din cauza lor; vezi dedesubt |
| `lansare-50.spec.ts`, cu `LANSARE_CONT_NOU=1` | demo → cont nou → fermă → Acasă → card de feedback (răspunsurile bazei simulate) |
| Pixel, într-un build de probă cu un id inventat și cererile spre Meta blocate | banda are ambele întrebări; scriptul se cere doar după „Accept”; CSP nu se plânge |

### Cele 3 teste picate

| Test | De ce | Ce am făcut |
|---|---|---|
| `pasi-principali` 11, prima pagină | din promptul 50: „Încearcă fără cont” apare acum și sus, și jos | testul îndreptat |
| `operator-partial` 6, culesul estimat | data din test: „azi + 2 zile, minus un an” cade pe 30–31 decembrie în anul curent, deci nu mai e „anul trecut” | nimic; nu e din promptul 50 |
| `parcele-44`, „fără migrare” | coloanele migrării `20261215100000` există deja în producție, deci testul e depășit | rulat cu `PARCELE_MIGRAT=1` |

Apoi, cele trei fișiere din nou, fără testul 6 al operatorului: 31 trecute, 1 sărit (cel „fără migrare”).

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
   „Accept”, cont nou, fermă, o parcelă.
2. `/admin/lansare`, cu „Arată conturile de test” dacă emailul e `@example.test`: rândul campaniei, contul, numele
   fermei, „Au notat ceva real”. Campaniile `test-…` apar doar cu bifa.
3. Un formular deschis și închis fără salvare apare la „Unde se opresc”.
4. A doua zi: cronul `admin-metrics-daily` a chemat `curata_masurarea` (metricile pică în continuare cu `FORBIDDEN`;
   se repară în promptul 52).

## De hotărât și de făcut înainte de reclamă

- **Datele operatorului** (`OPERATOR` în `src/lib/brand.ts`) și adresa de contact (`NEXT_PUBLIC_CONTACT_EMAIL`):
  lipsesc; paginile spun că se completează.
- **Un jurist** pe Termeni, Confidențialitate și întrebarea dacă numărarea poate merge fără acord. Atât timp cât cere
  acord, vizitatorii numărați sunt mai puțini decât cei reali.
- **Pixelul** (opțional): `NEXT_PUBLIC_META_PIXEL_ID` în Vercel și un deploy nou. În Events Manager, „Automatic
  advanced matching” oprit. Cu ambele întrebări, banda ocupă cam 40% din ecran la 360 × 780; butoanele de cont și demo
  rămân deasupra.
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
- Evenimentele din aplicație (cele de dinainte) scriu un id de sesiune în browser și fără acord; Vercel Analytics nu
  folosește cookie-uri.
- După ce începe curățarea demo-urilor, „Unde se opresc” din demo mai are doar ultima zi.
- Pe telefon, antetul primei pagini scrie „Cont gratuit”.

## Rămase în producție din probe

Două conturi de test, cu fermele „Ferma de test a lansării” (localitate „Test”):
`lansare50-1798621907674@example.test` și `lansare50-1798624711666@example.test`. Plus fermele demo pornite de teste,
pe care le ia curățarea demo-urilor. Nu le-am șters.

## Capturi (`docs/redesign/lansare/capturi/`, la 360 și 1440 px)

`acasa-feedback-*`, `admin-lansare-*` (date simulate), `banner-acord-*` (cu pixel de probă), `prima-pagina-*`,
`cont-nou-*`, `confidentialitate-*`.
