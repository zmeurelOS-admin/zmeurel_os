/**
 * Recoltările pe desktop (promptul 36, §A5): zilele anului (lista din stânga) și tabelul tuturor cântăririlor anului.
 * Pur, testat. Kilogramele și banii se adună ca în ziua de pe telefon (cal. I + cal. II; plata = `valoare_munca_lei`).
 */
import type { Recoltare } from '@/lib/supabase/queries/recoltari'

const num = (value: unknown) => {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}
const rotunjeste = (value: number) => Math.round(value * 100) / 100

export interface ZiRecoltare {
  zi: string
  kg: number
  culegatori: number
  lei: number
}

/** Zilele cu recoltări din anul dat, de la cea mai nouă. */
export function zileRecoltare(recoltari: readonly Pick<Recoltare, 'data' | 'kg_cal1' | 'kg_cal2' | 'valoare_munca_lei' | 'culegator_id'>[], an: number): ZiRecoltare[] {
  const peZi = new Map<string, { kg: number; lei: number; culegatori: Set<string> }>()
  for (const recoltare of recoltari) {
    const zi = String(recoltare.data ?? '').slice(0, 10)
    if (!zi.startsWith(`${an}-`)) continue
    const intrare = peZi.get(zi) ?? { kg: 0, lei: 0, culegatori: new Set<string>() }
    intrare.kg += num(recoltare.kg_cal1) + num(recoltare.kg_cal2)
    intrare.lei += num(recoltare.valoare_munca_lei)
    intrare.culegatori.add(recoltare.culegator_id ?? 'fara')
    peZi.set(zi, intrare)
  }
  return [...peZi.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([zi, intrare]) => ({ zi, kg: rotunjeste(intrare.kg), culegatori: intrare.culegatori.size, lei: rotunjeste(intrare.lei) }))
}

/**
 * Zilele din lista de desktop: anul în curs; cât timp el e gol, anul dinainte (promptul 55). Azi apare mereu sus, ca
 * să poți nota și într-o zi fără recoltări. `anCurent` = doar zilele anului în curs, pentru cifrele din antet.
 */
export function zileLista(recoltari: Parameters<typeof zileRecoltare>[0], todayIso: string | null, an: number): { an: number; zile: ZiRecoltare[]; anCurent: ZiRecoltare[] } {
  const anCurent = zileRecoltare(recoltari, an)
  const trecute = anCurent.length === 0 ? zileRecoltare(recoltari, an - 1) : []
  const anLista = trecute.length > 0 ? an - 1 : an
  const lista = trecute.length > 0 ? trecute : anCurent
  const zile = todayIso && !lista.some((zi) => zi.zi === todayIso) ? [{ zi: todayIso, kg: 0, culegatori: 0, lei: 0 }, ...lista] : lista
  return { an: anLista, zile, anCurent }
}

export interface RandTabelRecoltare {
  id: string
  zi: string
  parcela: string
  culegator: string
  cal1: number
  cal2: number
  lei: number
}

/** Cântăririle anului, de la cea mai nouă (în aceeași zi, după ora notării). */
export function randuriTabelRecoltari(
  recoltari: readonly Recoltare[],
  { an, numeParcele, numeCulegatori }: { an: number; numeParcele: ReadonlyMap<string, string>; numeCulegatori: ReadonlyMap<string, string> },
): RandTabelRecoltare[] {
  return recoltari
    .filter((recoltare) => String(recoltare.data ?? '').startsWith(`${an}-`))
    .sort((a, b) => b.data.localeCompare(a.data) || b.created_at.localeCompare(a.created_at))
    .map((recoltare) => ({
      id: recoltare.id,
      zi: recoltare.data.slice(0, 10),
      parcela: (recoltare.parcela_id ? numeParcele.get(recoltare.parcela_id) : undefined) ?? 'Parcelă necunoscută',
      culegator: (recoltare.culegator_id ? numeCulegatori.get(recoltare.culegator_id) : undefined) ?? 'Fără culegător',
      cal1: rotunjeste(num(recoltare.kg_cal1)),
      cal2: rotunjeste(num(recoltare.kg_cal2)),
      lei: rotunjeste(num(recoltare.valoare_munca_lei)),
    }))
}

/** Totalurile coloanelor din tabel. */
export function totaluriRecoltari(randuri: readonly RandTabelRecoltare[]): { cal1: number; cal2: number; lei: number } {
  return randuri.reduce(
    (total, rand) => ({ cal1: rotunjeste(total.cal1 + rand.cal1), cal2: rotunjeste(total.cal2 + rand.cal2), lei: rotunjeste(total.lei + rand.lei) }),
    { cal1: 0, cal2: 0, lei: 0 },
  )
}
