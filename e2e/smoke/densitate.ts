import type { Page } from '@playwright/test'

import { EXCEPTII_DENSITATE, type ExceptieDensitate, type RegulaDensitate } from './densitate-exceptii'

/**
 * Măsurătoarea „densitate de desktop” (promptul 38, §1), rulată în pagină. Pe desktop (≥ 1024 px) nu rămâne nimic la
 * mărimea de telefon. Regulile:
 *
 * - `control-inalt`: buton / link-buton / câmp / select / filă / alegere vizibil(ă) cu înălțimea > 36 px. Nu intră:
 *   `textarea` (zona de tastare), graficele (`svg`, `canvas`), rândurile de listă (au regula lor, la fel rândurile
 *   întregi din kit marcate `data-rand`);
 * - `text-mare`: text de interfață cu `font-size` > 15 px; titlul paginii (`text-d-titlu` / `lg:text-d-titlu`, 18) și
 *   titlul fișei (`text-d-fisa` / `lg:text-d-fisa`, 20) au mărimea lor, restul excepțiilor sunt în `densitate-exceptii.ts`;
 * - `kit-telefon`: o componentă din kitul de telefon randată (`data-kit="telefon"`, cu numele în `data-kit-nume`);
 * - `clasa-telefon`: clasele de telefon (`h-touch`, `h-touch-lg`, `min-h-touch`, `size-touch`, `text-[17px]`,
 *   `--kit-fs-base` / `card` / `section` / `screen` / `figure`) fără o înlocuire `lg:` pe același element;
 * - `foaie-jos`: o fereastră lipită de marginea de jos, pe toată lățimea (foaia de telefon);
 * - `padding-card`: un card (colțuri rotunjite + chenar / umbră / fundal propriu) cu padding > 16 px;
 * - `rand-inalt`: un rând de listă (`role=option`, `li`, `tr`, `role=row`) mai înalt de 72 px;
 * - `rand-bara` (zona `carcasa`, promptul 39): un rând al barei laterale (modulele, subsolul: „Planul tău”, „Setări”,
 *   „Scrie-mi…”, contul, butonul de strângere) mai înalt de 32 px;
 * - `banda-inalta` (zona `carcasa`): bannerul demo mai înalt de 32 px, celelalte bannere (`data-banner`) de 36 px.
 *
 * Zona: `main` pe pagină, ferestrele / meniurile / panourile deschise peste ea, iar `carcasa` = bara laterală de desktop
 * și bannerele de deasupra paginii (demo, actele fermei, notificările), cu regulile comune plus cele două de mai sus.
 */

export interface IncalcareDensitate {
  regula: RegulaDensitate
  /** Ce s-a găsit: „48 px”, „17 px”, „padding 20 px”. */
  marime: string
  /** Elementul: eticheta, rolul, textul. */
  element: string
  /** Un selector scurt (strămoșii cu rol / etichetă / atribute `data-*`). */
  selector: string
  /** Componenta din kit (`data-kit-nume` pe element sau pe un strămoș), dacă există. */
  componenta: string | null
  /** Unde stă: eticheta celei mai apropiate regiuni / ferestre / titlul secțiunii. */
  context: string | null
}

export type ZonaDensitate = 'pagina' | 'fereastra' | 'carcasa'

export const PRAG = { control: 36, text: 15, padding: 16, rand: 72, randBara: 32, bandaDemo: 32, banda: 36 } as const

/** Carcasa de desktop: bara laterală și bannerele. */
export const SELECTOR_CARCASA = 'aside[aria-label="Navigare desktop"], [data-banner]'

/** Ferestrele, meniurile și panourile deschise peste pagină (`data-fereastra`: panouri fără rol, ca al clopoțelului). */
export const SELECTOR_SUPRAPUNERI = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"][data-radix-select-viewport], [data-radix-popper-content-wrapper], [data-fereastra]'

