/**
 * Citirea unui tabel de către un ecran al altui modul (promptul 46): Comenzile au nevoie de numele clienților, Recoltările
 * de culegători și parcele, Tratamentele de parcele.
 *
 * Drumul se alege DUPĂ DREPTURI, niciodată după „lista a venit goală”: o citire filtrată poate fi goală pe bună dreptate,
 * iar funcția minimă întoarce lista întreagă. Proprietarul și operatorul cu dreptul pe modul citesc tabelul; operatorul
 * fără el cheamă funcția minimă, iar apelantul aplică pe rezultat același filtru ca pe tabel.
 *
 * Cât migrarea `20261213200000_operator_drum_minim.sql` nu e aplicată, funcția lipsește și tabelul e încă deschis: se
 * citește el, ca înainte.
 */
import type { FarmMemberModule } from '@/lib/farm-members/access'
import { citesteModulul, getDrepturiSesiune } from '@/lib/farm-members/drepturi-sesiune'
import { getSupabase } from '@/lib/supabase/client'
import type { Database } from '@/types/supabase'

type FunctiaMinima = 'clienti_pentru_comenzi' | 'culegatori_pentru_module' | 'parcele_pentru_module' | 'tratamente_vechi'
export type RandMinim<F extends FunctiaMinima> = Database['public']['Functions'][F]['Returns'][number]

/** Al cui e tabelul din spatele fiecărei funcții. */
const MODULUL: Record<FunctiaMinima, FarmMemberModule> = {
  clienti_pentru_comenzi: 'clienti',
  culegatori_pentru_module: 'culegatori',
  parcele_pentru_module: 'parcele',
  tratamente_vechi: 'activitati',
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
  if (citesteModulul(await getDrepturiSesiune(supabase), MODULUL[functia])) return drumuri.tabel()

  const { data, error } = await supabase.rpc(functia)
  if (error) {
    if (functiaLipseste(error)) return drumuri.tabel()
    throw error
  }
  return drumuri.minim((data ?? []) as unknown as RandMinim<F>[])
}
