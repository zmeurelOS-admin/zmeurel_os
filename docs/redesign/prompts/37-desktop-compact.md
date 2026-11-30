Model: Opus 5.5 · Effort: high

# Prompt 37 — desktopul gândit pentru desktop (densitate compactă) + sezonul butașilor + „Încasează”

## Context

Caietul Fermei (`caietulfermei.ro`). Producția = `main` (`61a7cf8`, promptul 36). Citește `CLAUDE.md`, `docs/redesign/` (kitul, `tokens.md`, `raport-35-desktop.md`, `raport-36.md`).

Andrei a testat desktopul (35 + 36) pe ferma lui, la ~1900 × 1080 și 1440 × 900: **„nu văd totul dintr-o singură privire, trebuie să tot dau în jos”**. Cauza: desktopul folosește componentele și mărimile de telefon (text 17 px, butoane 48–56 px, plăci de 100 px, padding mare, fiecare control pe rândul lui), doar așezate pe două coloane. Andrei vrea ca **toată interfața de desktop să fie gândită pentru desktop, nu adaptată de pe telefon**.

**Prototipul aprobat:** `docs/redesign/mockups/desktop-compact-prototip.html` (Material săditor și Comenzi; deschide-l la 1440 × 900). Aceasta e ținta pentru **toate** ecranele de desktop. Andrei a aprobat: mărimile din prototip, rândul „Din sezonul trecut”, aceeași densitate peste tot.

**Telefonul (sub 1024 px) nu se schimbă.** Nicio componentă de telefon nu își schimbă aspectul sau DOM-ul.

## Fluxul (obligatoriu)

1. **Întâi planul** în `docs/redesign/plan-37.md`: pe fiecare secțiune ce faci, fișiere, componente noi / înlocuite, date, migrări (SQL complet, doar dacă e nevoie), teste, riscuri; **lista tuturor ecranelor de desktop** cu ce primește fiecare; la final **întrebări numerotate, fiecare cu recomandarea ta**. Commit doar cu planul pe `redesign/37` (din `origin/main`), push și **oprește-te**.
2. După aprobare: implementezi pe același branch, commit + push după fiecare secțiune, **fără merge în `main`**.
3. La final: raport `docs/redesign/raport-37.md` (pe secțiuni, commit-uri, teste, ce n-ai putut testa, capturi la 1440 × 900 și 1920 × 1080 pentru **fiecare** ecran de desktop + 360 px ca dovadă pentru telefon, zi și noapte la 3 ecrane).

## §1 Sistemul de desktop (fundația)

- **Densitatea de desktop** ca parte a kitului, nu stiluri scrise de mână în module. Valorile din prototip:
  - text de bază 13,5–14 px, secundar 12,5–13 px, etichete 12 px, titlul paginii 18 px, titlul fișei 20 px, cifrele din antet 15 px;
  - butoane și câmpuri 32 px (acțiunea principală tot 32 px, diferențiată prin culoare), file / segmente 28 px, rânduri de meniu 32 px;
  - rânduri de listă ~56–60 px (nume + o linie de detalii + starea), celule de tabel 7–8 px pe verticală;
  - padding de card / casetă 8–12 px, raze 7–9 px, bordură 1 px; iconițe 15–16 px;
  - bara laterală 216 px.
- Propune în plan mecanismul (ex. tokeni noi `--d-*` în `theme.css` aplicați sub `lg:` / un atribut `data-densitate="desktop"` pe carcasa de desktop) și **componentele de desktop** (cele din 35/36 — `AntetDesktop`, `VedereListaDetaliu`, `TabelDate`, `AntetFisa` — refăcute pe densitatea nouă, plus ce lipsește: `BaraUnelte`, `BandaCifre`, `GrilaDetalii` (cheie–valoare pe 2–3 coloane), `CasetaFisa` (titlu mic + conținut), `TabelMic`, `MeniuActiuni`, `ButonDesktop` / `CampDesktop` dacă `ui/button` + `BigInput` nu se pot face compacte curat).
- Componentele de telefon (`BigInput`, `ListRow`, `StatTile`, `ActionCard`, `Tile`, `Segments` mari etc.) **nu se mai folosesc pe desktop** acolo unde au echivalent de desktop. Fără scalări CSS peste componentele de telefon.
- `check:kit`: regulile de 13 px / 48 px rămân pentru telefon; pentru componentele și clasele de desktop, regulile proprii (minim 12 px text ajutător, 32 px ținte de clic). Documentează în `docs/redesign/tokens.md` (secțiune „Desktop”) și în `CLAUDE.md`.

