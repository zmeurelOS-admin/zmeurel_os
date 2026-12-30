Model: Opus 5.6 · Effort: high · Rulare de noapte, fără nimeni la calculator

# Promptul 53 — De noapte: aplicația pregătită pentru primii cinci fermieri

Caietul Fermei (`caietulfermei.ro`), repo `zmeurelOS-admin/zmeurel_os`, producția = `main`. În câteva săptămâni intră cinci fermieri invitați, apoi oameni veniți din reclamă. Nu toți au zmeură: vor fi solarii, livezi, câmp, ferme mixte. Scopul nopții: un om nou își face contul, notează prima zi de lucru, își vede cifrele și își poate lua datele, fără să se blocheze și fără să-l ajuți.

## Cum lucrezi

- **Execuți direct. Nu aștepți confirmări și nu pui întrebări.** Citești codul, scrii un plan scurt în `docs/redesign/plan-53.md`, îl comiți și continui.
- Branch `redesign/53` din `origin/main`. Commit și push după fiecare secțiune. Fără merge, fără PR.
- Ordinea secțiunilor e ordinea importanței. Dacă nu ajunge timpul, rămân cele de la coadă. O secțiune începută se termină sau se scoate din branch: nimic pe jumătate.
- Ce te blochează: cel mult trei încercări, apoi notezi și treci mai departe.
- O hotărâre care ține de Andrei (cum arată ceva important, bani, ce vede operatorul, ștergeri): alegi varianta care schimbă cel mai puțin și o scrii în raport la „De hotărât”.
- Fără module noi, fără refaceri de ecrane, fără pachete noi. Asociația e pe pauză: nu adaugi nimic pentru ea. AI-ul rămâne doar pentru `FERME_AI`.
- Respecți kitul, `kitText`, regulile din `CLAUDE.md`. Texte în română simplă, cu diacritice. Telefonul e primul.
- Citește întâi: `CLAUDE.md`, `docs/redesign/raport-50.md`, `raport-52.md`, `e2e/smoke/lansare-50.spec.ts`, `e2e/smoke/demo.ts`.

## Siguranța

- Serverul local folosește **baza de producție**. Scrii doar în demo-uri noi și în conturile de probă de mai jos.
- Conturi de probă: **cel mult trei în toată noaptea**, făcute de testele Playwright, doar pe `localhost`, `lansare53-<timp>@example.test`, parolă la întâmplare care nu se scrie nicăieri, ferma „Ferma de probă 53”. Nu faci conturi pe `caietulfermei.ro`. Nu le ștergi.
- Restul stărilor (fermă goală, multe rânduri, erori, internet căzut) se probează prin răspunsuri simulate în browser sau în teste unitare, nu prin scrieri.
- Migrările: doar aditive, scrise în `supabase/migrations/` și marcate „NEAPLICATĂ la scriere”, probate în PGlite, **neaplicate**. Aplicația merge și fără ele. `docs/redesign/ci/reluare-migrari.mjs` trebuie să treacă în continuare.
- Nu comiți `public/sw.js`, nu folosești `git commit -a` sau `git add -A`, nu citești `.env*`, nu cauți chei, nu atingi `.claude/settings.json`, nu apelezi cronurile, nu trimiți emailuri sau notificări unor oameni reali.
- Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.

---

## §1 Cifre greșite la multe rânduri

Supabase întoarce cel mult 1.000 de rânduri pe cerere, fără eroare. Ferma Zmeurel are deja 779 de clienți. O listă tăiată înseamnă totaluri greșite fără ca cineva să observe.

- Verifică întâi limita reală (din cod, configurație sau printr-o citire), nu o presupune.
- Găsește toate citirile fără paginare din tabelele care cresc: recoltări, comenzi, vânzări, cheltuieli, clienți, tratamente, mișcări de stoc, capcane, lucrări, butași, notificări, jurnalul de încasări. În browser, pe server, în cronuri și în funcțiile SQL care întorc liste.
- Pentru fiecare: ce ecran o folosește și ce iese greșit când se taie (listă, total, export, notificare). Tabel în raport.
- Repară-le pe cele care dau **totaluri, rapoarte, registru, exporturi, stoc sau bani**: citire pe pagini, cu ordine stabilă (o coloană unică la urmă), printr-un singur ajutor comun, testat. Listele lungi rămân rapide: nu încărca tot istoricul acolo unde ajunge sezonul.
- Teste cu 1.001 și 2.500 de rânduri simulate: totalul e cel corect.

