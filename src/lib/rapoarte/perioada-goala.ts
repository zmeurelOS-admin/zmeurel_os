/**
 * „Perioadă goală” (promptul 55): nimic în interval la recoltări, vânzări, comenzi livrate, cheltuieli, investiții și
 * butași livrați. Aceeași regulă pentru „Bani și rapoarte” și pentru raportul anual: în locul zerourilor apare
 * „nu e nimic notat încă”, cu drumul spre ultimul an cu date. Funcții pure, testate.
 */
import { butasiRevenueDate, type ButasiRevenueSource } from '@/lib/vanzari-butasi/revenue'

type CuData = readonly { data: string | null }[]

export interface DatePerioada {
  recoltari: CuData
  vanzari: CuData
  comenzi?: readonly { status: string | null; data_livrare: string | null; data_comanda?: string | null }[]
  cheltuieli: CuData
  investitii: CuData
  butasi?: readonly ButasiRevenueSource[]
}

function zileCuDate(date: DatePerioada): string[] {
  const zile: (string | null | undefined)[] = [
    ...[date.recoltari, date.vanzari, date.cheltuieli, date.investitii].flatMap((lista) => lista.map((rand) => rand.data)),
    ...(date.comenzi ?? []).filter((comanda) => comanda.status === 'livrata').map((comanda) => comanda.data_livrare ?? comanda.data_comanda),
    ...(date.butasi ?? []).map((comanda) => butasiRevenueDate(comanda)),
  ]
  return zile.map((zi) => String(zi ?? '').slice(0, 10)).filter(Boolean)
}

export interface StarePerioada {
  /** Nimic în intervalul ales. */
  goala: boolean
  /** Cel mai nou an cu date, până la anul de azi; `null` = ferma n-are nimic notat. */
  ultimulAn: number | null
}

export function starePerioada(date: DatePerioada, perioada: { start: string; end: string }, azi: string): StarePerioada {
  const zile = zileCuDate(date)
  const anAzi = Number(azi.slice(0, 4))
  const ani = zile.map((zi) => Number(zi.slice(0, 4))).filter((an) => an <= anAzi)
  return {
    goala: !zile.some((zi) => zi >= perioada.start && zi <= perioada.end),
    ultimulAn: ani.length > 0 ? Math.max(...ani) : null,
  }
}
