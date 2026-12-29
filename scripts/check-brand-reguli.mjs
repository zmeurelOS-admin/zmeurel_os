/**
 * Regulile `npm run check:brand` (promptul 36, §B5), fără acces la disc: le folosesc scriptul
 * (`scripts/check-brand.mjs`) și testul lui (`scripts/__tests__/check-brand.test.ts`).
 *
 * Regula: în fișierele urmărite de git din `src/`, `scripts/`, `e2e/`, `public/` și `supabase/functions/` nu apare
 * „zmeurel” (fără diferență de majuscule) — nici în cod, nici în teste, nici în comentarii — în afara excepțiilor de
 * mai jos. Fiecare excepție e un fișier sau un folder anume, cu motivul ei. O excepție nouă se adaugă aici, cu motiv.
 */

export const RADACINI = ['src', 'scripts', 'e2e', 'public', 'supabase/functions']

/** Fișiere care nu se citesc deloc: generate sau binare. */
export const FISIERE_GENERATE = [
  { re: /^public\/sw\.js$/, motiv: 'generat la build din public/push-handlers.js; nu se comite' },
  { re: /^public\/(workbox|fallback)-[^/]+\.js$/, motiv: 'generat la build (next-pwa)' },
  { re: /\.(png|jpe?g|webp|ico|gif|woff2?|ttf|otf|mp3|mp4|wav|pdf|zip)$/i, motiv: 'fișier binar' },
]

