/**
 * Vânzări fără preț și vânzări gratuite (promptul 38-financiar, §1).
 *
 * Vânzările se creează doar din livrarea unei comenzi, cu prețul comenzii. Felul comenzii spune dacă prețul 0 e
 * voit:
 * - „Vânzare” (`manual`) cu preț 0 = **fără preț**: o greșeală de corectat („X kg vândute fără preț”);
 * - „Gratuit / cadou”, „Consum propriu”, „Pierdere” = **gratuite**: corecte, dar ies din venituri, din kg vândute
 *   și din prețul mediu și apar separat în rapoarte;
 * - o comandă din magazin la 0 lei = gratuită (magazinul poate da gratuit, are fluxul lui).
 *
 * Funcții pure.
 */
import { isShopOrderOrigin } from '@/lib/comenzi/unified-orders'
import { round2 } from '@/lib/format-ro'

export const FELURI_FARA_BANI = ['cadou', 'consum_propriu', 'pierdere'] as const
export type FelFaraBani = (typeof FELURI_FARA_BANI)[number]

export const ETICHETA_FEL_FARA_BANI: Record<FelFaraBani, string> = {
  cadou: 'Gratuit / cadou',
  consum_propriu: 'Consum propriu',
  pierdere: 'Pierdere',
}

/** Propoziția de sub fiecare motiv, în formularul comenzii. */
export const EXPLICATIE_FEL_FARA_BANI: Record<FelFaraBani, string> = {
  cadou: 'Se livrează ca orice comandă, cu 0 lei. Nu intră la venituri.',
  consum_propriu: 'Pentru casă. Kilogramele se scad din stoc imediat ce salvezi. Nu intră la venituri.',
  pierdere: 'Fructe stricate sau aruncate. Kilogramele se scad din stoc imediat ce salvezi. Nu intră la venituri.',
}

export function esteFelFaraBani(kind: string | null | undefined): kind is FelFaraBani {
  return (FELURI_FARA_BANI as readonly string[]).includes(String(kind ?? ''))
}

/** Felurile care se închid pe loc, fără livrare: kilogramele se scad din stoc la salvare. */
export function seInchidePeLoc(kind: string | null | undefined): boolean {
  return kind === 'consum_propriu' || kind === 'pierdere'
}

export type StarePret = 'cu_pret' | 'fara_pret' | 'gratuit'

interface RandPret {
  pretLeiKg: number | null | undefined
  /** Felul comenzii legate; lipsă = vânzare (comenzile vechi și vânzările fără comandă). */
  orderKind?: string | null
  /** `data_origin` al comenzii (magazinul poate da gratuit). */
  dataOrigin?: string | null
}

export function starePret(rand: RandPret): StarePret {
  const pret = Number(rand.pretLeiKg)
  if (Number.isFinite(pret) && pret > 0) return 'cu_pret'
  if (esteFelFaraBani(rand.orderKind)) return 'gratuit'
  if (isShopOrderOrigin(rand.dataOrigin)) return 'gratuit'
  return 'fara_pret'
}

/** Ce trebuie de la o vânzare ca să se știe dacă are preț. */
export interface VanzareDePret {
  comanda_id?: string | null
  cantitate_kg: number | null
  pret_lei_kg: number | null
  data?: string | null
}

/** Comanda din spatele vânzării: felul și de unde a venit. */
export interface ComandaDePret {
  id: string
  order_kind?: string | null
  data_origin?: string | null
}

/** Starea prețului unei vânzări, cu felul comenzii ei; vânzarea fără comandă la 0 lei e „fără preț”. */
export function starePretVanzare(
  vanzare: Pick<VanzareDePret, 'pret_lei_kg'>,
  comanda: Pick<ComandaDePret, 'order_kind' | 'data_origin'> | null | undefined,
): StarePret {
  return starePret({ pretLeiKg: vanzare.pret_lei_kg, orderKind: comanda?.order_kind, dataOrigin: comanda?.data_origin })
}

export interface GrupFaraBani<T> {
  vanzari: T[]
  kg: number
}

const kgTotal = (vanzari: readonly VanzareDePret[]) =>
  round2(vanzari.reduce((total, vanzare) => total + Math.max(0, Number(vanzare.cantitate_kg) || 0), 0))

/**
 * Vânzările la 0 lei, împărțite în „fără preț” (de corectat) și gratuite, cu kilogramele lor. Singura socoteală
 * pentru Vânzări → „Fără bani” și pentru rândul din Acasă (promptul 41): pornește de la vânzări, deci intră și cele
 * fără comandă; o comandă livrată are vânzarea ei și nu se numără de două ori.
 */
export function vanzariFaraBani<T extends VanzareDePret>(
  vanzari: readonly T[],
  comenzi: readonly ComandaDePret[],
): { faraPret: GrupFaraBani<T>; gratuite: GrupFaraBani<T> } {
  const comandaById = new Map(comenzi.map((comanda) => [comanda.id, comanda]))
  const faraPret: T[] = []
  const gratuite: T[] = []
  for (const vanzare of vanzari) {
    const stare = starePretVanzare(vanzare, vanzare.comanda_id ? comandaById.get(vanzare.comanda_id) : null)
    if (stare === 'fara_pret') faraPret.push(vanzare)
    else if (stare === 'gratuit') gratuite.push(vanzare)
  }
  return { faraPret: { vanzari: faraPret, kg: kgTotal(faraPret) }, gratuite: { vanzari: gratuite, kg: kgTotal(gratuite) } }
}

/** Vânzările unui an calendaristic, după data vânzării. */
export function vanzariDinAn<T extends Pick<VanzareDePret, 'data'>>(vanzari: readonly T[], an: string): T[] {
  return vanzari.filter((vanzare) => String(vanzare.data ?? '').startsWith(`${an}-`))
}

/** Lista din Vânzări cu vânzările fără preț și cele gratuite, fiecare cu „Pune prețul”. */
export const LINK_FARA_PRET = '/vanzari?fara-pret=1'
