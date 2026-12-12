/**
 * Ce acțiuni are fișa unei comenzi (promptul 36, §A1). O singură sursă pentru condiții: foaia de pe telefon
 * (`useComandaFisa`, aceleași butoane ca înainte) și capul fișei de pe desktop (rând compact + meniul „⋯”).
 * Funcție pură, testată.
 */

export type CheieActiuneComanda =
  | 'pune_in_livrare'
  | 'vezi_livrari'
  | 'incaseaza'
  | 'editeaza'
  | 'muta'
  | 'am_livrat'
  | 'prioritara'
  | 'scoate_din_livrare'
  | 'anuleaza'
  | 'redeschide'
  | 'salveaza_client'
  | 'whatsapp'
  | 'contact'
  | 'sterge'

export interface StareActiuniComanda {
  status: string | null | undefined
  canWrite: boolean
  canDelete: boolean
  /** Există coloana `prioritara`. */
  hasPrioritara: boolean
  /** Comanda are zi de livrare. */
  areZi: boolean
  /** Plata livrării: `null` = fără stare de plată (cadou, consum propriu). */
  incasata: boolean | null
  /** Comanda e legată de un client din Clienți. */
  areClientId: boolean
  /** Numele clientului (scris pe comandă sau din Clienți). */
  areNume: boolean
  /** Telefonul scris pe comandă (pentru „Salvează în Clienți”). */
  areTelefonComanda: boolean
  /** Un telefon de folosit (al comenzii sau din fișa clientului). */
  areTelefon: boolean
  /** Există mesajul pregătit pe WhatsApp (confirmă / anunță). */
  areMesaj: boolean
  /** „Încasează” doar la proprietar (promptul 38, §H; `poateIncasa`). Lipsă = da. */
  poateIncasa?: boolean
  /** „Redeschide” cu bani notați doar la proprietar (promptul 39, §3; `poateRedeschide`). Lipsă = da. */
  poateRedeschide?: boolean
  /** „Salvează în Clienți” doar cu „Scrie” pe Clienți (promptul 46; `poateScrieClienti`). Lipsă = da. */
  poateScrieClienti?: boolean
}

/** Acțiunile vizibile, în ordinea foii de pe telefon. Fără drept de scriere: niciuna. */
export function actiuniComanda(stare: StareActiuniComanda): CheieActiuneComanda[] {
  if (!stare.canWrite) return []
  const isOpen = stare.status !== 'livrata' && stare.status !== 'anulata'
  const inLivrare = stare.status === 'in_livrare'
  const chei: CheieActiuneComanda[] = []
  if (isOpen && !inLivrare) chei.push('pune_in_livrare')
  if (inLivrare) chei.push('vezi_livrari')
  if (stare.status === 'livrata' && stare.incasata === false && stare.poateIncasa !== false) chei.push('incaseaza')
  if (isOpen) {
    chei.push('editeaza', 'muta', 'am_livrat')
    if (stare.hasPrioritara && stare.areZi && !inLivrare) chei.push('prioritara')
    if (inLivrare) chei.push('scoate_din_livrare')
    chei.push('anuleaza')
  }
  if (stare.status === 'livrata' && stare.poateRedeschide !== false) chei.push('redeschide')
  if (!stare.areClientId && stare.areNume && stare.areTelefonComanda && stare.poateScrieClienti !== false) chei.push('salveaza_client')
  if (stare.areMesaj) chei.push('whatsapp')
  if (stare.areTelefon) chei.push('contact')
  if (stare.canDelete) chei.push('sterge')
  return chei
}

export interface AsezareDesktop {
  principala: CheieActiuneComanda | null
  rand: CheieActiuneComanda[]
  meniu: CheieActiuneComanda[]
}

const RAND: readonly CheieActiuneComanda[] = ['editeaza', 'muta', 'whatsapp']
const ORDINE_MENIU: readonly CheieActiuneComanda[] = [
  'am_livrat',
  'vezi_livrari',
  'scoate_din_livrare',
  'prioritara',
  'redeschide',
  'salveaza_client',
  'contact',
  'anuleaza',
  'sterge',
]

/**
 * Cum stau acțiunile în capul fișei de pe desktop: principala după stare („Pune în livrare”; în livrare
 * „Marchează livrată”, adică aceeași confirmare ca „Am livrat-o deja”; livrată neîncasată „Marchează încasat”),
 * apoi Editează · Mută · WhatsApp, restul în „⋯”.
 */
export function asezareDesktop(chei: readonly CheieActiuneComanda[], status: string | null | undefined): AsezareDesktop {
  const are = new Set(chei)
  let principala: CheieActiuneComanda | null = null
  if (are.has('pune_in_livrare')) principala = 'pune_in_livrare'
  else if (status === 'in_livrare' && are.has('am_livrat')) principala = 'am_livrat'
  else if (are.has('incaseaza')) principala = 'incaseaza'
  const rand = RAND.filter((cheie) => are.has(cheie) && cheie !== principala)
  const meniu = ORDINE_MENIU.filter((cheie) => are.has(cheie) && cheie !== principala)
  return { principala, rand, meniu }
}
