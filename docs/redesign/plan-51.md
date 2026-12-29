# Planul promptului 51 — pagina de extrasezon și actualizarea Next.js

Branch `redesign/51`, din `origin/main` (`314986f`). **Neaprobat încă: niciun rând de cod scris.** După aprobare: commit și
push pe secțiuni, fără merge, fără PR, apoi `docs/redesign/raport-51.md`. Fără migrări.

Ce am verificat: codul, adresele publice (doar GET, 29.12.2026), domeniile din Vercel (doar citire), `npm audit`, notele
Next.js 16.2.4–16.5.3 și actualizarea pachetelor, simulată pe o copie a lui `package-lock.json` din afara proiectului.

## Pe scurt: ce am găsit

1. **`zmeurel.ro` nu ajunge azi la aplicație.** Vercel îl trimite singur (`307`) la `www.zmeurel.ro`, înainte de cod. Ca
   `/` să arate direct pagina, Andrei scoate redirecționarea din Vercel (întrebarea 1).
2. **`app.zmeurel.ro` e mort:** `404 DEPLOYMENT_NOT_FOUND`, domeniul nu e legat de proiect. QR-urile și invitațiile vechi de
   pe el nu merg, deși codul știe să le redirecționeze (întrebarea 2).
3. **Aplicațiile vechi instalate de pe `zmeurel.ro` nu își pot actualiza service worker-ul.** Trebuie unul special (§3).
4. **`zod` 4.6.6 strică tăcut chatul AI** dacă ridic doar versiunea: un câmp lipsă din răspunsul modelului devine eroare.
   Probat pe ambele versiuni; repararea e mică și merge pe amândouă (§4).
5. **Next 16.2.3 are avertizări critice**, inclusiv execuție de cod de la distanță în optimizarea imaginilor și în
   `next/og`. De aceea propun să încep cu §4 (întrebarea 3).

**Ordinea propusă:** §4 → §1 → §2 → §3. Codul din §1–§3 nu va depinde de versiunea nouă, deci commitul pachetelor se poate
anula singur.

---

## §1 Pagina „Revenim în sezon”

**Ce fac**
- `/comanda` devine server component static: poza, „Zmeurel”, titlul, textul, butonul de WhatsApp, telefonul, „Butași de
  zmeură”, subsolul. Textele și mesajele WhatsApp exact ca în mockup. Fără bază, formulare sau JavaScript propriu.
- Poza trece prin `next/image`, cu `sizes` pentru telefon și desktop (originalul are 540 KB).
- Stilurile intră în `comanda.module.css`; rămân doar grosimile de font folosite.
- Numărul de telefon, linkurile WhatsApp și lista hosturilor stau în `magazin.ts`. Numărul de suport al platformei
  (`src/lib/support.ts`) rămâne separat: e alt rol, chiar dacă azi e același număr.
- Metadate noi, fără comenzi și fără „2026”; canonic `https://zmeurel.ro/`.
- Imaginea de distribuire devine un fișier static, `public/shop/og-extrasezon.jpg` (1200 × 630, din aceeași poză).
  Generatorul actual e pe `/comanda/opengraph-image`, care pe `zmeurel.ro` ar pleca pe `caietulfermei.ro`; e și singurul
  loc care folosește `next/og`.
- `src/app/manifest.ts` dă manifestul „Zmeurel” pe toate cele trei hosturi, cu descriere nouă. Păstrează `id: '/'`,
  `start_url: '/'` și `standalone`, ca iconița celor care au magazinul instalat să deschidă pagina nouă.
- `src/app/comanda/manifest.ts` se șterge: răspunde deja 404 în producție.
- Invitația de instalare se scoate din layout.

**Cine are magazinul vechi**

