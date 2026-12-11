/**
 * Fișa de desktop a unui produs din Magazie (promptul 39, §1): grila detaliilor și rândurile tabelului mișcărilor,
 * din aceleași date ca fișa de telefon (stocul din `magazie_stoc`, mișcările din `magazie_miscari_produs`). Prețurile
 * apar doar pentru proprietar. Funcții pure.
 */
import { formatLei } from '@/lib/format-ro'
import { ETICHETA_TIP, tipDinAplicare } from '@/lib/tratamente/model'
import { ziCuDataRo } from '@/lib/tratamente/zile'

import { pretPeUnitate, textPretPeUnitate } from './bani'
import { textAplicariRamase, type StocProdus } from './stoc'
import { formatCantitateStoc, type UnitateStoc } from './unitati'

/** Ce are nevoie fișa dintr-o mișcare (`MiscareProdus` din `queries/magazie`). */
export interface MiscareFisa {
  id: string
  tip: 'intrare' | 'iesire_tratament' | 'corectie' | 'nescazut'
  cantitate: number | null
  data: string | null
  pret_total_lei: number | null
  furnizor: string | null
  cheltuiala_id: string | null
  aplicare_id: string | null
  metoda_aplicare: string | null
  parcela_nume: string | null
  nota: string | null
  cantitate_aplicare: string | null
}

export interface ElementGrilaProdus {
  cheie: string
  eticheta: string
  valoare: string
  ton?: 'avertizare' | 'pericol'
}

export interface RandMiscare {
  cheie: string
  data: string
  felul: string
  cantitate: string
  detalii: string
  /** Doar la proprietar și doar la intrări cu preț. */
  pret: string | null
  /** Ieșirile duc la tratamentul lor. */
  aplicareId: string | null
  ton?: 'avertizare'
}

const FELUL: Record<MiscareFisa['tip'], string> = {
  intrare: 'Cumpărat',
  iesire_tratament: 'Tratament',
  corectie: 'Corecție',
  nescazut: 'Nescăzut',
}

const metoda = (value: string | null) => ETICHETA_TIP[tipDinAplicare({ metoda_aplicare: value, produs: null, produse: [] })]

export function textPrag(rand: Pick<StocProdus, 'prag' | 'doza_ultima' | 'unitate'>): string {
  if (rand.prag !== null) return formatCantitateStoc(rand.prag, rand.unitate)
  return rand.doza_ultima ? `implicit, ${formatCantitateStoc(rand.doza_ultima, rand.unitate)}` : 'implicit'
}

export function grilaProdus(rand: StocProdus, esteProprietar: boolean): ElementGrilaProdus[] {
  const ajunge = textAplicariRamase(rand.aplicari_ramase)
  const elemente: ElementGrilaProdus[] = [
    {
      cheie: 'stoc',
      eticheta: 'În magazie',
      valoare: formatCantitateStoc(rand.stoc, rand.unitate),
      ton: rand.stoc < 0 ? 'pericol' : rand.pe_terminate ? 'avertizare' : undefined,
    },
    { cheie: 'ajunge', eticheta: 'Ajunge', valoare: ajunge ? ajunge.replace(/^ajunge /, '') : '—', ton: rand.aplicari_ramase !== null && rand.aplicari_ramase < 0.5 ? 'avertizare' : undefined },
    { cheie: 'prag', eticheta: 'Prag „pe terminate”', valoare: textPrag(rand) },
    { cheie: 'ultima', eticheta: 'Ultima mișcare', valoare: rand.ultima_miscare ? ziCuDataRo(rand.ultima_miscare) : '—' },
  ]
  if (esteProprietar) {
    elemente.push(
      { cheie: 'valoare', eticheta: 'Valoarea', valoare: rand.valoare !== null ? formatLei(rand.valoare) : '—' },
      { cheie: 'pret', eticheta: 'Preț mediu', valoare: rand.pret_mediu !== null ? textPretPeUnitate(rand.pret_mediu, rand.unitate) : '—' },
    )
  }
  return elemente
}

/** Mișcările ca rânduri de tabel, în ordinea primită (cele mai noi întâi, ca pe telefon). */
export function randuriMiscari(miscari: readonly MiscareFisa[], unitate: UnitateStoc | null, esteProprietar: boolean): RandMiscare[] {
  return miscari.map((miscare) => {
    const cantitate =
      miscare.tip === 'nescazut' ? '—' : formatCantitateStoc(miscare.cantitate ?? 0, unitate, true)
    let detalii: string
    if (miscare.tip === 'intrare') {
      detalii = [miscare.furnizor, esteProprietar && miscare.cheltuiala_id ? 'la cheltuieli' : null].filter(Boolean).join(' · ')
    } else if (miscare.tip === 'iesire_tratament') {
      detalii = [metoda(miscare.metoda_aplicare), miscare.parcela_nume].filter(Boolean).join(' · ')
    } else if (miscare.tip === 'corectie') {
      detalii = `„${miscare.nota || 'Am numărat'}”`
    } else {
      detalii = [
        'nu s-a putut scădea',
        miscare.parcela_nume,
        miscare.cantitate_aplicare ? `aplicat ${miscare.cantitate_aplicare.replace('_', ' ')}` : 'fără cantitate',
      ]
        .filter(Boolean)
        .join(' · ')
    }
    const pret = esteProprietar && miscare.tip === 'intrare' ? pretPeUnitate(miscare.pret_total_lei, miscare.cantitate) : null
    return {
      cheie: `${miscare.tip}-${miscare.id}`,
      data: miscare.data ? ziCuDataRo(miscare.data) : '—',
      felul: FELUL[miscare.tip],
      cantitate,
      detalii: detalii || '—',
      pret: pret !== null && unitate ? textPretPeUnitate(pret, unitate) : null,
      aplicareId: (miscare.tip === 'iesire_tratament' || miscare.tip === 'nescazut') && miscare.aplicare_id ? miscare.aplicare_id : null,
      ton: miscare.tip === 'nescazut' ? 'avertizare' : undefined,
    }
  })
}
