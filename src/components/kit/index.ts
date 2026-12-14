/**
 * Kitul de componente (Faza 1b). Modulele refăcute importă de aici.
 * Reguli: docs/redesign/tokens.md și `npm run check:kit`.
 */

// Butonul rămâne unul singur, în ui/button. Pentru kit: variantele `primary` / `neutral` / `danger` / `quiet`
// și mărimile `touch` (48) / `touch-lg` (56) / `icon-touch`.
export { Button, buttonVariants } from '@/components/ui/button'

export { kitFocus, kitText, type KitTextStep } from './text'

export {
  Tile,
  TileGroup,
  nextMultipleTileValue,
  nextSingleTileValue,
  type TileGroupProps,
  type TileProps,
} from './Tile'
export { Segments, type SegmentOption, type SegmentsProps } from './Segments'
export { FilterPills, type FilterPillOption, type FilterPillsProps } from './FilterPills'
export {
  StatHero,
  StatTile,
  type StatHeroItem,
  type StatHeroProps,
  type StatTileProps,
  type StatTileTone,
} from './StatTile'
export { StatusPill, type StatusPillProps, type StatusTone } from './StatusPill'
export { EmptyState, type EmptyStateProps } from './EmptyState'
export { BigInput, BigTextarea, type BigInputProps, type BigTextareaProps } from './BigInput'
export { ListRow, type ListRowProps } from './ListRow'
export { ToggleRow, type ToggleRowProps, type ToggleRowTone } from './ToggleRow'
export { CheckRow, canToggleCheckRow, type CheckRowProps } from './CheckRow'
export { Notice, type NoticeProps, type NoticeTone } from './Notice'
export { ProgressBar, progressPercent, type ProgressBarProps, type ProgressTone } from './ProgressBar'
export {
  ActionCard,
  ActionCardChip,
  type ActionCardAction,
  type ActionCardProps,
  type ActionCardSecondaryAction,
} from './ActionCard'

// Desktop (promptul 35; compact din promptul 37, folderul `desktop/`)
export {
  AntetPagina,
  CampCautare,
  EVENIMENT_CAUTARE,
  deschideCautarea,
  type ActiuneAntet,
  type AntetPaginaProps,
} from './desktop/AntetPagina'
export { AntetFisa, OPTIUNI_VEDERE, SectiuneFisa, type AntetFisaProps } from './desktop/AntetFisa'
export { ActiuniFisa, type ActiuneFisa, type ActiuniFisaProps } from './desktop/ActiuniFisa'
export { VedereListaDetaliu, elementAles, type VedereListaDetaliuProps } from './desktop/VedereListaDetaliu'
export { TabelDate, randuriCsv, type ColoanaTabel, type TabelDateProps } from './desktop/TabelDate'
export { GraficBare, type BaraGrafic, type GraficBareProps } from './GraficBare'

// Compuse (Etapa B)
export { BottomSheet, type BottomSheetProps } from './BottomSheet'
export {
  StepForm,
  StepFormFrame,
  StepFormTitle,
  arataPeOPagina,
  useStepForm,
  type SectiuneFormular,
  type StepFormApi,
  type StepFormFooter,
  type StepFormFooterAction,
  type StepFormFrameProps,
  type StepFormProps,
  type UseStepFormOptions,
} from './StepForm'
export { CalendarPanel, CalendarSheet, type CalendarPanelProps, type CalendarSheetProps } from './CalendarSheet'
export { NumberStepper, type NumberStepperProps } from './NumberStepper'
export { NumericKeypad, type NumericKeypadProps } from './NumericKeypad'
export { KgField, kgFieldLabel, useKeypadFields, type KgFieldProps, type UseKeypadFieldsOptions } from './KgField'
export { SummaryList, SummaryRow, type SummaryRowProps } from './SummaryRow'
export { SuccessScreen, type SuccessScreenAction, type SuccessScreenProps } from './SuccessScreen'

// Logică fără React, refolosibilă în module
export {
  applyKeypadKey,
  keypadValueFrom,
  parseKeypadValue,
  type KeypadKey,
  type KeypadOptions,
} from './lib/keypad'
export { formatDecimal, parseDecimal, roundTo, stepValue } from './lib/number'
export {
  addDaysIso,
  defaultDateShortcuts,
  isIsoOutOfRange,
  longDayRo,
  todayIso,
  type DateShortcut,
} from './lib/date'

// Desktop compact (promptul 37, §1)
export { dFocus, dText } from './desktop/text'
// Varianta de desktop a componentelor de telefon (promptul 38): doar clase `lg:`.
export { adaptiv, kitTextAdaptiv } from './desktop/adaptiv'
export { Incarcare, IncarcareDesktop, type VariantaIncarcare } from './desktop/IncarcareDesktop'
export { MeniuActiuni, ordoneazaMeniu, type ElementMeniu, type MeniuActiuniProps } from './desktop/Meniu'
export {
  BandaCifre,
  CasetaFisa,
  GrilaDetalii,
  IstoricMic,
  PastilaStare,
  PlacaCifra,
  RandLista,
  TabelMic,
  TitluCaseta,
  type CasetaFisaProps,
  type CifraBanda,
  type ColoanaMica,
  type DetaliuGrila,
  type PasIstoric,
  type RandListaProps,
} from './desktop/Elemente'
export {
  CampDesktop,
  ChipFiltru,
  ChipuriFiltru,
  CautareLista,
  EtichetaCamp,
  FileDesktop,
  MeniuSortare,
  NavigarePerioada,
  SelectDesktop,
  SelectorMeniu,
  ZonaTextDesktop,
  type CautareListaProps,
  type FileDesktopProps,
  type OptiuneFila,
  type SelectorMeniuProps,
} from './desktop/Controale'
export { BaraUnelte, CorpDesktop, MesajUnelte, TitluLista, elementePliate, useCorpDesktop, type BaraUnelteProps } from './desktop/BaraUnelte'
export { PanouIncasare, type PanouIncasareProps } from './desktop/PanouIncasare'
export { FormularExternProvider, useFormularExtern, type FormularExtern } from './formular-extern'
