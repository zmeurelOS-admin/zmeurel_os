/**
 * Citirea unui tabel de către un ecran al altui modul (promptul 46): Comenzile au nevoie de numele clienților, Recoltările
 * de culegători și parcele, Tratamentele de parcele. Din promptul 48, la fel pentru recoltări, tratamentele aplicate,
 * setările fermei și produse; din promptul 49, pentru mesajul WhatsApp.
 *
 * Drumul se alege DUPĂ DREPTURI, niciodată după „lista a venit goală”: o citire filtrată poate fi goală pe bună dreptate,
 * iar funcția minimă întoarce lista întreagă. Proprietarul și operatorul cu dreptul pe modul citesc tabelul; operatorul
 * fără el cheamă funcția minimă, iar apelantul aplică pe rezultat același filtru ca pe tabel. `tenant_settings` e al
 * proprietarului: orice operator cheamă funcția.
 *
 * Cât migrarea cu funcția (`20261213200000_…`, `20261217100000_…` sau `20261218100000_…`) nu e aplicată, funcția
 * lipsește și se citește tabelul, ca înainte.
 */
import type { FarmMemberModule } from '@/lib/farm-members/access'
import { citesteModulul, getDrepturiSesiune } from '@/lib/farm-members/drepturi-sesiune'
import { getSupabase } from '@/lib/supabase/client'
import type { Database } from '@/types/supabase'
import { rpcPePagini } from '@/lib/supabase/toate-randurile'

type FunctiaMinima =
  | 'clienti_pentru_comenzi'
  | 'culegatori_pentru_module'
  | 'parcele_pentru_module'
  | 'culturi_solar_pentru_module'
  | 'tratamente_vechi'
  | 'recoltari_pentru_module'
  | 'aplicari_pentru_module'
  | 'setari_pentru_module'
  | 'produse_pentru_comenzi'
  | 'mesaj_whatsapp_pentru_clienti'
type Raspuns<F extends FunctiaMinima> = Database['public']['Functions'][F]['Returns']
/** Rândul listei; la o funcție care întoarce o singură valoare (textul mesajului), chiar valoarea. */
export type RandMinim<F extends FunctiaMinima> = Raspuns<F> extends readonly (infer R)[] ? R : Raspuns<F>

/** Cine citește tabelul din spatele fiecărei funcții: operatorul cu oricare dintre module; lista goală = doar proprietarul. */
const CITESC_TABELUL: Record<FunctiaMinima, readonly FarmMemberModule[]> = {
  clienti_pentru_comenzi: ['clienti'],
  culegatori_pentru_module: ['culegatori'],
  parcele_pentru_module: ['parcele'],
  culturi_solar_pentru_module: ['parcele'],
  tratamente_vechi: ['activitati'],
  recoltari_pentru_module: ['recoltari', 'culegatori'],
  aplicari_pentru_module: ['tratamente'],
  setari_pentru_module: [],
  produse_pentru_comenzi: ['produse'],
  mesaj_whatsapp_pentru_clienti: [],
}

/**
 * Ordinea funcțiilor care întorc liste lungi, cu o coloană unică la urmă: limita de rânduri a serverului se aplică și
 * lor, deci peste ea se citesc pe pagini (promptul 53).
 */
const ORDINEA: Partial<Record<FunctiaMinima, ReadonlyArray<readonly [string, boolean]>>> = {
  clienti_pentru_comenzi: [['nume_client', true], ['id', true]],
  culegatori_pentru_module: [['nume_prenume', true], ['id', true]],
  parcele_pentru_module: [['created_at', false], ['id', true]],
  culturi_solar_pentru_module: [['created_at', true], ['id', true]],
  tratamente_vechi: [['data_aplicare', false], ['created_at', false], ['id', true]],
  recoltari_pentru_module: [['data', false], ['parcela_id', true]],
  aplicari_pentru_module: [['created_at', false], ['id', true]],
}

const functiaLipseste = (error: { code?: string }) => error.code === 'PGRST202' || error.code === '42883'

export async function citesteDupaDrepturi<F extends FunctiaMinima, T>(
  functia: F,
  drumuri: {
    /** Citirea de până acum, cu filtrele ei. */
    tabel: () => Promise<T>
    /** Același rezultat din lista minimă: aici se repetă filtrele. O singură valoare vine ca listă cu un element, `null` ca listă goală. */
    minim: (randuri: RandMinim<F>[]) => T | Promise<T>
  },
): Promise<T> {
  const supabase = getSupabase()
  const drepturi = await getDrepturiSesiune(supabase)
  if (!drepturi.operator || CITESC_TABELUL[functia].some((modul) => citesteModulul(drepturi, modul))) return drumuri.tabel()

  const ordine = ORDINEA[functia]
  const { data, error } = ordine ? await rpcPePagini(() => supabase.rpc(functia), ordine) : await supabase.rpc(functia)
  if (error) {
    if (functiaLipseste(error)) return drumuri.tabel()
    throw error
  }
  const randuri: unknown[] = Array.isArray(data) ? data : data == null ? [] : [data]
  return drumuri.minim(randuri as RandMinim<F>[])
}