## §2 „Datele sunt ale tale”: ferma întreagă în Excel

Prima pagină, întrebările și Termenii promit că datele se exportă oricând în Excel. Azi, în Setări → Cont, există un fișier JSON și șase CSV-uri brute, fără parcele, tratamente, culegători, investiții și altele.

- Un buton principal, **„Descarcă ferma în Excel”**: un singur `.xlsx`, făcut în browser cu `xlsx`, deja în proiect.
- O foaie pe subiect: Parcele, Recoltări, Culegători, Clienți, Comenzi, Vânzări, Încasări, Cheltuieli, Investiții, Tratamente (cu produse și doze), Magazie, Capcane, Analize, Lucrări, Stoc (ajustări și pierderi), Butași dacă există. Foile goale lipsesc. Prima foaie, „Despre”: ferma, data, ce conține.
- Titluri în română, fără coloane tehnice; numele în loc de id-uri (parcela, clientul, culegătorul); datele ca dată, sumele și kilogramele ca numere.
- Folosește citirea pe pagini din §1. Arată progresul. O foaie care pică nu le pierde pe celelalte: omul vede ce lipsește.
- Doar proprietarul. Nu ocoli RLS și nu folosi service role.
- Un text care începe cu `=`, `+`, `-` sau `@` nu trebuie să ajungă formulă. Verifică și CSV-urile existente.
- JSON-ul rămâne, sub „Alte formate”. Verifică `GDPR_TABLES`: ce tabele ale fermei, adăugate între timp, lipsesc; completează lista.
- Teste: conținutul foilor, numele în loc de id, zero rânduri, 2.500 de rânduri, diacritice. Un smoke descarcă fișierul dintr-un demo și îl deschide.

## §3 Prima zi a unui fermier nou

Testul cap-coadă cerut la promptul 50 nu există. Scrie-l, apoi repară ce descoperă.

- **Drumul**, la 360 × 780, pe build local, cu `MASURARE_LOCAL=1`: linkul din reclamă (`utm_campaign=test-53`) → cont nou → numele fermei → prima parcelă → un culegător → o recoltare → un client și o comandă → livrată cu plată → o cheltuială → Rapoarte → ieșit → intrat din nou, datele sunt acolo. Rulează doar cu `LANSARE_CONT_NOU=1`.
- Numără atingerile și ecranele până la prima recoltare salvată. Notează fiecare loc unde omul trebuie să ghicească, se întoarce sau vede un ecran gol fără explicație.
- **Ferma goală**: deschide toate ecranele din meniu fără date. Fiecare spune ce e aici și ce să faci întâi, cu un buton care duce acolo. Fără cifre „0” care par erori, grafice goale, schelete care nu se termină sau „undefined”.
- **O singură parcelă, fără zmeură**: solar cu roșii, livadă cu meri, câmp cu grâu. Nimic nu vorbește despre zmeură, lăstari, butași sau soiurile lui Andrei. Unitățile și întrebările au sens; stadiile lipsă nu blochează.
- Repari tot ce se poate cu schimbări mici de text, ordine, butoane sau stare goală. Ce cere un ecran nou intră în raport, cu propunerea ta.

## §4 Numele culturilor

- Pe cardul parcelei, „Mure” apare „Mur” și „Afine” apare „Afin”, și la fermele reale (`CULTURA_ALIASES`, `src/lib/parcele/parcel-form-options.ts`). Omul trebuie să vadă ce a scris sau numele obișnuit al culturii: Zmeură, Mure, Afine, Căpșuni, Coacăze, Agrișe, Mere, Pere, Prune, Cireșe, Vișine, Caise, Piersici, Nuci, Alune.
- Același nume peste tot: parcele, stoc, comenzi, rapoarte, plan, export. Cheile interne și potrivirea formelor vechi („Mur”, „Zmeure Delniwa”) rămân recunoscute; nu modifici nimic în bază.
- Atenție la ce folosește textul drept cheie: soiurile propuse, stadiile, grupul biologic, prețurile, produsul culturii. Teste pentru fiecare cultură din formular, în toate aceste locuri.
- După reparație, demo-ul poate scrie din nou „Mure” și „Afine”.

## §5 Când ceva nu merge

