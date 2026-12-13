/**
 * Datele profitului estimat pe parcelă (promptul 35, §8; mutate aici în promptul 36, §A6 ca să le folosească și fișa
 * parcelei): mișcările din Magazie și parcela fiecărei ieșiri (ieșirea → produsul aplicării → aplicarea, câte una pe
 * parcelă). Primește clientul Supabase (pe server în Rapoarte, în browser în fișa parcelei); RLS-ul proprietarului e
 * același. Funcția de calcul rămâne `profitPeParcele` (`profit-parcela.ts`). Din promptul 44, citirea pe toți anii
 * (`citesteDateProfit`) merge pe pagini, iar coloanele noi se cer doar când există.
 */
import type { MiscareStoc } from '@/lib/magazie/stoc'
import { toateRandurile, type ClientCitire } from '@/lib/supabase/toate-randurile'

import type { InvestitieRaport } from './investitii'
import {
  profitPeAni,
  type DateProfit,
  type IesireMagazieParcela,
  type PlanteSezon,
  type ProfitAn,
  type ProfitPeParcele,
  type RandProfitParcela,
} from './profit-parcela'
import type { CheltuialaRaport, ParcelaRaport, RecoltareRaport, VanzareRaport } from './raport'

type Raspuns = PromiseLike<{ data: unknown; error: unknown }>

/** Ce îi trebuie din clientul Supabase (merge cu cel de server și cu cel din browser). */
export interface ClientCitireProfit {
  from: (table: string) => {
    select: (columns: string) => Raspuns & {
      in: (column: string, values: string[]) => Raspuns
    }
  }
}

async function inBucati<T>(ids: string[], citeste: (bucata: string[]) => Raspuns): Promise<T[]> {
  const rezultat: T[] = []
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await citeste(ids.slice(i, i + 200))
    if (error) return []
    rezultat.push(...((data ?? []) as T[]))
  }
  return rezultat
}

/** Mișcările din Magazie cu prețuri și ieșirile cu parcela lor. Fără tabel (fără migrare) sau la operator: liste goale. */
export async function citesteMagazieSiIesiri(
  supabase: ClientCitireProfit,
): Promise<{ magazieMiscari: MiscareStoc[]; iesiriParcele: IesireMagazieParcela[]; cheltuieliMagazie: string[] }> {
  let randuri: Array<Record<string, unknown>>
  try {
    randuri = await toateRandurile<Record<string, unknown>>(
      supabase as unknown as ClientCitire,
      'magazie_miscari',
      'produs_id,tip,cantitate,data,created_at,pret_total_lei,aplicare_produs_id,cheltuiala_id',
    )
  } catch {
    return { magazieMiscari: [], iesiriParcele: [], cheltuieliMagazie: [] }
  }
  const magazieMiscari: MiscareStoc[] = randuri.map((row) => ({
    produs_id: String(row.produs_id),
    tip: row.tip as MiscareStoc['tip'],
    cantitate: Number(row.cantitate) || 0,
    data: String(row.data ?? '').slice(0, 10),
    created_at: (row.created_at as string | null) ?? null,
    pret_total_lei: row.pret_total_lei === null || row.pret_total_lei === undefined ? null : Number(row.pret_total_lei),
  }))
  const cheltuieliMagazie = randuri.flatMap((row) => (row.cheltuiala_id ? [String(row.cheltuiala_id)] : []))

  const iesiri = randuri.filter((row) => row.tip === 'iesire_tratament' && row.aplicare_produs_id)
  if (iesiri.length === 0) return { magazieMiscari, iesiriParcele: [], cheltuieliMagazie }
  const produse = await inBucati<{ id: string; aplicare_id: string }>(
    [...new Set(iesiri.map((row) => String(row.aplicare_produs_id)))],
    (bucata) => supabase.from('aplicari_tratament_produse').select('id,aplicare_id').in('id', bucata),
  )
  const aplicarePeProdus = new Map(produse.map((row) => [row.id, row.aplicare_id]))
  const aplicari = await inBucati<{ id: string; parcela_id: string | null }>(
    [...new Set(produse.map((row) => row.aplicare_id))],
    (bucata) => supabase.from('aplicari_tratament').select('id,parcela_id').in('id', bucata),
  )
  const parcelaPeAplicare = new Map(aplicari.map((row) => [row.id, row.parcela_id]))
  const iesiriParcele = iesiri.map((row) => ({
    produs_id: String(row.produs_id),
    cantitate: Number(row.cantitate) || 0,
    data: String(row.data ?? '').slice(0, 10),
    parcela_id: parcelaPeAplicare.get(aplicarePeProdus.get(String(row.aplicare_produs_id)) ?? '') ?? null,
  }))
  return { magazieMiscari, iesiriParcele, cheltuieliMagazie }
}

