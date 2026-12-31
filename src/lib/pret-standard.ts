/**
 * Prețul standard (lei/kg) pentru persoane fizice: trei perioade, una activă.
 * Îl folosesc Comenzi, Vânzarea rapidă, Clienți și Setări.
 *
 * Patiseriile și magazinele au preț negociat în fișa clientului; prețul se poate schimba la fiecare comandă.
 * Cât setarea lipsește din baza de date (migrarea nerulată), prețul e cel de până acum: 35 lei/kg.
 * O fermă care n-a pus încă niciun preț nu primește unul din oficiu (promptul 53): 35 lei/kg e prețul zmeurei, nu al
 * roșiilor sau al merelor. `activ` = 0, iar comanda cere prețul.
 */
import { praguriPret, type PraguriPret } from '@/lib/bani/pret-verificare'
import { useFarmSettings, type FarmSettings, type PerioadaPret } from '@/lib/farm-settings'

/** Prețul fix de până acum (era scris în `ComenziPageClient`). */
export const PRET_STANDARD_REZERVA = 35

export const PRET_STANDARD_IMPLICIT: Record<PerioadaPret, number> = {
  inceput: 35,
  varf: 25,
  mediu: 30,
}

export const PERIOADA_PRET_LABEL: Record<PerioadaPret, string> = {
  inceput: 'Început de sezon',
  varf: 'Vârf de sezon',
  mediu: 'Mediu',
}

export const PERIOADE_PRET: readonly PerioadaPret[] = ['inceput', 'varf', 'mediu']

export interface PretStandard {
  inceput: number
  varf: number
  mediu: number
  perioada: PerioadaPret
  /** Prețul perioadei active: ce primesc comenzile noi. 0 = ferma n-a pus încă niciun preț; se scrie la comandă. */
  activ: number
  /** Se poate schimba din Setări (coloanele există în baza de date). */
  configurabil: boolean
}

export const PRET_STANDARD_FARA_SETARE: PretStandard = {
  ...PRET_STANDARD_IMPLICIT,
  perioada: 'inceput',
  activ: PRET_STANDARD_REZERVA,
  configurabil: false,
}

type PretSettings = Pick<
  FarmSettings,
  'pretStandardConfigurabil' | 'pretInceput' | 'pretVarf' | 'pretMediu' | 'pretPerioada'
>

/** Funcție pură: setările fermei → prețul standard. */
export function resolvePretStandard(settings: PretSettings | null | undefined): PretStandard {
  if (!settings?.pretStandardConfigurabil) return PRET_STANDARD_FARA_SETARE

  const perioada = settings.pretPerioada ?? 'inceput'
  const niciunPret = [settings.pretInceput, settings.pretVarf, settings.pretMediu].every((pret) => pret === null)
  if (niciunPret) return { inceput: 0, varf: 0, mediu: 0, perioada, activ: 0, configurabil: true }

  const prices: Record<PerioadaPret, number> = {
    inceput: settings.pretInceput ?? PRET_STANDARD_IMPLICIT.inceput,
    varf: settings.pretVarf ?? PRET_STANDARD_IMPLICIT.varf,
    mediu: settings.pretMediu ?? PRET_STANDARD_IMPLICIT.mediu,
  }
  // Prețul perioadei active nu se ghicește nici când ferma are preț doar la altă perioadă.
  prices[perioada] = { inceput: settings.pretInceput, varf: settings.pretVarf, mediu: settings.pretMediu }[perioada] ?? 0
  return { ...prices, perioada, activ: prices[perioada], configurabil: true }
}

/**
 * Prețul unei comenzi noi pentru un client: cel negociat din fișa lui, dacă e completat (patiserii și
 * magazine; un client vechi de tip „persoană” cu preț negociat și-l păstrează), altfel prețul standard
 * al perioadei active.
 */
export function pretPentruClient(
  client: { pret_negociat_lei_kg?: number | null } | null | undefined,
  standard: PretStandard,
): { pret: number; sursa: 'negociat' | 'standard' } {
  const negociat = Number(client?.pret_negociat_lei_kg ?? 0)
  if (client && Number.isFinite(negociat) && negociat > 0) {
    return { pret: negociat, sursa: 'negociat' }
  }
  return { pret: standard.activ, sursa: 'standard' }
}

/**
 * Prețul standard plus starea încărcării. Cât `seIncarca` e `true`, prețul e cel de rezervă (35 lei/kg),
 * nu cel din Setări: ecranele arată un schelet în loc de preț și nu salvează cu el.
 */
export function usePretStandardStare(): { standard: PretStandard; seIncarca: boolean } {
  const { settings, isLoading } = useFarmSettings()
  return { standard: resolvePretStandard(settings), seIncarca: isLoading }
}

/** Ce se afișează în locul unui preț încă neîncărcat. */
export const PRET_SE_INCARCA = '…'

/**
 * Pragurile „Sigur?” ale fermei (promptul 38-financiar, §1): relative la prețul standard activ, cu cele fixe din
 * Setări unde există.
 */
export function praguriDinSetari(settings: FarmSettings | null | undefined): PraguriPret {
  return praguriPret(resolvePretStandard(settings).activ, {
    minim: settings?.pretPragMinim ?? null,
    maxim: settings?.pretPragMaxim ?? null,
  })
}

export function usePraguriPret(): PraguriPret {
  const { settings } = useFarmSettings()
  return praguriDinSetari(settings)
}