## §2 Tiparul paginii de desktop (ca în prototip)

- **Antet 52 px:** titlul paginii; comutatoarele paginii (ex. Comenzi · Livrări azi, selectorul de sezon); **banda de cifre** pe o linie (2–4 cifre cu eticheta mică, cifra de bani de încasat în culoarea de avertizare); dreapta: căutarea globală (Ctrl K) și acțiunile principale.
- **Bara de unelte 44–46 px, un singur rând:** filele / filtrele (cu numărul), căutarea în listă, sortarea, filtrele secundare (chip-uri), mesajul de stare (ex. „Din sezonul trecut…”), comutatorul Listă / Tabel. Dacă nu încape la 1280 px, ce e secundar intră într-un meniu „Filtre”, nu pe al doilea rând.
- **Lista + fișa încep imediat sub bara de unelte și umplu restul ferestrei**, fiecare cu derulare proprie; pagina nu derulează. Lista 340–380 px.
- **Fișa:** cap pe o linie (nume, starea, context mic, acțiunile: principala + 3–4 butoane + „⋯”); dedesubt `GrilaDetalii` pe 3 coloane (2 sub 1280 px), apoi casete pe două coloane (tabel mic, istoric, notă, client etc.). **O înregistrare obișnuită încape întreagă la 1440 × 900, fără derulare.**
- **Tabelul** (Listă / Tabel): pe toată înălțimea, rânduri compacte, antet fix, totaluri jos.
- **Panoul de formular** (din 35): pe aceeași densitate (câmpuri 32 px, secțiunile mai strânse), lățime 480 px.

## §3 Toate ecranele de desktop pe tiparul nou

Fiecare ecran care are vedere de desktop (din 35 / 36): Acasă, Comenzi, Livrări, Clienți, Stocuri, Vânzări, Produse, Material săditor, Parcele (+ fișa parcelei), Tratamente (Aplicări, Plan, Capcane, Analize, Magazia, calendarul), Recoltări, Lucrări, Culegători, Bani și rapoarte, Cheltuieli + Investiții, Notificări, Setări (două coloane), Asociația (carcasa), Admin (carcasa). În plan, un tabel: ecran → ce primește (antet, bandă, bară de unelte, listă + fișă / tabel / tablou), ce componente de telefon pleacă de pe desktop.
- **Acasă și Bani** (tablouri): aceeași densitate — cifrele pe o bandă sau plăci joase (≤ 64 px), graficele și listele „De făcut azi” mai strânse; tot tabloul la 1440 × 900 vizibil cu cel mult o derulare scurtă (spune în plan ce încape în primul ecran).

## §4 Material săditor: sezonul butașilor

