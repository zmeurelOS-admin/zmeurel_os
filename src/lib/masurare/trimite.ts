/**
 * Evenimentele vizitatorilor spre `/api/masurare` (promptul 50). Fără acord nu se scrie nimic în browser și nu pleacă
 * nimic: evenimentul așteaptă în memorie și pleacă doar dacă omul apasă „Accept” cât pagina e deschisă.
 * Cel mult unul pe fel și pe zi. Nimic de aici nu aruncă.
 */
import { citesteCheie, scrieCheie } from '@/lib/storage/chei'
import { esteHostExtrasezon } from '@/app/comanda/magazin'

import { CHEIE_SURSA, abonareAcord, masurareaPermisa } from './acord'
import { estePaginaExclusa, type EvenimentVizitator } from './evenimente'
import { tineIntrarea } from './intrare'
import { parseazaSursa, type SursaPastrata } from './sursa'

/** Pus în browserul în care a intrat superadminul: el nu e un vizitator. */
export const CHEIE_NU_NUMARA = 'caiet_nu_numara'

const trimise = new Set<string>()
const asteptare = new Set<EvenimentVizitator>()
let oprita = false
let abonat = false
let sursaDinMemorie: SursaPastrata | null = null

/** Contul real de pe acest browser nu e vizitator: nimic nu mai pleacă până la reîncărcare. */
export function opresteMasurarea(): void {
  oprita = true
  asteptare.clear()
}

/** Prima vizită: cea păstrată (90 de zile, nu se suprascrie) sau cea de acum. Se cheamă doar cu acord. */
export function pastreazaSursa(): SursaPastrata | null {
  if (!masurareaPermisa()) return null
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
    if (typeof window === 'undefined' || oprita) return
    const { pathname, hostname } = window.location
    if (estePaginaExclusa(pathname) || esteHostExtrasezon(hostname)) return
    if (citesteCheie(CHEIE_NU_NUMARA) === '1') return
    tineIntrarea()
    if (!abonat) {
      abonat = true
      abonareAcord(() => {
        if (!masurareaPermisa()) return
        const deTrimis = [...asteptare]
        asteptare.clear()
        deTrimis.forEach(noteazaEveniment)
      })
    }
    if (!masurareaPermisa()) {
      asteptare.add(eveniment)
      return
    }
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
  asteptare.clear()
  oprita = false
  abonat = false
  sursaDinMemorie = null
}
