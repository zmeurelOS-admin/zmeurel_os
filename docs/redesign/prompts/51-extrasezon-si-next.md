Model: Opus 5.5 · Effort: high (planul) → Sonnet 5.5 · medium (implementarea, după aprobare) · Sesiune: NOUĂ

# Promptul 51 — magazinul în extrasezon, `zmeurel.ro` și actualizarea Next.js

## Context

Caietul Fermei (`caietulfermei.ro`). Repo `zmeurelOS-admin/zmeurel_os`, producția = `main`. Citește întâi `CLAUDE.md`. Asociația e pe pauză (promptul 47): nu adăuga nimic pentru ea.

Sezonul de fructe 2026 s-a încheiat. Magazinul de pe `comanda.zmeurel.ro` (`src/app/comanda/`) se retrage definitiv: pentru sezonul 2027 Andrei face un magazin nou, separat. Până atunci, `zmeurel.ro` și `comanda.zmeurel.ro` arată o pagină „Revenim în sezon”. **Comenzile, clienții și toate tabelele magazinului rămân neatinse în bază.**

Pagina aprobată de Andrei: `docs/redesign/mockups/revenim-in-sezon.html`.

## Fluxul (obligatoriu)

1. **Întâi planul**, în `docs/redesign/plan-51.md`, pe branch-ul `redesign/51` din `origin/main`; commit, push și te oprești. Pe secțiuni: ce faci, fișierele modificate, noi și șterse, testele, riscurile. La final întrebări numerotate, fiecare cu recomandarea ta. Nu scrii cod până la aprobare.
2. După aprobare: implementezi pe `redesign/51`, commit și push pe secțiuni, **fără merge, fără PR**.
3. Raportul `docs/redesign/raport-51.md`: ce s-a făcut, commituri, teste, ce n-ai putut testa, capturi la 360 px și 1440 px.

## Secțiuni

### §1 Pagina „Revenim în sezon”
- `/comanda` devine pagina din mockup: poza `shop-ferma.jpg` (optimizată), titlul, textul, butonul de WhatsApp cu mesajul gata scris, telefonul, rândul „Butași de zmeură”, subsolul. Textele exact ca în mockup. Server component, fără citiri din bază, fără formulare, fără date cerute.
- Fonturile, culorile și numele rămân ale magazinului (Fraunces, Hanken Grotesk, `comanda.module.css`, `magazin.ts`). Numărul de telefon stă într-un singur loc.
- Metadatele, imaginea de distribuire și manifestul nu mai vorbesc de comenzi sau de „recolta 2026”. Invitația de instalare nu mai apare pe pagina asta.
- Cine are magazinul vechi deschis, instalat sau ținut minte de service worker primește pagina nouă. Spune în plan cum verifici.

### §2 Retragerea magazinului vechi
- Interfața veche (`ShopClient.tsx`, `components/`, testele lor) și rutele publice pe care le folosea doar ea se șterg: `/api/shop/b2c/customer` (cu `last-order` și `source`), `/api/shop/b2c/order`, `/api/shop/b2c/check-recent-order`, `/api/shop/b2c/interest`, `/api/shop/b2c/notify` (POST), `/api/shop/campaign/[slug]`. După publicare răspund 404. Cum rămâne istoricul în git, nu păstra copii.
- **Nu se ating:** `/api/shop/order` și `/magazin/[tenantId]` (magazinul fermelor din platformă), rutele cu autentificare `/api/shop/b2c/orders/**` și `/api/shop/b2c/notify/[id]`, ecranele din aplicație care citesc comenzile magazinului, tabelele, funcțiile SQL, politicile.
- Înainte de orice ștergere, arată în plan cine importă fiecare fișier. Un ajutor comun folosit și în altă parte rămâne. Curăță și regula din `next.config.js` pentru `/api/shop/campaign/`.
- Un test arată că rutele retrase nu mai există și că `/api/shop/order` există.

### §3 `zmeurel.ro`
- Azi `/` de pe `zmeurel.ro` și `www.zmeurel.ro` pleacă cu `308` la `comanda.zmeurel.ro` (`src/lib/redirect-domeniu.ts`). De acum, `/` de pe ele **arată direct pagina**, fără redirecționare. Restul adreselor vechi merg în continuare cu `308` pe `caietulfermei.ro`.
- `comanda.zmeurel.ro` arată aceeași pagină, **fără să trimită la `zmeurel.ro`**: browserele care au ținut minte vechiul `308` ar intra în buclă. Adresa canonică e `https://zmeurel.ro/`.
- Pagina are nevoie pe `zmeurel.ro` și de fișierele ei (`/_next/*`, poza, fonturile, iconițele, manifestul). Verifică ce face `proxy()` cu ele pe hosturile vechi: nu trebuie să plece pe `caietulfermei.ro`.
- Service worker-ul platformei, rămas din vremea când aplicația era pe `zmeurel.ro`, nu are voie să arate acolo ecranul vechi. Spune în plan ce se întâmplă pentru cine o are instalată de pe `zmeurel.ro`.
- Teste unitare pentru `destinatieRedirect` și `proxy()`: toate hosturile, `/`, o cale veche, un fișier static, o rută de cron, flagul pornit și oprit.

### §4 Next.js și pachetele
- `next` de la 16.2.3 la ultima versiune stabilă 16.5.x (la scriere, 16.5.3), cu `eslint-config-next` la aceeași versiune.
- `sharp` și `zod` la cele mai mici versiuni care închid avertizările din `npm audit`. Pentru pachetele indirecte, `npm audit fix` **fără `--force`**.
- **Nu** ridica acum versiunile majore `ai` / `@ai-sdk/*` și nu înlocui `next-pwa`; trece în raport ce rămâne și de ce.
- Citește notele de versiune dintre 16.2 și 16.5 și scrie în plan ce atinge proiectul: `src/proxy.ts`, build-ul `--webpack`, `next/image`, fonturile, cache-ul, antetele.
- `package.json` și `package-lock.json` se modifică doar aici, într-un commit separat, ca să poată fi anulat singur. Raportul arată `npm audit --omit=dev` înainte și după.

## Teste
- Înainte de fiecare push: `npm run test:critical:unit`, `npm run check:critical`, `npm run check:kit`, `npm run build`.
- La final, `npm run test:e2e:smoke` întreg, pentru că se schimbă Next.js. `asociatie-pauza-47.spec.ts` verifică `/comanda`: adaptează-l doar cât cere pagina nouă.
- Smoke nou: `/comanda` arată titlul și butonul de WhatsApp corect, nu face nicio cerere la `/api/shop/`, nu are derulare orizontală la 360 px; un host simulat `zmeurel.ro` la `/` răspunde 200.

## Reguli
- Local și preview folosesc baza de **PRODUCȚIE**. Scrieri doar în ferme demo noi. **Fără migrări** în promptul ăsta.
- Interzise: comiterea `public/sw.js`, `git commit -a`, slăbirea `.claude/settings.json`, citirea `.env*`, apelarea cronurilor în producție, cheile secrete. Variabilele Vercel le pune Andrei; dacă e nevoie de una, spune-o în plan.
- Dacă te oprești la limita de utilizare, notează în raport ce e gata și ce rămâne.

Nu scrie nimic la ferma 99485d6b-f186-49db-a379-bb9a12d34968.

NEVER delete, truncate, or modify any user data in the database. Do not run DELETE, UPDATE, or TRUNCATE on production data tables. Do not reset or seed over existing data.