export interface ProfitParcela {
  /** Rândul parcelei; `null` dacă parcela nu e în calcul (personală sau ștearsă). */
  rand: RandProfitParcela | null
  pretMediuKg: number | null
  /** Cheltuielile comune ale fermei în perioadă, neîmpărțite pe parcele. */
  comune: number
}

/** Rândul unei parcele din același calcul ca în Bani (`profitPeParcele`). Pur, testat. */
export function profitParcela(profit: ProfitPeParcele, parcelaId: string): ProfitParcela {
  return { rand: profit.parcele.find((rand) => rand.id === parcelaId) ?? null, pretMediuKg: profit.pretMediuKg, comune: profit.comune }
}

/** Ce coloane din migrarea 44 există (din `schema-features`): fără ele nu se cer. */
export interface ColoaneProfit {
  cheltuieliParcela: boolean
  estimareParcela: boolean
}

export interface DateProfitAni extends DateProfit {
  planteSezon: PlanteSezon[]
}

export const COLOANE_PARCELE_PROFIT = 'id,nume_parcela,nr_plante,rol,suprafata_m2,an_plantare,status,status_operational'

/** Tot ce trebuie pentru tabelul pe ani, citit pe pagini (fără limita de 1.000 de rânduri). Doar proprietarul. */
export async function citesteDateProfit(supabase: ClientCitireProfit, coloane: ColoaneProfit): Promise<DateProfitAni> {
  const client = supabase as unknown as ClientCitire
  const [recoltari, vanzari, cheltuieli, parcele, investitii, planteSezon, magazie] = await Promise.all([
    toateRandurile<RecoltareRaport>(client, 'recoltari', 'id,data,parcela_id,culegator_id,kg_cal1,kg_cal2,valoare_munca_lei'),
    // Toate vânzările: prețul mediu le numără la ziua încasării, care poate fi în alt an decât vânzarea.
    toateRandurile<VanzareRaport>(client, 'vanzari', 'id,data,client_id,cantitate_kg,pret_lei_kg,status_plata,data_incasare'),
    toateRandurile<CheltuialaRaport>(client, 'cheltuieli_diverse', `id,data,categorie,suma_lei,descriere${coloane.cheltuieliParcela ? ',parcela_id' : ''}`),
    toateRandurile<ParcelaRaport>(client, 'parcele', COLOANE_PARCELE_PROFIT),
    toateRandurile<InvestitieRaport>(client, 'investitii', 'id,data,categorie,suma_lei,parcela_id'),
    coloane.estimareParcela ? toateRandurile<PlanteSezon>(client, 'configurari_parcela_sezon', 'parcela_id,an,nr_plante_sezon') : Promise.resolve([]),
    citesteMagazieSiIesiri(supabase),
  ])
  return {
    recoltari,
    vanzari,
    cheltuieli,
    parcele,
    investitii,
    planteSezon,
    miscariMagazie: magazie.magazieMiscari,
    iesiri: magazie.iesiriParcele,
    cheltuieliMagazie: magazie.cheltuieliMagazie,
  }
}

/** Datele și calculul pe toți anii cu date. */
export async function citesteProfitAni(supabase: ClientCitireProfit, azi: string, coloane: ColoaneProfit): Promise<ProfitAn[]> {
  return profitPeAni({ ...(await citesteDateProfit(supabase, coloane)), azi })
}
