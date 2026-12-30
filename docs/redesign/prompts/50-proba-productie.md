Model: Sonnet 5.5 · Effort: medium · Sesiune: oricare, în folderul proiectului

# Promptul 50 — proba lansării pe site-ul real

Andrei nu poate face proba de mână. O faci tu, cu Playwright, pe `https://caietulfermei.ro` (producția, `main`), ca un fermier venit din reclamă. Migrările promptului 50 sunt aplicate. **Execuți direct, fără plan.** Nu schimbi codul aplicației.

Scriptul e temporar: stă în folderul temporar al sesiunii, nu în repo. Nu pornești server local.

## Pașii

1. Browser curat, telefon 360 × 780. Deschizi `https://caietulfermei.ro/?utm_source=facebook&utm_medium=cpc&utm_campaign=test-2&utm_content=proba-code`. Verifici: nicio bandă sau fereastră, o singură cerere `vizita`, răspuns 204.
2. „Fă-ți cont gratuit” → cont nou `lansare50-<timestamp>@example.test`, cu parolă generată la întâmplare. Parola nu se scrie în raport, în jurnal sau pe disc.
3. Pagina fermei: „Cum se numește ferma?” apare, localitatea e goală. Pui „Ferma de probă a lansării”, localitatea „Test”.
4. Din Acasă adaugi o parcelă, prin „Primii pași”: „Parcela de probă”, zmeură, câte plante și ce suprafață vrei.
5. Deschizi formularul de cheltuială, treci de primul pas și îl închizi fără să salvezi.
6. Provoci o eroare în pagină: `setTimeout(() => { throw new Error('proba lansare 50') })` din `page.evaluate`. Verifici că pleacă o singură cerere la `/api/erori-client`.
7. Ieși din cont, intri din nou cu același email și parolă, vezi că parcela e acolo, apoi ieși.
8. Același drum până la formularul de cont, cu identificatorul de browser al Facebook din `e2e/smoke/lansare-50.spec.ts`: emailul e primul și butonul Google lipsește. Nu faci al doilea cont.

Dacă un pas pică, nu ocoli problema: faci captura, notezi ce s-a văzut și mergi la următorul care se poate.

## Ce dai la final

- Tabel: pasul, a mers sau nu, cât a durat.
- Emailul contului de probă și ora la care l-ai făcut.
- Erorile din consolă și cererile picate (adresa fără parametri, codul).
- Ce ți s-a părut greu sau neclar pentru un fermier care vede aplicația prima dată, cel mult cinci observații.
- Capturile paginilor de la pașii 1, 2, 3 și 4 (nu le comite).

Apoi te oprești. În bază și în `/admin/lansare` verific eu.

## Reguli

- Un singur cont nou. Nu îl ștergi, nu ștergi nimic altceva.
- Nu apelezi rute de cron, nu citești `.env*`, nu cauți chei, nu ceri „Am uitat parola”, nu faci commit.
- Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
