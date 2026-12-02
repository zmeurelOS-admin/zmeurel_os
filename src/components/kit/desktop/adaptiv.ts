/**
 * Varianta de desktop a componentelor de telefon din kit (promptul 38, grupul A).
 *
 * Doar clase `lg:` (de la 1024 px): sub 1024 px, inclusiv între 768 și 1023, nu se schimbă nimic. Clasele stau aici,
 * în `kit/desktop/`, ca regula `d-only` din `check:kit` să rămână valabilă pentru fișierele de telefon din kit.
 *
 * - `kitTextAdaptiv`: aceeași scară ca `kitText` pe telefon, cea de desktop (`dText`) de la 1024 px. Se folosește în
 *   componentele adaptate din kit și în modulele refăcute care apar și pe desktop (foi, panouri, formulare).
 * - `adaptiv`: clasele de desktop ale fiecărei componente adaptate, pe zone (rândul, cercul, comutatorul …).
 *
 * Componentele adaptate poartă `data-kit="adaptiv"` (testul de densitate nu le mai numără drept „de telefon”), iar
 * rândurile întregi (`ListRow`, `ToggleRow`, `CheckRow`, `SummaryRow`) poartă `data-rand`: pe desktop se măsoară ca
 * rânduri de listă, nu ca butoane.
 */

import { kitText, type KitTextStep } from '../text'

export const kitTextAdaptiv: Record<KitTextStep, string> = {
  /** 64 → 20 px (cifra mare devine mărimea titlului de fișă). */
  figure: `${kitText.figure} lg:text-d-fisa lg:tracking-[-0.01em]`,
  /** 26 → 18 px (titlul paginii). */
  screen: `${kitText.screen} lg:text-d-titlu lg:tracking-[-0.01em]`,
  /** 22 → 15 px (cifrele din bandă). */
  section: `${kitText.section} lg:text-d-cifra lg:tracking-normal`,
  /** 19 → 15 px. */
  card: `${kitText.card} lg:text-d-cifra lg:tracking-normal`,
  /** 17 → 13.5 px. */
  base: `${kitText.base} lg:text-d-baza`,
  /** 15 → 12.5 px. */
  secondary: `${kitText.secondary} lg:text-d-secundar`,
  /** 13 → 12 px. */
  helper: `${kitText.helper} lg:text-d-eticheta`,
}

