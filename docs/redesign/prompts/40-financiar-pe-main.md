Model: Opus 5.5 · Effort: high

# Prompt 40 — aducem `redesign/38-financiar` peste `main` și îl pregătim de producție

## Context

Caietul Fermei (`caietulfermei.ro`). Producția = `main` (`a3ddea4`: desktopul 35–39, încasarea doar la proprietar pe server). Citește `CLAUDE.md`, `docs/redesign/prompts/38-financiar.md`, `docs/redesign/plan-38-financiar.md`, `docs/redesign/raport-38-financiar.md` (de pe branch-ul `origin/redesign/38-financiar`), `docs/redesign/raport-38.md` și `docs/redesign/raport-39.md`.

Branch-ul `redesign/38-financiar` (10 commit-uri, din 2 decembrie) e **terminat dar neunit**: prețul obligatoriu, manopera automată pe zi, cheltuielile recurente, raportul financiar anual, categoriile noi, plus scriptul de corecturi pentru ferma Zmeurel (`docs/redesign/38-corecturi-zmeurel.sql`, **nerulat**). A pornit din `4c0afe8`, înainte de desktopul 38 și 39. Cele 3 migrări ale lui **nu** sunt aplicate în producție (verificat 12.12: fără `cheltuieli_recurente`, fără `corecteaza_pret_vanzare`, fără `aplica_tarif_recoltari_fara_tarif`).

Probleme cunoscute:
1. Merge-ul de probă dă conflict în `src/components/vanzari/useVanzareFisa.tsx` și `vitest.critical.config.ts`.
2. **Versiune de migrare dublată:** `20261202100000_pret_obligatoriu.sql` are aceeași versiune ca `20261202100000_revoke_vanzari_butasi_plati.sql` (deja pe `main` și aplicată).
3. Codul financiar e scris pe aspectul de dinainte de 37–39: ecranele noi (Raport anual, Cheltuieli recurente, „Fără bani” în Vânzări, „Pune prețul”, rândul din Acasă, avertismentul de preț, „Ce tarif are X?”) trebuie să treacă **testul de densitate de desktop** și regulile kitului de desktop.
4. Promptul 39 a schimbat drepturile la bani (`mark_comanda_incasata`, `adauga_plata_vanzare`, `reopen_comanda_atomic` doar proprietarul; RPC nou `livreaza_comanda_cu_plata`; `deliver_order_atomic` fără `EXECUTE` la `authenticated`). Migrările financiare redefinesc `guard_comenzi_livrata_si_stoc`, `livreaza_si_copiaza_comanda`, `deliver_and_clone_comanda` — nu trebuie să anuleze nimic din 39.

## Fluxul (obligatoriu)

1. **Întâi planul** în `docs/redesign/plan-40.md`: cum aduci branch-ul (rebase sau merge din `origin/main` — recomandă), rezolvarea fiecărui conflict, noile versiuni ale migrărilor, ce ecrane financiare trebuie aduse la desktopul compact, verificarea migrărilor față de producție (§2), ordinea de punere în producție (migrări / merge / script), riscuri, întrebări numerotate cu recomandare. Commit doar cu planul pe un branch nou `redesign/40` (din `origin/main`), push și **oprește-te**.
2. După aprobare: implementezi pe `redesign/40`, commit + push pe secțiuni, **fără merge în `main`**.
3. Raport `docs/redesign/raport-40.md`.

## §1 Branch-ul peste `main`

- Adu toate cele 10 commit-uri din `origin/redesign/38-financiar` pe `redesign/40` (de pe `origin/main`). Rezolvă conflictele păstrând **ambele** intenții: tot ce au adus 37–39 (desktopul, încasarea doar la proprietar, ascunderea „Încasează” la operator) și tot ce aduce financiarul.
- Redenumește migrările financiare cu versiuni noi, după cea mai nouă migrare de pe `main` (`20261211100000`), în ordinea lor: preț obligatoriu → manopera automată → cheltuieli recurente. Actualizează toate referințele (raportul 38-financiar, scriptul de corecturi, mesajele „Rulează întâi migrarea …”, `schema-features`).

## §2 Migrările, verificate față de producție (doar citire)

