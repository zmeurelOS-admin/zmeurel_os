/**
 * Citirea unui tabel de către un ecran al altui modul (promptul 46): Comenzile au nevoie de numele clienților, Recoltările
 * de culegători și parcele, Tratamentele de parcele. Din promptul 48, la fel pentru recoltări, tratamentele aplicate,
 * setările fermei și produse.
 *
 * Drumul se alege DUPĂ DREPTURI, niciodată după „lista a venit goală”: o citire filtrată poate fi goală pe bună dreptate,
 * iar funcția minimă întoarce lista întreagă. Proprietarul și operatorul cu dreptul pe modul citesc tabelul; operatorul
 * fără el cheamă funcția minimă, iar apelantul aplică pe rezultat același filtru ca pe tabel. `tenant_settings` e al
 * proprietarului: orice operator cheamă funcția.
 *
 * Cât migrarea cu funcția (`20261213200000_…` sau `20261217100000_…`) nu e aplicată, funcția lipsește și tabelul e încă
 * deschis: se citește el, ca înainte.
 */
import type { FarmMemberModule } from '@/lib/farm-members/access'
import { citesteModulul, getDrepturiSesiune } from '@/lib/farm-members/drepturi-sesiune'
import { getSupabase } from '@/lib/supabase/client'
import type { Database } from '@/types/supabase'

type FunctiaMinima =
  | 'clienti_pentru_comenzi'
  | 'culegatori_pentru_module'
  | 'parcele_pentru_module'
  | 'tratamente_vechi'
  | 'recoltari_pentru_module'
  | 'aplicari_pentru_module'
  | 'setari_pentru_module'
  | 'produse_pentru_comenzi'
export type RandMinim<F extends FunctiaMinima> = Database['public']['Functions'][F]['Returns'][number]

/** Cine citește tabelul din spatele fiecărei funcții: operatorul cu oricare dintre module; lista goală = doar proprietarul. */
const CITESC_TABELUL: Record<FunctiaMinima, readonly FarmMemberModule[]> = {
  clienti_pentru_comenzi: ['clienti'],
  culegatori_pentru_module: ['culegatori'],
  parcele_pentru_module: ['parcele'],
  tratamente_vechi: ['activitati'],
  recoltari_pentru_module: ['recoltari', 'culegatori'],
  aplicari_pentru_module: ['tratamente'],
  setari_pentru_module: [],
  produse_pentru_comenzi: ['produse'],
}

const functiaLipseste = (error: { code?: string }) => error.code === 'PGRST202' || error.code === '42883'

export async function citesteDupaDrepturi<F extends FunctiaMinima, T>(
  functia: F,
  drumuri: {
    /** Citirea de până acum, cu filtrele ei. */
    tabel: () => Promise<T>
    /** Același rezultat din lista minimă: aici se repetă filtrele. */
    minim: (randuri: RandMinim<F>[]) => T
  },
): Promise<T> {
  const supabase = getSupabase()
  const drepturi = await getDrepturiSesiune(supabase)
  if (!drepturi.operator || CITESC_TABELUL[functia].some((modul) => citesteModulul(drepturi, modul))) return drumuri.tabel()

  const { data, error } = await supabase.rpc(functia)
  if (error) {
    if (functiaLipseste(error)) return drumuri.tabel()
    throw error
  }
  return drumuri.minim((data ?? []) as unknown as RandMinim<F>[])
}
