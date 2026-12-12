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
  /** Plăcile cu descriere stau câte una pe rând pe desktop: titlul și descrierea încap pe două linii. */
  tileGrupCuDescriere: 'lg:has-[[data-tile-sub]]:grid-cols-1',
  /** Placa: chenar de 1 px, colțuri de desktop, fără „apăsare” la clic. */
  tile: 'lg:rounded-d lg:border lg:active:scale-100',
  /** Placa înaltă: un rând (cercul în stânga), cel mult două linii de text, sub 48 px. */
  tileLg: 'lg:min-h-d-control lg:flex-row lg:items-center lg:gap-2 lg:px-2.5 lg:py-1',
  tileSm: 'lg:min-h-d-control lg:flex-row lg:gap-1.5 lg:px-2 lg:py-1',
  /** Descrierea plăcii: o singură linie pe desktop (textul întreg rămâne în `title`). */
  tileSub: 'lg:truncate',
  tileCerc: 'lg:size-6 lg:[&_svg]:size-3.5',
  tileInsigna: 'lg:mt-0 lg:ml-auto lg:min-h-0 lg:shrink-0 lg:px-1.5 lg:py-0.5',

  // ─── Segments ──────────────────────────────────────────────────────────────────────────────────────────────
  segmente: 'lg:gap-0.5 lg:rounded-d lg:p-0.5',
  segment: 'lg:min-h-d-fila lg:rounded-d lg:px-2 lg:py-0.5',

  // ─── FilterPills ───────────────────────────────────────────────────────────────────────────────────────────
  pastile: 'lg:gap-1.5',
  pastila: 'lg:h-d-fila lg:gap-1 lg:border lg:px-2.5 lg:[&_svg]:size-3.5',
  /** `StatusPill`: pastila de stare, 20 px pe desktop (ca `PastilaStare`). */
  pastilaStare: 'lg:min-h-5 lg:gap-0.5 lg:px-2 lg:py-0 lg:[&_svg]:size-3',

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
  campUnitate: 'lg:right-2.5',
  campCuUnitateLunga: 'lg:pr-14',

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

  // ─── StepForm (panoul de formular, grupul B) ───────────────────────────────────────────────────────────────
  formCap: 'lg:space-y-2 lg:px-4 lg:pb-2 lg:pt-3',
  formRand: 'lg:min-h-d-control lg:gap-2',
  /** Titlul ferestrei în capul panoului (doar pe desktop; pe telefon titlul e doar pentru cititoarele de ecran). */
  formTitlu: 'lg:truncate lg:text-d-cifra lg:font-bold lg:text-fg',
  formProgres: 'lg:h-1',
  formCorp: 'lg:pt-1',
  formSectiuni: 'lg:space-y-5',
  formSectiune: 'lg:space-y-2',
  /** Butoanele de jos pe un rând, la dreapta: principalul (36 px) ultimul. */
  formJos: 'lg:flex-row-reverse lg:items-center lg:justify-start lg:gap-2 lg:pb-3 lg:pt-2.5',
  formButonJos: 'lg:w-auto lg:min-w-28',
  formTitluPas: 'lg:space-y-0.5',

  // ─── BottomSheet (grupul B) ────────────────────────────────────────────────────────────────────────────────
  foaieCap: 'lg:gap-2',
  foaieTitlu: 'lg:pt-1',
  foaieJos: 'lg:pb-3 lg:pt-2.5',

  // ─── Ramele formularelor pe pași care nu sunt pe kit (ComandaButasiWizard, grupul B) ─────────────────────────
  /** Panoul de 480 px lipit în dreapta, ca la `StepForm` (cu `panouDreapta` pe `DialogContent`). */
  panouDreapta:
    'lg:h-dvh lg:max-h-dvh lg:w-[480px] lg:rounded-none lg:border-y-0 lg:border-r-0 lg:border-l lg:data-[state=open]:zoom-in-100 lg:data-[state=open]:slide-in-from-right-8',
  butonIconita: 'lg:size-d-control lg:rounded-d lg:[&_svg]:size-4',
  butonPrincipal: 'lg:h-d-principal lg:w-auto lg:min-w-28 lg:rounded-d lg:px-4 lg:text-d-baza lg:font-bold',
  subsolDreapta: 'lg:flex lg:justify-end lg:pb-3 lg:pt-2.5',
  alegereGrila: 'lg:gap-1.5',
  /** O placă de alegere: un rând de 32 px (cu a doua linie, cel mult 48 px), iconița de 16 px. */
  alegerePlaca:
    'lg:min-h-d-control lg:flex-row lg:items-center lg:justify-start lg:gap-2 lg:rounded-d lg:border lg:px-2.5 lg:py-1 lg:text-d-baza lg:active:scale-100 lg:[&_svg]:size-4',
  alegerePlacaSub: 'lg:ml-auto lg:text-d-secundar',
  alegerePastila: 'lg:h-d-fila lg:border lg:px-2.5 lg:text-d-secundar',
  alegereRand: 'lg:min-h-10 lg:gap-2 lg:rounded-d lg:border lg:px-2.5 lg:py-1.5',
  alegereRandCerc: 'lg:size-6 lg:text-d-eticheta',
  alegereRandTitlu: 'lg:text-d-baza',
  alegereRandDetaliu: 'lg:text-d-secundar',
  titluPas: 'lg:text-d-titlu lg:tracking-[-0.01em]',

  // ─── Setări, Mai mult, Notificări (`SetariUi`, grupul C) ─────────────────────────────────────────────────────
  setariCorp: 'lg:space-y-4',
  setariGrup: 'lg:space-y-1.5',
  setariCaseta: 'lg:rounded-d-caseta',
  /** Rândurile din Setări: 44 px, iconița de 28 px. */
  setariRand: 'lg:min-h-11 lg:gap-2.5 lg:px-3 lg:py-1.5',
  setariIconita: 'lg:size-7 lg:[&_svg]:size-4',
  setariSageata: 'lg:size-4',
  setariCard: 'lg:space-y-2 lg:rounded-d-caseta lg:p-3',

  // ─── Carcasa (promptul 39, §2): bannerele și subsolul barei laterale ──────────────────────────────────────────
  /** Bannerul demo: o bandă de exact 32 px, textul de 13 px pe un rând. */
  bannerDemo: 'lg:flex lg:h-8 lg:items-center lg:px-3 lg:py-0',
  bannerDemoRand: 'lg:max-w-none lg:flex-nowrap lg:gap-2',
  bannerText: 'lg:min-w-0 lg:truncate lg:text-[13px]',
  /** Bannerele cu buton (actele fermei, notificările): cel mult 36 px, butonul de 32 px. */
  bannerCuButon: 'lg:flex-row lg:items-center lg:justify-between lg:gap-2 lg:px-3 lg:py-0.5',
  bannerIconita: 'lg:mt-0 lg:size-4',
  bannerIconitaCaseta: 'lg:size-6 lg:rounded-d lg:[&_svg]:size-3.5',
  bannerButon: 'lg:h-d-control lg:rounded-d lg:px-3 lg:py-0',
  /** Subsolul barei laterale: rândul contului de 32 px, avatarul de 24 px, textul de 13.5 px. */
  subsolBara: 'lg:p-1.5',
  contRand: 'lg:min-h-d-control lg:gap-2 lg:rounded-[6px] lg:px-1.5 lg:py-0',
  contAvatar: 'lg:size-6 lg:text-d-eticheta',
  contNume: 'lg:truncate lg:text-d-baza',

  // ─── Meniul contului și căutarea (grupul C) ────────────────────────────────────────────────────────────────
  meniuElement: 'lg:min-h-d-control lg:gap-2 lg:rounded-d lg:px-2.5',
  cautareCamp: 'lg:h-9',
  cautareLupa: 'lg:size-4',

  // ─── Clasele de telefon scrise direct în module (grupurile B–F) ────────────────────────────────────────────
  /** Un control cu `min-h-touch` (buton pe mai multe rânduri, rând de alegere): 32 px pe desktop. */
  control: 'lg:min-h-d-control lg:py-1',
  /** Un control cu `h-touch` (celulă, buton cu înălțime fixă): 32 px pe desktop. */
  controlFix: 'lg:h-d-control',
  /** Un control cu `h-touch-lg` (previzualizarea butonului principal): 36 px pe desktop. */
  controlPrincipal: 'lg:h-d-principal',
  /** Un buton doar-iconiță cu `size-touch`: 32 px, colțuri de desktop. */
  iconita: 'lg:size-d-control lg:rounded-d lg:[&_svg]:size-4',
  /** O miniatură cu `size-touch` (poza bonului, a capcanei): 32 px. */
  miniatura: 'lg:size-d-control lg:rounded-d',
  /** Un rând cu `min-h-touch` / `min-h-touch-lg` (rând de listă, casetă cu acțiune): cel mult 40 px pe desktop. */
  randModul: 'lg:min-h-9 lg:gap-2 lg:rounded-d lg:px-3 lg:py-1.5',
  /** Două rânduri de text într-un buton (eticheta + explicația): pe un rând pe desktop. */
  peUnRand: 'lg:flex-row lg:items-baseline lg:gap-1.5',

  // ─── ErrorState (paginile `error.tsx`) ────────────────────────────────────────────────────────────────────
  eroareCaseta: 'lg:space-y-2 lg:rounded-d-caseta lg:p-4',
  eroareIconita: 'lg:size-9 lg:rounded-d lg:[&_svg]:size-4',
  eroareTitlu: 'lg:text-d-cifra',
  eroareMesaj: 'lg:text-d-secundar',
  eroareButon: 'lg:h-d-principal lg:w-auto lg:min-w-28 lg:rounded-d lg:px-4 lg:text-d-baza',
  /** Cele 12 luni ale unei cheltuieli recurente: pe două coloane în panoul de 480 px (promptul 40). */
  luniGrila: 'lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-3 lg:gap-y-2 lg:space-y-0',
  luniNota: 'lg:col-span-2',

  // ─── Vremea pe 3 zile (Acasă, promptul 40): casetele de telefon devin rânduri, câte unul pe zi ───────────────
  prognozaLista: 'lg:grid-cols-1 lg:gap-1.5',
  prognozaZi: 'lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.2fr)] lg:items-center lg:gap-2 lg:rounded-d lg:py-1.5',
  /** Detaliul unui rând cu o pastilă sub text: pastila trece lângă text pe desktop. */
  detaliuCuPastila: 'lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-2 lg:gap-y-0.5',

  // ─── NumericKeypad ─────────────────────────────────────────────────────────────────────────────────────────
  /** Pe desktop tastatura din aplicație nu se arată: se scrie de la tastatura calculatorului (ascultată de aceeași componentă). */
  tastatura: 'lg:hidden',
} as const