| Situația | Ce se întâmplă |
|---|---|
| Deschide normal | Service worker-ul vechi cere întâi rețeaua: primește pagina nouă |
| Net slab (peste 3 s) sau fără net | Poate vedea o dată pagina veche din memorie; când se instalează worker-ul nou (§3), memoria se golește și pagina se reîncarcă |
| Are magazinul instalat | Iconița deschide `/`, deci pagina nouă |
| A lăsat fila deschisă | Vede magazinul vechi până reîncarcă; comanda nu mai poate pleca (404) |

**Cum verific:** într-un Chromium local, cu HTTPS local, instalez worker-ul din build-ul vechi, trec pe build-ul nou și
verific pagina, memoria golită și reîncărcarea, inclusiv cu rețea lentă. Controlul paginii de către worker a fost nesigur în
Playwright pe Windows (`docs/PWA-TESTING.md`); dacă nu iese, o spun în raport și las pașii pentru telefon.

**Fișiere**
- Modificate: `src/app/comanda/{page,layout}.tsx`, `comanda.module.css`, `magazin.ts`, `src/app/manifest.ts`.
- Noi: `public/shop/og-extrasezon.jpg`, `src/app/comanda/__tests__/pagina.test.tsx`.
- Șterse: `src/app/comanda/manifest.ts`, `src/app/comanda/opengraph-image.tsx`.

---

## §2 Retragerea magazinului vechi

**Se șterg**

| Fișierul | Cine îl importă azi |
|---|---|
| `comanda/ShopClient.tsx` | `comanda/page.tsx` și testele lui |
| `comanda/components/*` (4) | `ShopClient` și testele lui |
| `comanda/__tests__/*` (5) | nimeni |
| `api/shop/b2c/order` + testul | chemat doar de `ShopClient` |
| `api/shop/b2c/customer` (+ `last-order`, `source`) + testele | chemate doar de `ShopClient` |
| `api/shop/b2c/check-recent-order` + testul | chemat doar de `ShopClient` |
| `api/shop/b2c/interest` + testul | nimeni |
| `api/shop/b2c/notify/route.ts` (POST) | nimeni |
| `api/shop/campaign/[slug]` + testul | chemat doar de `ShopClient` |
| `lib/shop/campaign-mock.ts`, `useNotificationPrompt.ts`, `pricing.ts` + testele | doar fișiere din lista asta |
| `lib/shop/b2c-customers.ts` | doar rutele retrase |
| `components/shop/ShopNotifPrompt.tsx` | `ShopClient` |
| `components/pwa/PWAInstallPrompt.tsx`, `PWAInstallPromptMount.tsx`, `lib/pwa/public-install-paths.ts` | layout-ul magazinului și unul pe altul |

**Rămân, pentru că le folosește și altcineva**

| Fișierul | Cine îl mai folosește |
|---|---|
| `lib/shop/phone.ts` | Comenzi, „Din mesaj”, `b2c/orders/[id]` |
| `lib/shop/delivery-zones.ts` | `comenzi/unified-orders.ts`, `b2c-order-helpers.ts` |
| `lib/shop/b2c-order-helpers.ts` | Comenzi, livratorul, `b2c/orders/[id]` |
| `lib/shop/clienti-sync.ts` | `b2c/orders/[id]` |
| `lib/shop/customer-labels.ts` | Clienți magazin, Analytics magazin |
| `lib/api/public-write-guard.ts` | `/api/shop/order`, confirmarea ștergerilor |
| `components/ui/*` | alte ecrane; `ui/progress` rămâne fără folosire, dar e componentă generală |

Neatinse: tot ce enumeră promptul (`/api/shop/order`, `/magazin/[tenantId]`, `/api/shop/b2c/orders/**`,
`/api/shop/b2c/notify/[id]`, ecranele, tabelele, funcțiile SQL, politicile).

**Curățenie legată**
- `next.config.js`: regula pentru `/api/shop/campaign/`.
- `scripts/check-brand-reguli.mjs`, `scripts/kit-rules.mjs`, `scripts/__tests__/check-brand.test.ts`, comentariul din
  `src/lib/storage/chei.ts`, animațiile `.pwa-enter` / `.pwa-exit` din `globals.css`.
