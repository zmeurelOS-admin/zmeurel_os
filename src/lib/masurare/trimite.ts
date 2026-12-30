/**
 * Evenimentele vizitatorilor spre `/api/masurare` (promptul 50). Se numără din prima pagină publică, pe temei de interes
 * legitim; „Nu mă număra” din Confidențialitate oprește și șterge prima vizită. Cel mult unul pe fel și pe zi. Nimic de
 * aici nu aruncă.
 */
import { citesteCheie, scrieCheie, stergeCheie } from '@/lib/storage/chei'
import { esteHostExtrasezon } from '@/app/comanda/magazin'

import { estePaginaExclusa, type EvenimentVizitator } from './evenimente'
import { tineIntrarea } from './intrare'
import { parseazaSursa, type SursaPastrata } from './sursa'

/** Prima vizită: id la întâmplare, campania, site-ul de unde a venit. */
export const CHEIE_SURSA = 'caiet_sursa'
/** Browserul care nu se numără: după „Nu mă număra” sau cel în care a intrat superadminul. */
export const CHEIE_NU_NUMARA = 'caiet_nu_numara'
const EVENIMENT_NU_NUMARA = 'caiet:nu-numara'

const trimise = new Set<string>()
let oprita = false
/** Ține „Nu mă număra” și când stocarea refuză scrierea, cât e pagina deschisă. */
let refuzata = false
let sursaDinMemorie: SursaPastrata | null = null

/** Contul real de pe acest browser nu e vizitator: nimic nu mai pleacă până la reîncărcare. */
export function opresteMasurarea(): void {
  oprita = true
}

export function esteRefuzata(): boolean {
  return refuzata || citesteCheie(CHEIE_NU_NUMARA) === '1'
}

export function nuMaNumara(): void {
  refuzata = true
  sursaDinMemorie = null
  scrieCheie(CHEIE_NU_NUMARA, '1')
  stergeCheie(CHEIE_SURSA)
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENIMENT_NU_NUMARA))
}

export function abonareRefuz(la: () => void): () => void {
  window.addEventListener(EVENIMENT_NU_NUMARA, la)
  window.addEventListener('storage', la)
  return () => {
    window.removeEventListener(EVENIMENT_NU_NUMARA, la)
    window.removeEventListener('storage', la)
  }
}

/** Prima vizită: cea păstrată (90 de zile, nu se suprascrie) sau cea de acum. */
export function pastreazaSursa(): SursaPastrata | null {
  if (esteRefuzata()) return null
  const pastrata = parseazaSursa(citesteCheie(CHEIE_SURSA)) ?? sursaDinMemorie
  if (pastrata) return pastrata
  const intrare = tineIntrarea()
  if (!intrare) return null
  const sursa: SursaPastrata = {
    vizitator_id: crypto.randomUUID(),
    prima_vizita: intrare.data,
    ...intrare.utm,
    ...(intrare.referrer ? { referrer: intrare.referrer } : {}),
    pagina_intrare: intrare.pagina,
  }
  // Stocare blocată: id-ul ține cât e pagina deschisă.
  sursaDinMemorie = scrieCheie(CHEIE_SURSA, JSON.stringify(sursa)) ? null : sursa
  return sursa
}

export function noteazaEveniment(eveniment: EvenimentVizitator): void {
  try {
    if (typeof window === 'undefined' || oprita || esteRefuzata()) return
    const { pathname, hostname } = window.location
    if (estePaginaExclusa(pathname) || esteHostExtrasezon(hostname)) return
    const sursa = pastreazaSursa()
    const cheie = `${eveniment}:${new Date().toDateString()}`
    if (!sursa || trimise.has(cheie)) return
    trimise.add(cheie)
    const { vizitator_id, utm_source, utm_medium, utm_campaign, utm_content, referrer } = sursa
    void fetch('/api/masurare', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vizitator: vizitator_id,
        eveniment,
        date: { pagina: pathname, utm_source, utm_medium, utm_campaign, utm_content, referrer },
      }),
    }).catch(() => {})
  } catch {
    // măsurarea nu strică nimic
  }
}

export function __reseteazaMasurareaPentruTeste() {
  trimise.clear()
  oprita = false
  refuzata = false
  sursaDinMemorie = null
}