- **Sezonul de butași = de la intrarea fermei în extrasezon (toamna, după ultima recoltare) până la începutul următorului sezon de fructe** (prima recoltare din anul următor). Fructele și butașii au sezoane opuse. Găsește în cod cum se știe intrarea în extrasezon (cardul „Începem extrasezonul? Da, începem” din Acasă, regula din `lib/sezon.ts` etc.); dacă nu e salvată nicăieri, propune în plan (implicit 1 octombrie dacă nu există altă informație — întrebare).
- Implicit, cifrele (comenzi, butași, de încasat), filele (De livrat, Luna asta, Toate) și Tabelul arată **doar sezonul curent de butași**. Selector în antet: „Sezonul 2026–2027 / 2025–2026 / … / Toate”.
- **Rândul „Din sezonul trecut”** în bara de unelte: apare doar dacă din sezoanele trecute au rămas comenzi nelivrate sau bani neîncasați („Din sezonul trecut: 2 comenzi · 1.250 lei de încasat”, clic → filtrul acela). Când nu rămâne nimic, nu apare (sau „nimic de încasat ✓” discret — recomandă).
- Aceeași regulă de sezon pentru butași oriunde apar: Acasă, Bani și rapoarte, notificări, mementourile de livrare butași.
- Pe telefon: aceleași reguli de calcul (cifrele și filele pe sezonul curent), aspectul nu se schimbă; selectorul de sezon ca rând în pagina de telefon (propune).

## §5 „Încasează” la comanda deja livrată

- Azi încasarea se poate trece doar la „Marchează livrată” (`deliverMutation`, `incasat`); după livrare nu există niciun buton. Adaugă **„Încasează”** în capul fișei cât timp restul > 0 (Material săditor, pe desktop și pe telefon): tot restul sau o sumă parțială, cu data. Propune în plan unde se ține (azi `avans_suma` / `avans_data`; dacă vrei istoric de plăți, migrare aditivă cu tabel de încasări — întrebare cu recomandare).
- Verifică același lucru la Comenzi (fructe) și la Vânzări: dacă o comandă livrată neîncasată nu are cale de încasare, adaug-o (cu acțiunile / RPC-urile existente, ex. `adauga_plata_vanzare`).
- Notă: pe 30.11 au fost trecute manual încasate cele 5 comenzi de butași din februarie–martie 2026 ale fermei Zmeurel (`avans_suma = total_lei`).

## Teste

- **Densitatea:** e2e la 1440 × 900 pe Material săditor, Comenzi, Livrări, Parcele, Tratamente (Aplicări), Vânzări, Cheltuieli, Clienți, Lucrări: fișa primei înregistrări din demo încape fără derulare (`scrollHeight <= clientHeight` pe fișă), primul rând al listei e vizibil, pagina (`document.scrollingElement`) nu derulează. La 1280 × 800 bara de unelte rămâne pe un rând.
- „Text în chenar” (din 34) la 1280, 1440, 1920 pe toate ecranele de desktop.
- Telefonul neatins: smoke (19), `inapoi-foi`, `text-in-chenar` la 360 trec neschimbate; capturile de la 360 identice cu cele din 36.
- Unitare: sezonul de butași (început din extrasezon, fără extrasezon → regula implicită, comandă din ianuarie în sezonul trecut, comandă din noiembrie în cel curent, rândul „Din sezonul trecut”), încasarea parțială / totală (rest, dată), componentele noi de desktop.

## Reguli

- Local și preview folosesc baza de **PRODUCȚIE** (`ilybohhdeplwcrbpblqw`). Scrieri doar în ferme demo. Nu atinge ferma reală `99485d6b-f186-49db-a379-bb9a12d34968`.
- Migrări doar dacă sunt absolut necesare, aditive, în `supabase/migrations/`, **nu le aplica tu**; politici cu `alter policy`; `SECURITY DEFINER` cu `revoke ... from public, anon`. Banii doar la proprietar.
- Tokenii canonici (fără hex, fără `dark:`), zi și noapte, `check:kit` și `check:brand` trec.
- Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, apelarea cronurilor, cheile secrete, pachete noi fără motiv scris în plan.
- Înainte de fiecare push: `npm run test:critical:unit`, `npm run lint`, `npm run typecheck`, `npm run check:kit`, `npm run check:brand`, `npm run build`. La final `npm run test:e2e:smoke` + testele noi.
- Ordinea propusă: §1 → §2 (pe Material săditor și Comenzi, ca în prototip) → §4 → §5 → §3 (restul ecranelor) → teste → raport. Dacă te oprești la limita de utilizare, notează în raport ce e gata și ce rămâne, în ordine.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