- `CLAUDE.md` și secțiunea „Shop public /comanda” din `AGENTS.md`.
- Pozele folosite doar de magazinul vechi (întrebarea 4).
- `SHOP_TENANT_ID` nu mai e citit de nimic. Andrei o poate scoate din Vercel după publicare. Rândul din
  `.env.local.example` îl las: nu umblu la `.env*`.

**Test nou:** `src/app/api/shop/__tests__/rute-retrase.test.ts` (intră în lista critică): fișierele rutelor retrase nu există,
`/api/shop/order`, `b2c/orders/**` și `b2c/notify/[id]` există, iar nimic din `src/` nu mai cheamă adresele retrase.

---

## §3 `zmeurel.ro`

**Adresele, după schimbare**

| Hostul | `/` | Restul |
|---|---|---|
| `zmeurel.ro`, `www.zmeurel.ro` | pagina, `200`, cu sau fără flag | cu flag: `308` pe `caietulfermei.ro`; fără: ca azi |
| `comanda.zmeurel.ro` | pagina, `200`, niciodată redirecționare | ca azi |
| `app.zmeurel.ro` | cu flag: `308` pe `caietulfermei.ro` | la fel |

- `destinatieRedirect` întoarce `null` pentru `/` pe `zmeurel.ro` și `www`; `URL_MAGAZIN` dispare. `proxy()` rescrie intern
  `/` la `/comanda` pentru cele trei hosturi, pe drumul folosit azi de `comanda.zmeurel.ro`, fără sesiune.
- **Bucla:** `308`-ul vechi pleacă la `comanda.zmeurel.ro`, care răspunde `200` și nu trimite nicăieri. Răspunsul vechi avea și
  `max-age=0, must-revalidate`, deci browserele îl reverifică de regulă.

**Fișierele paginii pe `www.zmeurel.ro`** (verificat în producție)
- Nu trec prin `proxy()` și răspund `200`: poza, `/_next/image`, `sw.js`, manifestul, scriptul de statistici. La fel
  `/_next/static` (cu fonturile), iconițele și `favicon.ico`, după `matcher`.
- Pleacă pe `caietulfermei.ro`: `/comanda/opengraph-image`, `/fonts/*.ttf`, `/robots.txt`. Pagina nouă nu are nevoie de ele.
- Deci `matcher` rămâne neschimbat; un test îl fixează pe adresele de care are nevoie pagina.

**Service worker-ul rămas pe hosturile vechi**

Azi e blocat. Pe `zmeurel.ro`, `/sw.js` e în spatele redirecționării Vercel, iar browserele refuză asta. Pe `www`, cel nou se
descarcă, dar cere la instalare `/offline`, care pleacă pe alt domeniu; după cod, instalarea eșuează.

- Fișier nou, `public/sw-retras.js`: fără `fetch` (nu mai poate arăta nimic din memorie), golește memoria veche, preia
  paginile deschise și **păstrează notificările** (`push-handlers.js`). Nu cere nimic la instalare, deci nu are ce eșua.
- `next.config.js`: pe cele trei hosturi, `/sw.js` întoarce acest fișier (`rewrites.beforeFiles`, după host).
  `caietulfermei.ro` păstrează worker-ul lui.
- `ServiceWorkerRegister` nu mai înregistrează nimic pe cele trei hosturi pentru vizitatorii noi.

**Cine are platforma instalată de pe `zmeurel.ro`**
- Iconițele de după 29.03.2026 pornesc pe `/dashboard` sau `/start` și ajung prin `308` pe `caietulfermei.ro`, de regulă cu bara
  browserului sus. Cele mai vechi pornesc pe `/` și vor arăta „Revenim în sezon”.
- Notificările vin în continuare; atinse, deschid `caietulfermei.ro`.
- Fermierii trebuie să instaleze din nou de pe `caietulfermei.ro`. Nu pun mesajul ăsta pe pagina pentru clienți.