- Pentru fiecare funcție / trigger / constrângere atinsă, citește definiția din producție (`pg_get_functiondef`, `pg_constraint`, `pg_trigger`, `pg_policies`) și pune corpul migrării pe definiția de **acum** (care include schimbările din 39), cu doar schimbările financiare marcate `-- 40:`. Lista în raport, pe funcție.
- **Constrângerea „comanda de vânzare are preț > 0”:** numără (doar citire) câte rânduri existente o încalcă, pe toată baza și pe ferma Zmeurel. Dacă există, constrângerea se adaugă `NOT VALID` (verifică doar rândurile noi), iar validarea rămâne pentru după scriptul de corecturi — spune în plan.
- La fel pentru orice index unic nou (manopera: un singur `[AUTO_MANOPERA]` pe fermă și zi): numără dublurile existente; dacă există, cum treci fără să pice migrarea și fără să ștergi date.
- `SECURITY DEFINER` noi: `revoke ... from public, anon`, verificare internă a fermei / proprietarului; RPC-urile de bani noi (`corecteaza_pret_vanzare`) doar proprietarul.
- **Nu aplici nicio migrare.** Le aplic eu, după verificare.

## §3 Ecranele financiare pe desktopul compact

Raportul anual (`/rapoarte/anual`), Cheltuieli recurente (formular + listă), fila „Fără bani” și „Pune prețul” în Vânzări, rândul „X kg vândute fără preț” din Acasă, avertismentul de preț din comandă / vânzarea rapidă / „Din mesaj”, setările de preț standard și praguri, „Ce tarif are X?” în recoltare: pe desktop (≥ 1024 px) pe componentele de desktop (`kit/desktop/`, `adaptiv`), testul de densitate la 0, „text în chenar” trece. Telefonul cum l-a lăsat 38-financiar.
- Raportul anual pe desktop: tablou pe densitatea din 37 (bandă de cifre, grafice, tabele mici), nu pagina de telefon lărgită.
- Adaugă rutele noi în testul de densitate.

## §4 Scriptul de corecturi pentru ferma Zmeurel

- Actualizează `docs/redesign/38-corecturi-zmeurel.sql` la versiunile noi ale migrărilor și la schimbările din 39 (ex. dacă scriptul atinge plăți, vânzări livrate sau „Redeschide”).
- Rulează-l **doar** în parserul Postgres / `EXPLAIN` fără date (cum a făcut 38-financiar), **niciodată** pe o bază. Recalculează, doar prin citire, valorile de control de acum ale fermei (datele s-au schimbat după 2 decembrie: comenzi noi de butași, cele 5 comenzi de butași trecute încasate pe 30.11) și spune în raport dacă controalele din script mai sunt corecte sau trebuie ajustate (cu cifrele).
- Scriptul nu se rulează în acest prompt. Îl rulează Andrei (sau eu, cu aprobarea lui), după migrări.

## Teste

- `npm run test:critical:unit` (cu testele din ambele branch-uri), `lint`, `typecheck`, `check:kit`, `check:brand`, `build`.
- La final `npm run test:e2e:smoke` complet: telefon (19), `inapoi-foi`, `text-in-chenar` (360 / 1280 / 1440 / 1920), desktop 35–39, densitate (cu rutele noi), `fise-39`, `financiar-38`. `incasare-server` rămâne la cerere.
- Un test unitar care confirmă că migrările financiare nu redau `EXECUTE` la `authenticated` pe `deliver_order_atomic` și nu slăbesc verificările din 39 (citire de text pe fișierele SQL).

## Reguli

- Local și preview folosesc baza de **PRODUCȚIE** (`ilybohhdeplwcrbpblqw`). Scrieri doar în ferme demo noi. **Nu atinge** ferma `99485d6b-f186-49db-a379-bb9a12d34968` (doar citire, pentru controalele de la §4).
- Migrări doar aditive / `create or replace` cu aceeași semnătură, **nu le aplici**; politici cu `alter policy`.
- Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, apelarea cronurilor, cheile secrete, pachete noi fără motiv scris în plan, rularea scriptului de corecturi.
- Dacă te oprești la limita de utilizare, notează în raport ce e gata și ce rămâne, în ordine.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
