/** Lista deschisă, ținută în sesiunea browserului: o reîncărcare păstrează rândurile și cheile lor. */
import type { RandPropunere } from './reguli'

export interface ListaPropuneri {
  /** Din cheia listei ies cheile rândurilor. */
  cheie: string
  fraza: string
  randuri: RandPropunere[]
}

const cheieStocare = (userId: string | null) => `caiet_propuneri:${userId ?? 'anonim'}`

export function citesteLista(userId: string | null): ListaPropuneri | null {
  try {
    const text = window.sessionStorage.getItem(cheieStocare(userId))
    if (!text) return null
    const lista = JSON.parse(text) as ListaPropuneri
    return typeof lista.cheie === 'string' && typeof lista.fraza === 'string' && Array.isArray(lista.randuri) ? lista : null
  } catch {
    return null
  }
}

export function scrieLista(userId: string | null, lista: ListaPropuneri | null): void {
  try {
    if (lista) window.sessionStorage.setItem(cheieStocare(userId), JSON.stringify(lista))
    else window.sessionStorage.removeItem(cheieStocare(userId))
  } catch {
    // Stocare blocată: lista trăiește doar cât e deschisă pagina.
  }
}