**Teste**
- `redirect-domeniu.test.ts` (adaptat) și `src/lib/__tests__/proxy-domenii.test.ts` (nou): toate hosturile × `/`, o cale veche cu
  query, un fișier static (prin `matcher`), o rută de cron, flagul pornit și oprit; `/` nu cheamă baza.
- `src/lib/pwa/__tests__/sw-retras.test.ts` (nou): fără `fetch`, golește memoria, păstrează notificările; hosturile din
  `next.config.js` sunt cele din `magazin.ts`.

**Fișiere:** `src/lib/redirect-domeniu.ts`, `src/proxy.ts`, `next.config.js`, `src/components/app/ServiceWorkerRegister.tsx`,
`public/sw-retras.js`, testele de mai sus.

---

## §4 Next.js și pachetele

**Versiunile**

| Pachetul | Acum | Nou | De ce |
|---|---|---|---|
| `next`, `eslint-config-next` | 16.2.3 / 16.1.6 | 16.5.3 | ultima stabilă; 16.5.2 aduce și ea reparații de securitate |
| `sharp` | 0.34.5 | 0.35.6 | avertizările se închid la 0.35.5, dar Next cere `^0.35.6`; așa rămâne o singură copie |
| `zod` | ^4.3.6 | ^4.6.6 | prima versiune fără avertizare; `npm` instalează acum 4.6.7 |

Apoi `npm audit fix`, fără `--force`.

**`npm audit --omit=dev`, simulat:** 36 (2 critice, 17 mari) → **17 (0 critice, 7 mari)**. Ce rămâne:
- `ai` / `@ai-sdk/*`, `jsondiffpatch`: cer versiune majoră, exclusă de prompt;
- `next-pwa` → `workbox` → `serialize-javascript`: rulează doar la build, iar înlocuirea e exclusă de prompt;
- lanțul `googleapis-common` și `brace-expansion`: `audit fix` nu le-a putut ridica; le verific la implementare.

**Ce atinge proiectul între 16.2 și 16.5**

| Zona | Ce se schimbă | Ce fac |
|---|---|---|
| `src/proxy.ts` | Reparații pentru ocolirea proxy-ului și potrivirea rutelor; convenția rămâne | Testele proxy-ului, smoke cu operator |
| `build --webpack` | Rămâne suportat; noutățile mari sunt pentru Turbopack | Build întreg; verific că `sw.js` se generează |
| `next/image` | Reparații critice; imaginile interne cu eroare sunt refuzate | Verific prima pagină, `/comanda`, `/magazin` |
| Fonturi | Date noi pentru Google Fonts | Compar capturile |
| Cache | Cache Components rămâne opțional; proiectul nu folosește `use cache` sau `revalidate*` | Nimic |
| Antete | Verificarea cererilor RSC e pornită implicit | Navigarea în smoke, consola fără erori CSP |
| `next dev` | **Scrie singur în `AGENTS.md`** | Opresc cu `agentRules: false`, `experimental.agentUpgrade: false` (întrebarea 5) |
| ESLint | `react-hooks` 7.0.1 → 7.1.1, posibil reguli mai stricte | Repar ce apare, în commit separat; nu opresc reguli fără să o spun |

- **`sharp` 0.35:** cere Node ≥ 20.9 (avem 22) și scoate opțiuni pe care nu le folosim. E folosit direct doar la pozele
  Asociației și în două scripturi.
- **`zod`:** în `src/app/api/chat/contract-helpers.ts`, `z.union([…, z.undefined()])` devine `.nullish()`. Probat: același rezultat
  pe 4.3.6 și 4.6.6. `src/__tests__/ai-chat-contract.test.ts` intră în lista critică, cu un caz pentru câmpul lipsă.
- `react` rămâne 19.2.3: Next 16.5 îl acceptă.

