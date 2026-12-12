Model: Opus 5.5 · Effort: high

# Prompt 46 — Operatorul vede și atinge doar ce i s-a dat: fișierele fermei, modulele cu „Nu”, pozele produselor, Asociația

## Context

Caietul Fermei (`caietulfermei.ro`). Producția = `main` (`8f72176`, promptul 42, cu migrările lui aplicate). Citește `CLAUDE.md` (drepturile operatorilor, „Banii doar proprietarul”, regula din 42 pentru politici), `docs/redesign/raport-42.md` (secțiunea cu problemele găsite de probă), `docs/redesign/rls-proba-inainte.json`, `e2e/smoke/rls-proba.spec.ts`, `src/lib/farm-members/access.ts`, `docs/redesign/rls/politici-productie.json`.

Rulează **înaintea** prompturilor 43–45. Versiunile tale de migrare: `20261213200000` … `20261213299999`. Politicile noi sau modificate folosesc forma `(select public.current_tenant_id())` / `(select public.operator_can_read('…'))` (testul `politici-noi.test.ts` trebuie să treacă).

Ce a găsit proba din 42 (vechi, neatins de 42):
1. **Fișierele fermei:** un operator (orice drepturi) poate citi, înlocui și șterge bonurile (`bonuri`) și actele fermei (`legal-docs`): politicile din `storage.objects` verifică doar dosarul fermei, nu proprietarul și nici modulul.
2. **Modulele cu „Nu”:** același operator citește direct din bază clienții, culegătorii, parcelele și lucrările (politicile `*_select` sunt doar `tenant_id = current_tenant_id()`). Nu le poate modifica.
3. **Pozele produselor:** ștergerea din `produse-photos` nu face nimic, nici la proprietar (lipsește politica de citire, iar ștergerea are nevoie de ea).
4. **Asociația:** adăugarea unui membru cu sesiunea unui utilizator dă eroare.

## Fluxul (obligatoriu)

1. **Întâi planul** în `docs/redesign/plan-46.md`: harta drepturilor (mai jos), migrările (SQL complet), ce se schimbă în aplicație, teste, riscuri, întrebări numerotate cu recomandare. Commit doar cu planul pe `redesign/46` (din `origin/main`), push și **oprește-te**.
2. După aprobare: implementezi pe `redesign/46`, commit + push pe secțiuni, **fără merge în `main`**.
3. Raport `docs/redesign/raport-46.md`, cu proba drepturilor înainte / după.

## §1 Harta drepturilor (audit întâi, doar citire)

Pentru fiecare tabel și bucket la care ajunge un operator: ce citește / scrie azi, ce **trebuie** să citească pentru modulele la care are drept, ce nu trebuie să vadă. Atenție la dependențe: cine are „Scrie” pe Recoltări trebuie să aleagă culegătorul și parcela chiar cu „Nu” la Culegători și Parcele; Comenzi / Livrări au nevoie de numele și adresa clientului; Tratamentele au nevoie de parcele. Pentru fiecare dependență spune soluția (recomandare: lista minimă de coloane printr-o funcție / vedere `security definer` cu verificarea modulului, nu tot tabelul), sau că rămâne citire întreagă, cu motiv.

## §2 Fișierele fermei

- `bonuri`: citesc / urcă proprietarul și cine are „Scrie” pe modulul care urcă bonul (cheltuieli doar proprietarul; Magazia: operatorul cu „Scrie” pe Tratamente doar în `<tenant>/magazie/…`, fără să poată citi bonurile cheltuielilor). Înlocuirea și ștergerea: doar proprietarul. Verifică toate căile folosite de aplicație (`bonStoragePath`, Magazia, Cheltuieli, Investiții) și curățarea demo-urilor (service role, neatinsă).
- `legal-docs` (Actele fermei): doar proprietarul (și superadminul, ca azi la tabel).
- `analize`, `capcane`: rămân pe modulul Tratamente (verifică doar că ștergerea / înlocuirea e cum spune `CLAUDE.md`).
- `produse-photos`: adaugă politica de citire lipsă (pe fermă), apoi verifică ștergerea și înlocuirea la proprietar și la operatorul cu „Scrie” pe Produse.

## §3 Modulele cu „Nu”

- `clienti`, `culegatori`, `parcele`, `activitati_agricole` (+ tabelele lor legate: `activitati_extra_season`, `configurari_parcela_sezon`, `culture_stage_logs`, `stadii_fenologice_parcela`, `culturi`, `etape_cultura`, `solar_climate_logs` — confirmă lista): citirea întreagă doar pentru proprietar și operatorul cu „Citește” / „Scrie” pe modul; dependențele din §1 printr-un drum minim. `alter policy`, nu `drop` / `create`; garda de dinainte și de după, ca în 42.
- În aplicație: ecranele care citesc aceste tabele pentru alt modul trec pe drumul minim (fără să schimbe ce vede operatorul cu drept). Proprietarul nu observă nicio schimbare.
- Spune explicit ce alte tabele mai au aceeași problemă (din harta §1) și dacă intră aici sau rămân pe listă.

## §4 Asociația

- Reproduce eroarea la adăugarea unui membru (cu un cont de test din Asociație, dacă se poate crea fără superadmin; altfel analiza pe politici și funcții). Repar-o fără să lărgești dreptul: doar adminii Asociației și superadminul adaugă membri.

## §5 Proba

- Extinde `rls-proba` cu: fișierele (citire / urcare / înlocuire / ștergere pe fiecare bucket, cu fișiere create de probă în ferma demo), operatorul cu „Nu” pe fiecare modul din §3, operatorul cu „Scrie” pe Recoltări și „Nu” pe Culegători / Parcele (trebuie să poată face o recoltare cap-coadă), pozele produselor.
- Rezultatul „înainte” (acum) și „după” (îl rulez eu după aplicare) trebuie să difere **doar** în rândurile așteptate, listate în raport.

## Teste

- `npm run test:critical:unit`, `lint`, `typecheck`, `check:kit`, `check:brand`, `check:critical`, `build`.
- `npm run test:e2e:smoke` complet, `incasare-server` (`INCASARE_SERVER=1`), `rls-proba`; un smoke nou: operatorul cu drepturi parțiale face o recoltare, o comandă și un tratament din aplicație și nu vede Clienții / Actele / bonurile cheltuielilor.

## Reguli

- Local și preview folosesc baza de **PRODUCȚIE** (`ilybohhdeplwcrbpblqw`). Scrieri doar în ferme demo noi, create de tine. **Nu atinge** ferma `99485d6b-f186-49db-a379-bb9a12d34968`.
- Migrări doar `alter policy` / `create policy` nouă / funcții noi cu `revoke … from public, anon`; **nu le aplici**, le aplic eu după verificare. Anularea scrisă pentru fiecare.
- Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, apelarea cronurilor, cheile secrete, pachete noi fără motiv scris în plan.
- Dacă te oprești la limita de utilizare, notează în raport ce e gata și ce rămâne, în ordine.

Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
