Model: Opus 5.5 · Effort: high

# Prompt 44 — Producția estimată pe parcelă și profitul pe parcelă, pe ani

## Context

Caietul Fermei (`caietulfermei.ro`). Producția = `main` (`39fa7ae`, promptul 41). Citește `CLAUDE.md`, `src/lib/rapoarte/profit-parcela.ts` + testul, `src/lib/parcele/` (în special `sezon-parcela.ts`, `lastari.ts`, `configurare-sezon.ts`, `fisa-desktop.ts`), `src/lib/analize/cules.ts` (`estimeazaCules`), `src/lib/rapoarte/anual/`, fișa parcelei (`/parcele/[id]`, telefon și desktop), `docs/redesign/raport-39.md` (fișa parcelei pe desktop), `docs/redesign/raport-40.md`.

Prompturile 42 și 43 sunt înaintea ta: pornește de pe `origin/main` de atunci (dacă 43 a adăugat coloana de parcelă sau documentul la cheltuieli, le folosești, nu le dublezi). Versiunile tale de migrare: `20261215100000` … `20261215199999`. Politicile RLS noi folosesc forma `(select public.current_tenant_id())` (regula din 42).

**Ce există:** „Profit pe parcelă (estimat)” (promptul 35): venitul = kg recoltate × prețul mediu încasat; directe = culesul + tratamentele din Magazie; restul pe rândul „Comune, neîmpărțite pe parcele”. Pe o perioadă, nu pe ani. Nu există producție estimată.

**Decizii de respectat:** cultura vine din parcele; stadiile le pune omul; la zmeura lui Andrei sunt **două recolte** (lăstari an 2 vara devreme, lăstari an 1 până toamna); kg nu se precompletează niciodată ca valoare salvată; nimic nu se repartizează în ascuns.

## Fluxul (obligatoriu)

1. **Întâi planul** în `docs/redesign/plan-44.md`: regulile (formule, exemple cu cifre), migrarea (SQL complet), ecranele (telefon + desktop), teste, riscuri, întrebări numerotate cu recomandare. Commit doar cu planul pe `redesign/44` (din `origin/main`), push și **oprește-te**.
2. După aprobare: implementezi pe `redesign/44`, commit + push pe secțiuni, **fără merge în `main`**.
3. Raport `docs/redesign/raport-44.md` cu capturi (telefon 360, desktop 1440 × 900).

## §1 Producția estimată pe parcelă și sezon

- Pe fișa parcelei, pe sezon: „Cât estimezi anul acesta?” — în kg pe plantă **sau** total kg (unul calculează celălalt din numărul de plante). La parcelele cu două recolte, pe lăstari (an 2 / an 1), opțional.
- **Propunerea** (afișată ca sugestie, nu salvată): kg/plantă de anul trecut pe aceeași parcelă (și aceeași recoltă) × plantele de acum; fără istoric, nimic propus. Omul confirmă sau scrie altă cifră.
- În sezon: „Recoltat X din ~Y kg (Z %)”, ritmul ultimelor 7 zile și o estimare simplă „la ritmul ăsta, încă ~N kg” (spune formula; fără promisiuni). Locuri: fișa parcelei, Acasă în sezon (un rând, doar dacă există estimare), Recoltări (sus, pe cultură), Rapoarte.
- Stocare: pe `configurari_parcela_sezon` (există, pe parcelă și an) sau tabel nou, spune în plan; coloane opționale. Fără migrare: ascuns, prin `schema-features`.
- Drepturi: citește cine vede parcela; scrie proprietarul și operatorul cu „Scrie” pe Parcele (verifică cheia modulului în `access.ts`).

## §2 Profitul pe parcelă, pe ani

- Tabelul „Pe parcele” pe **mai mulți ani** (fiecare an calendaristic cu date): kg, kg/plantă, venit estimat, cules, tratamente, alte directe, rezultat; plus rândul „Comune”. Pe fișa parcelei: caseta „Anii” (aceleași cifre pentru parcela ei, cu tendința).
- **Mai puține „Comune”:** cheltuiala și investiția pot primi opțional parcela (`investitii.parcela_id` există; pe `cheltuieli_diverse` coloană nouă, opțională). În formular: „Pe parcelă (opțional)”, restrâns. Ce are parcelă intră la directele ei.
- **Împărțirea comunelor:** comutator vizibil „Împarte comunele după: nu / suprafață / plante”, implicit „nu”; când e pornit, coloana se numește „Comune împărțite (după …)” și regula apare sub tabel. Nimic împărțit fără comutator.
- Venitul rămâne estimat (vânzările nu au parcelă); păstrează `REGULA_PROFIT_PARCELA` actualizată. Materialul săditor: aceeași regulă ca Raportul anual (neinclus).
- Raportul anual (`/rapoarte/anual`) primește secțiunea „Pe parcele” și în PDF.
- Logica pură în `src/lib/rapoarte/` (extinzi `profit-parcela.ts`, nu faci o copie), testată: ani fără recoltări, parcelă desființată în an, cheltuială cu parcelă, împărțire după suprafață / plante, parcelă fără plante.

## §3 Ecranele

- **Telefon:** fișa parcelei (rândul estimării + caseta „Anii”), Acasă, Recoltări, Rapoarte pe kitul de telefon, ținte 48 / 56 px, foile prin `BottomSheet` / `StepForm` (regulile din `CLAUDE.md`).
- **Desktop:** fișa parcelei pe forma tabelară din 39 (`GrilaDetalii` + `CasetaFisa` + `TabelMic`), Rapoarte pe tablou; testul de densitate la 0, `fise-39` trece.

## Teste

- `npm run test:critical:unit`, `lint`, `typecheck`, `check:kit`, `check:brand`, `build`.
- `npm run test:e2e:smoke` complet + rutele / stările noi în densitate și `text-in-chenar`; un smoke nou pe un demo: estimarea pusă pe o parcelă, progresul în Acasă, tabelul pe ani.

## Reguli

- Local și preview folosesc baza de **PRODUCȚIE** (`ilybohhdeplwcrbpblqw`). Scrieri doar în ferme demo noi. **Nu atinge** ferma `99485d6b-f186-49db-a379-bb9a12d34968` (o poți citi, doar SELECT, ca să verifici cifrele pe 2026; în raport).
- Migrări doar aditive; **nu le aplici**. Cifrele de bani rămân doar ale proprietarului; operatorul vede kg și estimarea, nu lei.
- Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, apelarea cronurilor, cheile secrete, pachete noi fără motiv scris în plan.
- Dacă te oprești la limita de utilizare, notează în raport ce e gata și ce rămâne, în ordine.

Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
