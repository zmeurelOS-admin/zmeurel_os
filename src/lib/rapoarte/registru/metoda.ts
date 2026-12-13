/** Metoda de plată și documentul: textele și coloana lor în registru (promptul 43). Pur, fără client Supabase. */
import { DOCUMENT_TIPURI, type DocumentTip, type MetodaPlata, type NotaPlata } from './tipuri'

export const ETICHETA_DOCUMENT: Record<DocumentTip, string> = {
  bon: 'Bon',
  factura: 'Factură',
  chitanta: 'Chitanță',
  extras: 'Extras de cont',
  altul: 'Alt document',
}

/** Valoarea din bază → metoda; „alta”, gol sau necunoscut = nenotată. `cheltuieli_diverse.metoda_plata` e text liber. */
export function citesteMetoda(valoare: string | null | undefined): MetodaPlata | null {
  switch (String(valoare ?? '').trim().toLowerCase()) {
    case 'cash':
    case 'numerar':
      return 'cash'
    case 'card':
      return 'card'
    case 'transfer':
    case 'transfer bancar':
      return 'transfer'
    default:
      return null
  }
}

export const esteBanca = (metoda: MetodaPlata | null) => metoda === 'card' || metoda === 'transfer'

export function citesteDocumentTip(valoare: string | null | undefined): DocumentTip | null {
  return DOCUMENT_TIPURI.find((tip) => tip === valoare) ?? null
}

/** „Factură nr. 12”, „Bon”, „Raport Z 4” (la „Alt document”, numărul e chiar numele lui). Fără document: gol. */
export function textDocument(tip: DocumentTip | null, nr: string | null | undefined): string {
  const numar = String(nr ?? '').trim()
  if (tip === 'altul') return numar || ETICHETA_DOCUMENT.altul
  if (!tip) return numar ? `nr. ${numar}` : ''
  return numar ? `${ETICHETA_DOCUMENT[tip]} nr. ${numar}` : ETICHETA_DOCUMENT[tip]
}

export const FARA_NOTA: NotaPlata = { metoda: null, documentTip: null, documentNr: '' }

/** „Cash · Factură nr. 12”, pentru rândul restrâns din formular; gol = nimic notat. */
export function textNota(nota: NotaPlata): string {
  const metoda = nota.metoda === null ? '' : nota.metoda === 'cash' ? 'Cash' : 'Card / transfer'
  return [metoda, textDocument(nota.documentTip, nota.documentNr)].filter(Boolean).join(' · ')
}
