'use client'

import { getSupabase } from '@/lib/supabase/client'
import type { Database } from '@/types/supabase'

export type NotificationRow = Database['public']['Tables']['notifications']['Row']

export interface AscultatorNotificari {
  /** A intrat o notificare nouă. */
  laNoua?: (rand: NotificationRow) => void
  /** Fila a revenit după ce a fost ascunsă: ce a venit între timp se recitește. */
  laRevenire?: () => void
}

/** Cât se așteaptă abonarea înainte de recitire, dacă legătura nu se face. */
const ASTEPTARE_ABONARE_MS = 3000

const ascultatori = new Set<AscultatorNotificari>()
let utilizator: string | null = null
let canal: ReturnType<ReturnType<typeof getSupabase>['channel']> | null = null
let numarCanal = 0
let revenire: ReturnType<typeof setTimeout> | null = null
let ascultaVizibilitatea = false

function anuntaRevenirea() {
  if (revenire === null) return
  clearTimeout(revenire)
  revenire = null
  ascultatori.forEach((a) => a.laRevenire?.())
}

function deschide(dupaAscundere: boolean) {
  if (canal || !utilizator || document.hidden) return
  if (dupaAscundere) revenire = setTimeout(anuntaRevenirea, ASTEPTARE_ABONARE_MS)
  // Nume nou la fiecare deschidere: cel închis poate fi încă în curs de scoatere.
  numarCanal += 1
  canal = getSupabase()
    .channel(`notifications:${utilizator}:${numarCanal}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${utilizator}` },
      (payload: { new: Record<string, unknown> }) => {
        const rand = payload.new as NotificationRow
        if (!rand?.id) return
        ascultatori.forEach((a) => a.laNoua?.(rand))
      },
    )
    .subscribe((stare: string) => {
      if (stare === 'SUBSCRIBED') anuntaRevenirea()
    })
}

function inchide() {
  if (revenire !== null) {
    clearTimeout(revenire)
    revenire = null
  }
  if (!canal) return
  const deScos = canal
  canal = null
  void getSupabase().removeChannel(deScos)
}

function laVizibilitate() {
  if (document.hidden) inchide()
  else deschide(true)
}

/**
 * Un singur canal Realtime pentru notificările omului, oricâte componente ascultă (promptul 54, §3): clopoțelul și
 * mesajele din colț deschideau fiecare câte unul pe același tabel. Canalul se închide cât fila e ascunsă.
 * Întoarce funcția de dezabonare.
 */
export function asculteazaNotificari(userId: string, ascultator: AscultatorNotificari): () => void {
  if (utilizator !== userId) {
    inchide()
    utilizator = userId
  }
  ascultatori.add(ascultator)
  if (!ascultaVizibilitatea) {
    document.addEventListener('visibilitychange', laVizibilitate)
    ascultaVizibilitatea = true
  }
  deschide(false)

  return () => {
    ascultatori.delete(ascultator)
    if (ascultatori.size > 0) return
    inchide()
    utilizator = null
    document.removeEventListener('visibilitychange', laVizibilitate)
    ascultaVizibilitatea = false
  }
}