export async function masoaraDensitate(page: Page, zona: ZonaDensitate): Promise<IncalcareDensitate[]> {
  return page.evaluate(
    ({ zona, exceptii, prag, selectorSuprapuneri, selectorCarcasa }) => {
      const rezultat: Array<{ regula: string; marime: string; element: string; selector: string; componenta: string | null; context: string | null }> = []
      const vazute = new Set<string>()

      const vizibil = (el: Element) => {
        const r = el.getBoundingClientRect()
        if (r.width < 4 || r.height < 4) return false
        if (r.bottom < 0 || r.right < 0 || r.top > window.innerHeight * 4) return false
        const cs = getComputedStyle(el)
        if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.05) return false
        // Un strămoș ascuns (opacity 0 / aria-hidden pe o fereastră închisă).
        return !el.closest('[aria-hidden="true"]:not(svg), [hidden], .sr-only, [inert]')
      }
      /** `px`: mărimea măsurată; o excepție cu `panaLa` acoperă doar mărimile până la pragul ei. */
      const exceptat = (el: Element, regula: string, px?: number) =>
        exceptii.some(
          (exceptie) =>
            (!exceptie.reguli || (exceptie.reguli as string[]).includes(regula)) &&
            (exceptie.panaLa === undefined || px === undefined || px <= exceptie.panaLa + 0.5) &&
            Boolean(el.closest(exceptie.selector)),
        )

      const scurt = (text: string | null | undefined, n = 50) => (text ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
      const descrie = (el: Element) => {
        const rol = el.getAttribute('role')
        const eticheta = el.getAttribute('aria-label')
        const text = scurt((el as HTMLElement).innerText ?? el.textContent, 50)
        return `${el.tagName.toLowerCase()}${rol ? `[role=${rol}]` : ''}${eticheta ? `[aria-label="${scurt(eticheta, 40)}"]` : ''}${text ? ` „${text}”` : ''}`
      }
      const bucataSelector = (el: Element) => {
        let s = el.tagName.toLowerCase()
        const rol = el.getAttribute('role')
        if (rol) s += `[role="${rol}"]`
        const eticheta = el.getAttribute('aria-label')
        if (eticheta) s += `[aria-label="${scurt(eticheta, 30)}"]`
        for (const attr of el.getAttributeNames()) {
          if (attr.startsWith('data-') && !attr.startsWith('data-state') && !attr.startsWith('data-radix') && !attr.startsWith('data-slot') && attr !== 'data-text-scurtat') {
            const v = el.getAttribute(attr)
            s += v ? `[${attr}="${scurt(v, 24)}"]` : `[${attr}]`
          }
        }
        return s
      }
      const selector = (el: Element) => {
        const parti = [bucataSelector(el)]
        let p = el.parentElement
        while (p && parti.length < 4 && p !== document.body) {
          if (p.getAttribute('role') || p.getAttribute('aria-label') || p.getAttributeNames().some((a) => a.startsWith('data-') && !a.startsWith('data-state') && !a.startsWith('data-radix'))) {
            parti.unshift(bucataSelector(p))
          }
          if (p.tagName === 'MAIN') break
          p = p.parentElement
        }
        return parti.join(' › ')
      }
      const componenta = (el: Element) => el.closest('[data-kit-nume]')?.getAttribute('data-kit-nume') ?? null
      const context = (el: Element) => {
        const regiune = el.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [aria-label], section, [data-fisa], [data-lista], [data-antet-pagina], [data-bara-unelte]')
        if (!regiune) return null
        const eticheta = regiune.getAttribute('aria-label')
        if (eticheta) return scurt(eticheta, 50)
        const titlu = regiune.querySelector('h1, h2, h3, [role="heading"]')
        if (titlu) return scurt(titlu.textContent, 50)
        return bucataSelector(regiune)
      }
      const adauga = (el: Element, regula: string, marime: string, px?: number) => {
        if (exceptat(el, regula, px)) return
        const sel = selector(el)
        const cheie = `${regula}|${sel}|${marime}|${scurt((el as HTMLElement).innerText, 30)}`
        if (vazute.has(cheie)) return
        vazute.add(cheie)
        rezultat.push({ regula, marime, element: descrie(el), selector: sel, componenta: componenta(el), context: context(el) })
      }

      // ─── Rădăcinile ─────────────────────────────────────────────────────────────────────────────────────────
      const suprapuneri = [...document.querySelectorAll(selectorSuprapuneri)].filter(vizibil)
      // Un meniu Radix stă într-un `data-radix-popper-content-wrapper`; păstrăm doar rădăcinile de sus.
      const radaciniSus = suprapuneri.filter((el) => !suprapuneri.some((alt) => alt !== el && alt.contains(el)))
      const radacini: Element[] =
        zona === 'fereastra' ? radaciniSus : zona === 'carcasa' ? [...document.querySelectorAll(selectorCarcasa)].filter(vizibil) : [...document.querySelectorAll('main')]
      if (radacini.length === 0) return rezultat

      const CONTROL =
        'button, [role="button"], input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]), select, [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [role="combobox"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], a'
      // `data-rand`: rândurile întregi din kit (ListRow, ToggleRow, CheckRow, SummaryRow), chiar dacă sunt butoane.
      const RAND = '[role="option"], li, tr, [role="row"], [role="listitem"], [data-rand]'
      const esteRand = (el: Element) => el.matches(RAND)
      /** Un buton / link care ține tot rândul (`li > button`): e rând, nu control. */
      const tineRandul = (el: Element) => {
        const parinte = el.parentElement
        if (!parinte || !esteRand(parinte)) return false
        const a = el.getBoundingClientRect()
        const b = parinte.getBoundingClientRect()
        return a.width >= b.width - 2 && a.height >= b.height - 2
      }
      const linkButon = (el: Element) => {
        if (el.tagName !== 'A') return false
        const cs = getComputedStyle(el)
        if (cs.display === 'inline') return false
        const fundal = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent'
        const chenar = Number.parseFloat(cs.borderTopWidth) > 0 || Number.parseFloat(cs.borderBottomWidth) > 0
        return fundal || chenar
      }
      const inGrafic = (el: Element) => Boolean(el.closest('svg, canvas, [data-grafic], .recharts-wrapper'))
      const areTextPropriu = (el: Element) => [...el.childNodes].some((nod) => nod.nodeType === Node.TEXT_NODE && (nod.textContent ?? '').trim().length > 0)
      const CLASE_TELEFON = /(^|\s)((min-)?h|size|w)-touch(-lg)?(\s|$)|(^|\s)text-\[(17|19|22|26|64)px\](\s|$)|--kit-fs-(base|card|section|screen|figure)/
      const INLOCUIRE_LG = /(^|\s)lg:((min-)?h|size|text)-/

      for (const radacina of radacini) {
        // Foaia de jos: fereastra lipită jos, pe toată lățimea.
        if (zona === 'fereastra' && radacina.matches('[role="dialog"], [role="alertdialog"]')) {
          const r = radacina.getBoundingClientRect()
          if (Math.abs(r.bottom - window.innerHeight) <= 2 && r.width >= window.innerWidth * 0.9 && r.height < window.innerHeight - 4) {
            adauga(radacina, 'foaie-jos', `${Math.round(r.width)} × ${Math.round(r.height)} px, jos`)
          }
        }
        // Carcasa: înălțimea bannerului și rândurile barei laterale (promptul 39, §2).
        if (zona === 'carcasa') {
          const banner = radacina.getAttribute('data-banner')
          if (banner) {
            const inaltime = radacina.getBoundingClientRect().height
            const limita = banner === 'demo' ? prag.bandaDemo : prag.banda
            if (inaltime > limita + 0.5) adauga(radacina, 'banda-inalta', `${Math.round(inaltime)} px`, inaltime)
          } else {
            const randuri = radacina.querySelectorAll('nav a, nav button, [data-subsol-bara] a, [data-subsol-bara] button')
            for (const rand of randuri) {
              if (!vizibil(rand) || rand.closest('[role="menu"]')) continue
              const inaltime = rand.getBoundingClientRect().height
              if (inaltime > prag.randBara + 0.5) adauga(rand, 'rand-bara', `${Math.round(inaltime)} px`, inaltime)
            }
          }
        }
        const toate = [radacina, ...radacina.querySelectorAll('*')]
        for (const el of toate) {
          if (!vizibil(el) || inGrafic(el)) continue
          const html = el as HTMLElement
          const r = el.getBoundingClientRect()
          const cs = getComputedStyle(el)

          // Kitul de telefon.
          if (el.getAttribute('data-kit') === 'telefon') adauga(el, 'kit-telefon', el.getAttribute('data-kit-nume') ?? 'componentă de telefon')

          // Clasele de telefon fără înlocuire pe desktop.
          const clase = typeof html.className === 'string' ? html.className : el.getAttribute('class') ?? ''
          if (CLASE_TELEFON.test(clase) && !INLOCUIRE_LG.test(clase)) {
            const gasita = clase.match(CLASE_TELEFON)?.[0].trim() ?? ''
            adauga(el, 'clasa-telefon', gasita)
          }

          // Rânduri.
          if (esteRand(el) || (el.matches(CONTROL) && tineRandul(el))) {
            if (r.height > prag.rand + 0.5) adauga(el, 'rand-inalt', `${Math.round(r.height)} px`, r.height)
          } else if (el.matches(CONTROL) && el.tagName !== 'TEXTAREA') {
            const esteLink = el.tagName === 'A' && !el.getAttribute('role')
            if ((!esteLink || linkButon(el)) && r.height > prag.control + 0.5) adauga(el, 'control-inalt', `${Math.round(r.height)} px`, r.height)
          }

          // Text.
          const marimeText = Number.parseFloat(cs.fontSize)
          const campText = el.matches('input, select, textarea')
          if ((areTextPropriu(el) || campText) && marimeText > prag.text + 0.25) {
            const titluPagina = el.closest('.text-d-titlu, [class~="lg:text-d-titlu"]') && marimeText <= 18.25
            const titluFisa = el.closest('.text-d-fisa, [class~="lg:text-d-fisa"]') && marimeText <= 20.25
            if (!titluPagina && !titluFisa) adauga(el, 'text-mare', `${Math.round(marimeText * 10) / 10} px`)
          }

          // Carduri: colțuri rotunjite + chenar / umbră / fundal, cel puțin 120 × 40.
          if (r.width >= 120 && r.height >= 40 && !campText && !el.matches(CONTROL)) {
            const raza = Number.parseFloat(cs.borderTopLeftRadius)
            const chenar = Number.parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none'
            const umbra = cs.boxShadow !== 'none'
            const fundal = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent'
            if (raza >= 6 && (chenar || umbra || fundal)) {
              const padding = Math.max(Number.parseFloat(cs.paddingTop), Number.parseFloat(cs.paddingLeft), Number.parseFloat(cs.paddingRight), Number.parseFloat(cs.paddingBottom))
              if (padding > prag.padding + 0.5) adauga(el, 'padding-card', `padding ${Math.round(padding)} px`)
            }
          }
        }
      }
      return rezultat
    },
    { zona, exceptii: EXCEPTII_DENSITATE as ExceptieDensitate[], prag: PRAG, selectorSuprapuneri: SELECTOR_SUPRAPUNERI, selectorCarcasa: SELECTOR_CARCASA },
  ) as Promise<IncalcareDensitate[]>
}

/** Câte o linie pe încălcare, pentru mesajul testului. */
export function descrieIncalcari(ecran: string, fereastra: string | null, incalcari: readonly IncalcareDensitate[]): string {
  return incalcari
    .map((i) => `[${ecran}${fereastra ? ` › ${fereastra}` : ''}] ${i.regula} ${i.marime}${i.componenta ? ` (${i.componenta})` : ''}: ${i.element} — ${i.selector}`)
    .join('\n')
}