/** Excepțiile: fișiere sau foldere în care numele vechi rămâne intenționat. */
export const EXCEPTII = [
  // Pagina lui Andrei (`zmeurel.ro`, `comanda.zmeurel.ro`): numele lui rămâne.
  { re: /^src\/app\/comanda\//, motiv: 'pagina lui Andrei (zmeurel.ro, comanda.zmeurel.ro): numele și domeniile' },
  { re: /^public\/shop\//, motiv: 'imaginile și iconițele paginii lui Andrei' },
  { re: /^src\/lib\/shop\/b2c-order-helpers\.ts$/, motiv: 'comenzile magazinului lui Andrei: semnătura mesajului' },
  { re: /^src\/lib\/shop\/__tests__\/b2c-order-helpers\.test\.ts$/, motiv: 'testul comenzilor magazinului lui Andrei' },
  // Adresele vechi trebuie cunoscute ca să fie redirecționate.
  { re: /^src\/lib\/redirect-domeniu\.ts$/, motiv: 'redirecționarea de pe domeniile vechi pe caietulfermei.ro' },
  { re: /^src\/lib\/__tests__\/(redirect-domeniu|proxy-domenii|brand-origine)\.test\.ts$/, motiv: 'testele redirecționării de pe domeniile vechi' },
  { re: /^src\/lib\/pwa\/__tests__\/sw-retras\.test\.ts$/, motiv: 'testul worker-ului de pe domeniile paginii lui Andrei' },
  { re: /^e2e\/smoke\/extrasezon-51\.spec\.ts$/, motiv: 'smoke-ul paginii lui Andrei: domeniile și titlul ei' },
  // Compatibilitatea cu ce există deja (conturi, browsere, date în bază).
  { re: /^src\/lib\/auth\/domenii-ascunse\.ts$/, motiv: 'domeniile vechi ale conturilor demo / operator, încă recunoscute (conturile nu se rescriu)' },
  { re: /^src\/lib\/auth\/__tests__\/domenii-ascunse\.test\.ts$/, motiv: 'testul domeniilor vechi' },
  { re: /^src\/lib\/tenant\/__tests__\/demo-cleanup\.test\.ts$/, motiv: 'curățarea demo-urilor pe domeniul vechi' },
  { re: /^src\/app\/api\/cron\/__tests__\/demo-tenant-cleanup\.route\.test\.ts$/, motiv: 'curățarea demo-urilor pe domeniul vechi' },
  { re: /^src\/lib\/notifications\/zilnice\/__tests__\/zilnice\.test\.ts$/, motiv: 'notificările zilnice sar demo-urile de pe domeniul vechi' },
  { re: /^src\/lib\/__tests__\/operator-link\.test\.ts$/, motiv: 'operatorii din link de pe domeniul vechi' },
  { re: /^src\/app\/api\/invite\/__tests__\/accept\.route\.test\.ts$/, motiv: 'reconectarea unui operator de pe domeniul vechi' },
  { re: /^src\/hooks\/__tests__\/(useDemoBannerVisible|useLastDashboardContext)\.test\.tsx$/, motiv: 'bannerul pe domeniul vechi; preluarea cheii vechi' },
  { re: /^src\/lib\/storage\/chei\.ts$/, motiv: 'preluarea cheilor vechi din browser (`zmeurel_*` → `caiet_*`)' },
  { re: /^src\/lib\/storage\/__tests__\/chei\.test\.ts$/, motiv: 'testul preluării cheilor vechi' },
  { re: /^src\/lib\/auth\/proxy-headers\.ts$/, motiv: 'ștergerea la intrare a antetelor vechi `x-zmeurel-*`; numele vechi al confirmării pentru ștergeri' },
  { re: /^src\/lib\/auth\/__tests__\/proxy-headers\.test\.ts$/, motiv: 'testul antetelor vechi' },
  { re: /^src\/lib\/integrations\/google-contacts-push\.ts$/, motiv: 'rezervarea Google veche, scrisă în bază, încă recunoscută' },
  { re: /^src\/lib\/parcele\/(crop-config|formular-parcela)\.ts$/, motiv: 'marcajele din notele parcelei (`[zmeurel:…]`): format de date în bază, citit și de funcția SQL a stocului' },
  { re: /^src\/lib\/(parcele\/__tests__\/formular-parcela|tratamente\/__tests__\/recoltare-pauza)\.test\.ts$/, motiv: 'testele marcajelor din notele parcelei' },
  { re: /^scripts\/(sensitive-hardcoding-guard|check-staging-readiness)\.mjs$/, motiv: 'listele de domenii de test (și cele vechi); numele proiectului de staging' },
  // Ce rămâne cu numele vechi, intenționat.
  { re: /^src\/lib\/brand\.ts$/, motiv: '`CONTACT_EMAIL` implicit (contact@zmeurel.ro) până la NEXT_PUBLIC_CONTACT_EMAIL nouă' },
  { re: /^src\/components\/landing\/story\.tsx$/, motiv: 'semnătura poveștii de pe prima pagină: ferma lui Andrei' },
  { re: /^src\/docs\/gdpr-data-mapping\.md$/, motiv: 'numele vechi al platformei, ca istoric' },
  { re: /^scripts\/seed-production-test-account\.mjs$/, motiv: 'contul de test existent: emailul și cheile din care se fac UUID-urile stabile' },
  { re: /^scripts\/perf\//, motiv: 'adresa preview-ului Vercel (numele proiectului) și un raport vechi generat' },
  { re: /^scripts\/check-brand(-reguli)?\.mjs$/, motiv: 'verificarea însăși' },
  { re: /^scripts\/__tests__\/check-brand\.test\.ts$/, motiv: 'testul verificării' },
]

/** Regula pentru un fișier: `{ tip: 'generat' | 'exceptie', motiv }` sau `null` (se verifică). */
export function regulaFisier(cale) {
  const generat = FISIERE_GENERATE.find((regula) => regula.re.test(cale))
  if (generat) return { tip: 'generat', motiv: generat.motiv }
  const exceptie = EXCEPTII.find((regula) => regula.re.test(cale))
  if (exceptie) return { tip: 'exceptie', motiv: exceptie.motiv }
  return null
}

/**
 * Verifică fișierele date (`{ cale, continut }`). Întoarce abaterile (rândurile cu „zmeurel” în afara excepțiilor) și
 * aparițiile rămase intenționat (cu motivul), pentru `--lista`.
 */
export function verificaFisiere(fisiere) {
  const abateri = []
  const ramase = []
  for (const { cale, continut } of fisiere) {
    const regula = regulaFisier(cale)
    if (regula?.tip === 'generat') continue
    if (!/zmeurel/i.test(continut)) continue
    continut.split(/\r?\n/).forEach((rand, index) => {
      if (!/zmeurel/i.test(rand)) return
      const loc = `${cale}:${index + 1}`
      if (regula) ramase.push({ loc, motiv: regula.motiv })
      else abateri.push({ loc, text: rand.trim().slice(0, 160) })
    })
  }
  return { abateri, ramase }
}
