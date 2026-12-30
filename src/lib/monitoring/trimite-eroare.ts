/**
 * Trimite o eroare din browser la `/api/erori-client` (promptul 50): o dată pe sesiune și pagină, cel mult 10.
 * Sesiunea e un număr ținut în memorie cât e deschisă pagina; nu se scrie nimic în browser. Nu aruncă niciodată și nu
 * își raportează propriile eșecuri.
 */
import { amprenta, curataMesaj, curataPagina, curataStack, esteZgomot } from './curata-eroare'

export type SursaEroare = 'ecran' | 'fereastra' | 'promisiune'

export const MAXIM_PE_SESIUNE = 10

let sesiune = ''
const trimise = new Set<string>()

/** Din orice s-a aruncat: doar mesajul și stack-ul. Obiectele de eroare de la bază au și `details`, cu date: nu pleacă. */
function desface(eroare: unknown): { mesaj: string; stack: string } {
  if (typeof eroare === 'string') return { mesaj: eroare, stack: '' }
  const obiect = (eroare ?? {}) as { name?: unknown; message?: unknown; code?: unknown; stack?: unknown }
  const text = typeof obiect.message === 'string' ? obiect.message : ''
  const prefix = [obiect.name, obiect.code].filter((parte) => typeof parte === 'string' && parte && parte !== 'Error').join(' ')
  return {
    mesaj: text ? (prefix ? `${prefix}: ${text}` : text) : prefix,
    stack: typeof obiect.stack === 'string' ? obiect.stack : '',
  }
}

export function trimiteEroare(eroare: unknown, sursa: SursaEroare): void {
  try {
    if (typeof window === 'undefined' || typeof fetch !== 'function') return
    const brut = desface(eroare)
    if (esteZgomot(brut.mesaj, brut.stack)) return
    const mesaj = curataMesaj(brut.mesaj)
    const stack = curataStack(brut.stack)
    const pagina = curataPagina(window.location.pathname)
    const cheie = `${amprenta(mesaj, stack)} ${pagina}`
    if (trimise.has(cheie) || trimise.size >= MAXIM_PE_SESIUNE) return
    trimise.add(cheie)
    sesiune ||= `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
    void fetch('/api/erori-client', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sesiune, sursa, mesaj, stack, pagina, build: process.env.NEXT_PUBLIC_BUILD_ID ?? '' }),
      keepalive: true,
      credentials: 'same-origin',
    }).catch(() => undefined)
  } catch {
    // Raportarea nu are voie să producă alte erori.
  }
}

export function __reseteazaEroriPentruTeste(): void {
  sesiune = ''
  trimise.clear()
}