export const adaptiv = {
  // ─── Tile / TileGroup ──────────────────────────────────────────────────────────────────────────────────────
  tileGrup: 'lg:gap-1.5',
  /** Placa: chenar de 1 px, colțuri de desktop, fără „apăsare” la clic. */
  tile: 'lg:rounded-d lg:border lg:active:scale-100',
  /** Placa înaltă: un rând (cercul în stânga), cel mult două linii de text, sub 48 px. */
  tileLg: 'lg:min-h-d-control lg:flex-row lg:items-center lg:gap-2 lg:px-2.5 lg:py-1',
  tileSm: 'lg:min-h-d-control lg:px-2 lg:py-1',
  tileCerc: 'lg:size-6 lg:[&_svg]:size-3.5',
  tileInsigna: 'lg:mt-0 lg:ml-auto lg:min-h-0 lg:shrink-0 lg:px-1.5 lg:py-0.5',

  // ─── Segments ──────────────────────────────────────────────────────────────────────────────────────────────
  segmente: 'lg:gap-0.5 lg:rounded-d lg:p-0.5',
  segment: 'lg:min-h-d-fila lg:rounded-d lg:px-2 lg:py-0.5',

  // ─── FilterPills ───────────────────────────────────────────────────────────────────────────────────────────
  pastile: 'lg:gap-1.5',
  pastila: 'lg:h-d-fila lg:gap-1 lg:border lg:px-2.5 lg:[&_svg]:size-3.5',

  // ─── Rânduri: ListRow, ToggleRow, CheckRow ────────────────────────────────────────────────────────────────
  rand: 'lg:min-h-10 lg:gap-2 lg:rounded-d lg:border lg:px-2.5 lg:py-1.5',
  randCerc: 'lg:size-6 lg:[&_svg]:size-3.5',
  randSageata: 'lg:size-4',
  /** Comutatorul: 36 × 20 px, bila de 14 px. */
  comutator: 'lg:h-5 lg:w-9 lg:border',
  comutatorBila: 'lg:size-3.5',
  comutatorBilaPornit: 'lg:translate-x-4',
  randIconita: 'lg:[&_svg]:size-4',
  bifa: 'lg:size-4 lg:rounded-[4px] lg:border lg:[&_svg]:size-3',

  // ─── SummaryRow / SummaryList ──────────────────────────────────────────────────────────────────────────────
  sumar: 'lg:min-h-9 lg:gap-2 lg:px-3 lg:py-1.5',
  /** Eticheta în stânga, valoarea lângă ea: un rând în loc de două. */
  sumarText: 'lg:flex-row lg:items-baseline lg:gap-3',
  sumarEticheta: 'lg:w-36 lg:shrink-0',
  sumarLista: 'lg:rounded-d-caseta lg:border',

  // ─── BigInput / BigTextarea ────────────────────────────────────────────────────────────────────────────────
  campInvelis: 'lg:gap-1',
  camp: 'lg:rounded-d lg:border lg:px-2.5 lg:font-medium lg:focus:ring-2',
  campInput: 'lg:h-d-control',
  campZona: 'lg:py-1.5',
  campStanga: 'lg:left-2.5 lg:[&_svg]:size-4',
  campCuStanga: 'lg:pl-8',
  campCuDreapta: 'lg:pr-10',

  // ─── KgField ───────────────────────────────────────────────────────────────────────────────────────────────
  /** Câmpul de cantitate: un rând de 32 px, eticheta în stânga, valoarea și unitatea în dreapta. Se scrie de la tastatură. */
  kg: 'lg:min-h-d-control lg:flex-row lg:flex-nowrap lg:items-center lg:justify-between lg:gap-2 lg:rounded-d lg:border lg:px-2.5 lg:py-1',
  kgValoare: 'lg:min-h-0 lg:text-d-cifra lg:tracking-normal',
  kgUnitate: 'lg:text-d-secundar',

  // ─── NumberStepper ─────────────────────────────────────────────────────────────────────────────────────────
  pasitor: 'lg:gap-2',
  pasitorButon: 'lg:size-d-control lg:rounded-d lg:[&_svg]:size-4',
  pasitorCamp: 'lg:h-d-control lg:text-d-cifra lg:tracking-normal',
  pasitorCampCompact: 'lg:w-16 lg:rounded-d lg:border',
  pasitorRapid: 'lg:h-d-control lg:rounded-d lg:gap-1.5',

  // ─── StatTile / StatHero ───────────────────────────────────────────────────────────────────────────────────
  cifra: 'lg:min-h-0 lg:gap-0 lg:rounded-d lg:p-2',
  cifraMare: 'lg:rounded-d-caseta lg:p-3 lg:shadow-1',
  cifraMareLista: 'lg:mt-2 lg:grid-cols-4 lg:gap-y-1.5 lg:pt-2',
  cifraMareSubsol: 'lg:mt-2',

  // ─── EmptyState / SuccessScreen ────────────────────────────────────────────────────────────────────────────
  gol: 'lg:px-4 lg:py-6',
  golIconita: 'lg:mb-2 lg:[&_svg]:size-6',
  golActiune: 'lg:mt-3',
  succes: 'lg:gap-2 lg:py-6',
  succesCerc: 'lg:size-12 lg:[&_svg]:size-6',
  succesButoane: 'lg:mt-2 lg:max-w-xs lg:gap-1.5',

  // ─── Notice ────────────────────────────────────────────────────────────────────────────────────────────────
  anunt: 'lg:gap-2 lg:rounded-d lg:px-3 lg:py-2',
  anuntIconita: 'lg:mt-px lg:[&_svg]:size-4',
  anuntActiune: 'lg:mt-1',

  // ─── ActionCard ────────────────────────────────────────────────────────────────────────────────────────────
  card: 'lg:rounded-d-caseta',
  cardCorp: 'lg:gap-2 lg:p-3',
  cardCerc: 'lg:size-6 lg:[&_svg]:size-3.5',
  cardSubsol: 'lg:pt-2',
  cardActiuni: 'lg:gap-1.5 lg:px-3 lg:pb-3',
  cardNota: 'lg:rounded-d lg:px-2 lg:py-1',
  cardPastila: 'lg:h-6 lg:rounded-d lg:px-2',

  // ─── CalendarPanel ─────────────────────────────────────────────────────────────────────────────────────────
  calendar: 'lg:gap-3',
  calendarScurtatura: 'lg:h-d-control lg:rounded-d lg:border',
  calendarZi: 'lg:h-d-control lg:rounded-d',

  // ─── NumericKeypad ─────────────────────────────────────────────────────────────────────────────────────────
  /** Pe desktop tastatura din aplicație nu se arată: se scrie de la tastatura calculatorului (ascultată de aceeași componentă). */
  tastatura: 'lg:hidden',
} as const
