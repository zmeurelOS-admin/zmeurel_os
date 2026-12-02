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

export interface RandPret {
  cantitateKg: number | null | undefined
  pretLeiKg: number | null | undefined
  /** Felul comenzii legate; lipsă = vânzare (comenzile vechi și vânzările fără comandă). */
  orderKind?: string | null
  /** `data_origin` al comenzii (magazinul poate da gratuit). */
  dataOrigin?: string | null
}

export function starePret(rand: Pick<RandPret, 'pretLeiKg' | 'orderKind' | 'dataOrigin'>): StarePret {
  const pret = Number(rand.pretLeiKg)
  if (Number.isFinite(pret) && pret > 0) return 'cu_pret'
  if (esteFelFaraBani(rand.orderKind)) return 'gratuit'
  if (isShopOrderOrigin(rand.dataOrigin)) return 'gratuit'
  return 'fara_pret'
}

export interface SumarFaraPret {
  faraPret: { numar: number; kg: number }
  gratuit: { numar: number; kg: number; peFel: Record<FelFaraBani | 'magazin', number> }
}

const round2 = (value: number) => Math.round(value * 100) / 100
const kgDin = (value: number | null | undefined) => {
  const kg = Number(value)
  return Number.isFinite(kg) && kg > 0 ? kg : 0
}

export function sumarFaraPret(randuri: readonly RandPret[]): SumarFaraPret {
  const sumar: SumarFaraPret = {
    faraPret: { numar: 0, kg: 0 },
    gratuit: { numar: 0, kg: 0, peFel: { cadou: 0, consum_propriu: 0, pierdere: 0, magazin: 0 } },
  }
  for (const rand of randuri) {
    const stare = starePret(rand)
    const kg = kgDin(rand.cantitateKg)
    if (stare === 'fara_pret') {
      sumar.faraPret.numar += 1
      sumar.faraPret.kg = round2(sumar.faraPret.kg + kg)
    } else if (stare === 'gratuit') {
      sumar.gratuit.numar += 1
      sumar.gratuit.kg = round2(sumar.gratuit.kg + kg)
      const fel = esteFelFaraBani(rand.orderKind) ? rand.orderKind : 'magazin'
      sumar.gratuit.peFel[fel] = round2(sumar.gratuit.peFel[fel] + kg)
    }
  }
  return sumar
}

/** Lista din Vânzări cu vânzările fără preț și cele gratuite, fiecare cu „Pune prețul”. */
export const LINK_FARA_PRET = '/vanzari?fara-pret=1'

/** Comenzile livrate ca rânduri de preț (Acasă le are deja încărcate; vânzarea legată dă kilogramele livrate). */
export function randuriDinComenziLivrate(
  comenzi: readonly {
    status?: string | null
    cantitate_kg?: number | null
    pret_per_kg?: number | null
    order_kind?: string | null
    data_origin?: string | null
    linked_vanzare?: { cantitate_kg?: number | null } | null
  }[],
): RandPret[] {
  return comenzi
    .filter((comanda) => comanda.status === 'livrata')
    .map((comanda) => ({
      cantitateKg: comanda.linked_vanzare?.cantitate_kg ?? comanda.cantitate_kg,
      pretLeiKg: comanda.pret_per_kg,
      orderKind: comanda.order_kind,
      dataOrigin: comanda.data_origin,
    }))
}
