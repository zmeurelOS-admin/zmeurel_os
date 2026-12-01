/**
 * Excepțiile testului de densitate de desktop (promptul 38, §1). Fiecare are selectorul (potrivit cu
 * `element.closest(selector)`), regulile la care se aplică (lipsă = toate) și motivul. O excepție nouă se adaugă doar
 * aici, cu motivul ei; testul pică la orice încălcare care nu e acoperită.
 *
 * Titlul paginii (`text-d-titlu`, 18 px) și titlul fișei (`text-d-fisa`, 20 px) nu sunt excepții: regula `text-mare`
 * le dă mărimea lor direct, după clasa de desktop.
 */

export type RegulaDensitate = 'control-inalt' | 'text-mare' | 'kit-telefon' | 'clasa-telefon' | 'foaie-jos' | 'padding-card' | 'rand-inalt'

export interface ExceptieDensitate {
  selector: string
  reguli?: RegulaDensitate[]
  motiv: string
}

export const EXCEPTII_DENSITATE: readonly ExceptieDensitate[] = [
  {
    selector: '[data-kit-nume="NumericKeypad"]',
    reguli: ['control-inalt'],
    motiv:
      'Tastele de 60 px sunt fixe (CLAUDE.md); tastatura însăși e oricum o încălcare `kit-telefon` pe desktop, nu se mai numără o dată fiecare tastă.',
  },
  {
    selector: '[data-tinta-mica]',
    reguli: ['control-inalt'],
    motiv: 'Ținte mici marcate în promptul 37 (butonul „Golește căutarea” din câmp); nu pot fi prea înalte, doar mici.',
  },
]
