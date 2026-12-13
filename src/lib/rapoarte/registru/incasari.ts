/**
 * Încasările unei vânzări (sau ale unei comenzi de material săditor), fiecare la ziua în care au intrat banii.
 *
 * Adevărul e în jurnal (`vanzari_incasari`, `vanzari_butasi_plati`), ținut de triggerele din migrarea promptului 43.
 * Vânzările neatinse de atunci nu au jurnal: se citesc de pe coloanele lor. Când jurnalul nu se potrivește cu suma
 * primită notată pe vânzare, contează vânzarea: ce lipsește se adaugă, ce e în plus se taie de la cel mai nou rând.
 * Sumele sunt în bani (întregi).
 */
import { isVanzareIncasata, vanzarePrimit } from '@/lib/vanzari/incasari'

import type { ButasiRegistru, IncasareJurnal, VanzareRegistru } from './tipuri'

export const inBani = (lei: unknown): number => Math.round((Number(lei) || 0) * 100)
export const ziIso = (valoare: string | null | undefined): string => String(valoare ?? '').slice(0, 10)

export interface Incasare {
  jurnal: IncasareJurnal | null
  data: string
  bani: number
  creat: string
}

const maiVeche = (a: Incasare, b: Incasare) =>
  a.data < b.data ? -1 : a.data > b.data ? 1 : a.creat < b.creat ? -1 : a.creat > b.creat ? 1 : 0

function dinJurnal(jurnal: readonly IncasareJurnal[]): Incasare[] {
  return jurnal
    .map((rand) => ({ jurnal: rand, data: ziIso(rand.data), bani: inBani(rand.suma_lei), creat: rand.created_at ?? '' }))
    .filter((rand) => rand.bani > 0)
    .sort(maiVeche)
}

function potriveste(randuri: Incasare[], total: number, lipsa: Omit<Incasare, 'bani' | 'jurnal'>): Incasare[] {
  const rezultat = randuri.map((rand) => ({ ...rand }))
  let diferenta = total - rezultat.reduce((suma, rand) => suma + rand.bani, 0)
  if (diferenta > 0) rezultat.push({ jurnal: null, ...lipsa, bani: diferenta })
  for (let i = rezultat.length - 1; i >= 0 && diferenta < 0; i -= 1) {
    const taiat = Math.min(rezultat[i].bani, -diferenta)
    rezultat[i].bani -= taiat
    diferenta += taiat
  }
  return rezultat.filter((rand) => rand.bani > 0).sort(maiVeche)
}

export function incasariVanzare(vanzare: VanzareRegistru, jurnal: readonly IncasareJurnal[] = []): Incasare[] {
  const primit = inBani(
    vanzarePrimit({
      status_plata: vanzare.status_plata ?? '',
      cantitate_kg: Number(vanzare.cantitate_kg) || 0,
      pret_lei_kg: Number(vanzare.pret_lei_kg) || 0,
      suma_incasata_partial_lei: vanzare.suma_incasata_partial_lei ?? null,
    }),
  )
  if (primit <= 0) return []
  const incasata = isVanzareIncasata(vanzare.status_plata)
  const creat = vanzare.created_at ?? ''
  const ziuaVanzarii = ziIso(vanzare.data)
  const ziuaPartii = ziIso(vanzare.data_incasare_partiala)
  const ziuaFinala = (incasata ? ziIso(vanzare.data_incasare) : ziuaPartii) || ziuaVanzarii

  const randuri = dinJurnal(jurnal)
  if (randuri.length === 0 && incasata) {
    const parte = inBani(vanzare.suma_incasata_partial_lei)
    if (parte > 0 && parte < primit && ziuaPartii && ziuaPartii !== ziuaFinala) {
      randuri.push({ jurnal: null, data: ziuaPartii, bani: parte, creat })
    }
  }
  return potriveste(randuri, primit, { data: ziuaFinala, creat })
}

/** Materialul săditor: avansul și plățile (`avans_suma` = tot ce a dat până acum), nu totalul de la livrare. */
export function incasariButasi(comanda: ButasiRegistru, jurnal: readonly IncasareJurnal[] = []): Incasare[] {
  const primit = inBani(comanda.avans_suma)
  if (primit <= 0) return []
  const randuri = dinJurnal(jurnal)
  // Fără migrare, plățile noi au rând, iar avansul de dinaintea lor nu: ziua lui s-a pierdut (`avans_data` e a ultimei
  // plăți), deci stă la ziua comenzii.
  const ziua = (randuri.length === 0 ? ziIso(comanda.avans_data) : '') || ziIso(comanda.data_comanda) || ziIso(comanda.created_at)
  return potriveste(randuri, primit, { data: ziua, creat: comanda.created_at ?? '' })
}
