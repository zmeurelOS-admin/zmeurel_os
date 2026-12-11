/**
 * Excepțiile testului de densitate de desktop (promptul 38, §1). Fiecare are selectorul (potrivit cu
 * `element.closest(selector)`), regulile la care se aplică (lipsă = toate) și motivul. O excepție nouă se adaugă doar
 * aici, cu motivul ei; testul pică la orice încălcare care nu e acoperită.
 *
 * Titlul paginii (`text-d-titlu`, 18 px) și titlul fișei (`text-d-fisa`, 20 px) nu sunt excepții: regula `text-mare`
 * le dă mărimea lor direct, după clasa de desktop.
 */

export type RegulaDensitate =
  | 'control-inalt'
  | 'text-mare'
  | 'kit-telefon'
  | 'clasa-telefon'
  | 'foaie-jos'
  | 'padding-card'
  | 'rand-inalt'
  | 'rand-bara'
  | 'banda-inalta'

export interface ExceptieDensitate {
  selector: string
  reguli?: RegulaDensitate[]
  /** Excepția acoperă doar mărimile (px) până la acest prag; peste el, încălcarea se numără. */
  panaLa?: number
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
  {
    selector: '[data-kit-nume="Tile"]',
    reguli: ['control-inalt'],
    panaLa: 48,
    motiv:
      'Plăcile cu descriere (titlu + o linie sub el) sunt butoane pe două rânduri, de cel mult 48 px (decizia 3 din planul 38); cele de un rând au 32 px.',
  },
  {
    selector: '[data-raport-public]',
    reguli: ['clasa-telefon', 'text-mare'],
    motiv:
      'Raportul analizei din „Vezi raportul” e previzualizarea paginii publice `/a/[token]` (ce vede cumpărătorul, de obicei pe telefon), la aceleași mărimi; planul 38 (D) păstrează raportul neschimbat, doar dialogul din jur e compact.',
  },
]