- Toate mesajele de eroare pe care le poate vedea omul: în română, cu diacritice, spun ce s-a întâmplat și ce să facă. Exemple găsite: „Parola trebuie sa aiba minimum 8 caractere.”; la contul nou, mesajul brut în engleză al Supabase ajunge pe ecran (`SIGNUP_FAILED` în `src/app/api/auth/beta-signup/route.ts`).
- În aceeași rută, la eroare, emailul omului pleacă spre monitorizare (`extra: { email }`). Scoate-l. Caută în tot codul alte emailuri, telefoane, nume sau tokenuri trimise în jurnale ori la Sentry.
- **Fără internet și internet slab**, la recoltare, comandă, cheltuială și tratament: ce s-a scris rămâne, mesajul e clar, „Salvează” apăsat din nou nu dublează. Probează și răspunsul pierdut: serverul a salvat, telefonul n-a aflat.
- Dublă apăsare rapidă pe „Salvează”, sesiune expirată în mijlocul formularului, „înapoi” cu ceva nesalvat.
- „Am uitat parola”, cu răspunsuri simulate: email greșit, link folosit, link expirat, parola prea scurtă, ecranul de după schimbare. Nu trimiți emailuri.

## §6 Limita la conturile noi

`/api/auth/beta-signup` creează conturi cu emailul deja confirmat și se apără doar cu un contor ținut în memorie, pe care codul însuși îl declară nefolositor pe Vercel.

- Limită ținută în bază, ca la măsurarea din promptul 50 (vezi întâi ce există și refolosește): migrare aditivă, funcție doar pentru `service_role`, adresa IP doar ca amprentă care nu se poate întoarce, rânduri vechi curățate de `curata_masurarea()` sau de un pas separat din același cron.
- Pragurile trebuie să lase în pace oamenii din aceeași rețea mobilă, care pot împărți un IP. Propune cifrele și explică-le în raport.
- Fără migrare sau dacă verificarea pică, omul își poate face cont în continuare, iar eroarea se raportează.
- Dacă se păstrează o dată nouă, o scrii în Confidențialitate, cu termenul ei. Fără bandă, fereastră sau întrebare pentru om.
- Vezi și celelalte rute deschise fără cont (demo, invitații, măsurare, erori): cine le poate chema de o mie de ori și ce strică. Tabel în raport; repari doar ce e simplu.

## §7 Mărunțișuri din rapoarte

- Migrare care aduce repo-ul la regulile din producție pentru `shop_products` și `shop_notify_requests` (tabelul din `raport-52.md`). În producție nu trebuie să schimbe nimic; probează ambele cazuri în PGlite.
- `estimeazaCules` (`src/lib/analize/cules.ts`): în ultimele zile din decembrie nu vede un cules din primele zile ale lui ianuarie. Repari, cu teste la 30 decembrie, 31 decembrie și 1 ianuarie. Caută același tip de greșeală la trecerea dintre ani în restul calculelor: sezon, „azi / mâine”, „acum un an”, rapoarte, cheltuieli recurente, planul pe anul următor.
- `AI Chat Gate` pică pe GitHub de la promptul 45 (14 decembrie): 8 teste din `test:critical:integration`. Găsește cauza (probabil accesul doar pentru `FERME_AI`) și repară testele, fără să slăbești regula de acces.

## §8 Lizibilitate (doar dacă rămâne timp)

- La 320 px și cu textul telefonului mărit la 130%, pe drumul din §3: nimic tăiat, suprapus sau ascuns sub bara de jos ori sub tastatură.
- Etichete pentru cititorul de ecran și contrast pe aceleași ecrane, zi și noapte.

---

## La final

1. `npm run check:critical`, `npm run check:kit`, `npm run build`, apoi `npm run test:e2e:smoke` întreg pe build-ul final. Ce pică se rulează din nou separat; scrii exact ce a trecut, ce s-a sărit și ce a picat. Nu slăbi și nu șterge un test ca să treacă.
2. Recitești tot diff-ul ca un străin: fișiere rămase, texte fără diacritice, cod mort, date personale.
3. `docs/redesign/raport-53.md`, care începe cu o pagină scurtă pentru Andrei, citită de pe telefon: ce s-a schimbat pentru fermier; ce n-a mers; „De hotărât” (cel mult șase, fiecare cu recomandarea ta); migrările de aplicat, în ordine. Abia apoi detaliile, pe secțiuni, cu commit-urile.
4. Commit, push și te oprești. Fără merge, fără migrări aplicate. Ultimul mesaj: cel mult 15 rânduri, cu ce e gata, ce nu și ce trebuie hotărât.