**Commiturile:** (a) `zod` în chat și ce cere ESLint, compatibile cu ambele versiuni; (b) **doar** `package.json` și
`package-lock.json`; (c) opțiunile noi din `next.config.js`. Anularea pachetelor = revert la (c), apoi la (b).

---

## Testele

- Înainte de fiecare push: `test:critical:unit`, `check:critical`, `check:kit`, `build`. `public/sw.js` nu se comite.
- **Smoke nou**, `e2e/smoke/extrasezon-51.spec.ts`: titlul și linkul WhatsApp exact, zero cereri la `/api/shop/`, fără derulare
  orizontală la 360 px, imaginea încărcată; `Host: zmeurel.ro`, `www` și `comanda` la `/` → `200`; rutele retrase → `404`; `/sw.js`
  diferit pe hosturile vechi.
- `asociatie-pauza-47.spec.ts`: după citire, verificările pe `/comanda` ar trebui să treacă neschimbate; ajustez doar
  descrierea. Ating mai mult numai dacă pică.
- La final, `test:e2e:smoke` întreg (scrie doar în demo-ul lui) și capturi la 360 și 1440 px, lângă mockup.

**Ce nu pot testa:** domeniile reale înainte de publicare, telefoanele cu aplicația deja instalată, chatul cu modelul real.

## Riscuri

| Riscul | Cum îl țin sub control |
|---|---|
| Next.js schimbă ceva în toată aplicația | Commit separat, primul; smoke întreg; anulare separată |
| `next-pwa` e vechi și nu mai e întreținut | Verific `sw.js` generat; dacă nu merge pe 16.5, mă opresc și întreb |
| `package-lock.json` făcut pe Windows fără pachetele de Linux | În simulare sunt prezente (`sharp`, `swc`); reverific înainte de push |
| Worker-ul special ajunge pe `caietulfermei.ro` | Regula cere hostul exact; test și smoke pe ambele |
| Un client cu magazinul deschis chiar la publicare | Comanda dă eroare, nu se pierde pe tăcute; sezonul e încheiat |

## Ce face Andrei, în ordine

1. Publică branch-ul, când e gata.
2. În Vercel → Domains, la `zmeurel.ro`: scoate redirecționarea spre `www`. `www.zmeurel.ro` rămâne tot fără redirecționare.
3. Lasă `REDIRECT_OLD_DOMAIN=1`. Nu e nevoie de nicio variabilă nouă.

## Întrebări

1. **Scoți în Vercel redirecționarea `zmeurel.ro` → `www`, după publicare?** Recomand **da**, cu ambele adrese servite direct.
   Dacă doar o inversezi (`www` → `zmeurel.ro`), aplicațiile instalate de pe `www` rămân cu worker-ul vechi. Fără pasul ăsta,
   `zmeurel.ro` ajunge la pagină prin `www`, iar adresa canonică indică spre o redirecționare.
2. **Legăm `app.zmeurel.ro` de proiect?** Recomand **da**, dacă ai dat vreodată linkuri sau QR-uri cu el: îl adaugi în Vercel, iar
   codul existent face restul. Dacă nu l-ai folosit, îl lăsăm așa.
3. **Încep cu §4 și îl publici separat, înaintea paginii?** Recomand **da**: avertizările critice privesc versiunea din producție,
   iar pagina poate aștepta câteva zile. Ordinea commiturilor permite și publicarea împreună.
4. **Șterg pozele folosite doar de magazinul vechi** (`shop-hero`, `shop-hero-zmeura`, `shop-afine`, `shop-mure`, `shop-zmeura`,
   `shop/icons/icon.svg`)? Recomand **da**: rămân în git pentru magazinul din 2027. `shop-ferma.jpg` și `shop-icon-*` rămân.
5. **Opresc scrierea automată a lui Next în `AGENTS.md`?** Recomand **da**: altfel fiecare `npm run dev` modifică un fișier urmărit
   de git.

Nimic scris la ferma `99485d6b-f186-49db-a379-bb9a12d34968`.
