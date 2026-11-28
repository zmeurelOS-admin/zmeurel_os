/**
 * Datele profitului estimat pe parcelă (promptul 35, §8; mutate aici în promptul 36, §A6 ca să le folosească și fișa
 * parcelei): mișcările din Magazie și parcela fiecărei ieșiri (ieșirea → produsul aplicării → aplicarea, câte una pe
 * parcelă). Primește clientul Supabase (pe server în Rapoarte, în browser în fișa parcelei); RLS-ul proprietarului e
 * același. Fără migrare. Funcția de calcul rămâne `profitPeParcele` (`profit-parcela.ts`).
 */
import type { MiscareStoc } from '@/lib/magazie/stoc'

import { profitPeParcele, type IesireMagazieParcela, type ProfitPeParcele, type RandProfitParcela } from './profit-parcela'
import type { CheltuialaRaport, ParcelaRaport, RecoltareRaport, VanzareRaport } from './raport'

type Raspuns = PromiseLike<{ data: unknown; error: unknown }>

/** Ce îi trebuie din clientul Supabase (merge cu cel de server și cu cel din browser). */
export interface ClientCitireProfit {
  from: (table: string) => {
    select: (columns: string) => Raspuns & {
      in: (column: string, values: string[]) => Raspuns
      gte: (column: string, value: string) => { lte: (column: string, value: string) => Raspuns }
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
export async function citesteMagazieSiIesiri(supabase: ClientCitireProfit): Promise<{ magazieMiscari: MiscareStoc[]; iesiriParcele: IesireMagazieParcela[] }> {
  const magazie = await supabase.from('magazie_miscari').select('produs_id,tip,cantitate,data,created_at,pret_total_lei,aplicare_produs_id')
  if (magazie.error) return { magazieMiscari: [], iesiriParcele: [] }
  const randuri = (magazie.data ?? []) as Array<Record<string, unknown>>
  const magazieMiscari: MiscareStoc[] = randuri.map((row) => ({
    produs_id: String(row.produs_id),
    tip: row.tip as MiscareStoc['tip'],
    cantitate: Number(row.cantitate) || 0,
    data: String(row.data ?? '').slice(0, 10),
    created_at: (row.created_at as string | null) ?? null,
    pret_total_lei: row.pret_total_lei === null || row.pret_total_lei === undefined ? null : Number(row.pret_total_lei),
  }))

  const iesiri = randuri.filter((row) => row.tip === 'iesire_tratament' && row.aplicare_produs_id)
  if (iesiri.length === 0) return { magazieMiscari, iesiriParcele: [] }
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
  return { magazieMiscari, iesiriParcele }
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

/** Datele și calculul pentru un an întreg (1 ianuarie – 31 decembrie), cum face Bani pe „Anul”. */
export async function citesteProfitAn(supabase: ClientCitireProfit, an: number): Promise<ProfitPeParcele> {
  const start = `${an}-01-01`
  const end = `${an}-12-31`
  const citeste = async <T>(tabel: string, coloane: string, coloanaData: string): Promise<T[]> => {
    const { data, error } = await supabase.from(tabel).select(coloane).gte(coloanaData, start).lte(coloanaData, end)
    if (error) throw error instanceof Error ? error : new Error('Datele profitului nu s-au putut citi.')
    return (data ?? []) as T[]
  }
  const [recoltari, vanzari, cheltuieli, parceleRaspuns, magazie] = await Promise.all([
    citeste<RecoltareRaport>('recoltari', 'id,data,parcela_id,culegator_id,kg_cal1,kg_cal2,valoare_munca_lei', 'data'),
    // Toate vânzările, ca în Rapoarte: prețul mediu le numără la ziua încasării (`pretMediuIncasat`), care poate fi
    // în alt an decât vânzarea.
    (async () => {
      const { data, error } = await supabase.from('vanzari').select('id,data,client_id,cantitate_kg,pret_lei_kg,status_plata,data_incasare')
      if (error) throw new Error('Vânzările nu s-au putut citi.')
      return (data ?? []) as VanzareRaport[]
    })(),
    citeste<CheltuialaRaport>('cheltuieli_diverse', 'id,data,categorie,suma_lei', 'data'),
    supabase.from('parcele').select('id,nume_parcela,nr_plante,rol'),
    citesteMagazieSiIesiri(supabase),
  ])
  if (parceleRaspuns.error) throw new Error('Parcelele nu s-au putut citi.')
  return profitPeParcele({
    recoltari,
    parcele: (parceleRaspuns.data ?? []) as ParcelaRaport[],
    vanzari,
    cheltuieli,
    miscariMagazie: magazie.magazieMiscari,
    iesiri: magazie.iesiriParcele,
    start,
    end,
  })
}
