'use client'

/**
 * Dictarea din browser (Web Speech API, `ro-RO`), pentru chat și „Notează dintr-o frază”. O singură frază o dată,
 * cu limită de 15 secunde. `suportat` e `false` pe browserele fără recunoaștere: microfonul nu se arată.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { toast } from '@/lib/ui/toast'

interface RezultatDictare extends Event {
  results: { readonly [index: number]: { readonly [index: number]: { transcript: string } } }
}

interface RecunoastereVoce {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: RezultatDictare) => void) | null
  onerror: ((event: Event & { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}

declare global {
  interface Window {
    SpeechRecognition?: new () => RecunoastereVoce
    webkitSpeechRecognition?: new () => RecunoastereVoce
  }
}

export const TIMP_DICTARE_MS = 15_000

const constructorVoce = () => (typeof window === 'undefined' ? null : (window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null))

const faraAbonare = () => () => {}

export function useDictare(optiuni: { onText: (text: string) => void; onPornit?: () => void; onOprit?: () => void }) {
  const suportat = useSyncExternalStore(faraAbonare, () => Boolean(constructorVoce()), () => false)
  const [asculta, setAsculta] = useState(false)
  const recunoastere = useRef<RecunoastereVoce | null>(null)
  const limita = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Ultimele funcții primite: recunoașterea răspunde după câteva secunde, când randarea de la pornire e veche.
  const ultimele = useRef(optiuni)
  useEffect(() => {
    ultimele.current = optiuni
  })

  const opreste = useCallback(() => {
    if (limita.current) {
      clearTimeout(limita.current)
      limita.current = null
    }
    if (recunoastere.current) {
      try {
        recunoastere.current.stop()
      } catch {
        // deja oprită
      }
      recunoastere.current = null
    }
    setAsculta(false)
    ultimele.current.onOprit?.()
  }, [])

  const porneste = useCallback(() => {
    const Constructor = constructorVoce()
    if (!Constructor) return
    const noua = new Constructor()
    noua.lang = 'ro-RO'
    noua.continuous = false
    noua.interimResults = false
    noua.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript || ''
      opreste()
      ultimele.current.onText(text)
    }
    noua.onerror = (event) => {
      opreste()
      if (event.error === 'not-allowed') toast.error('Accesul la microfon a fost blocat. Verifică permisiunile browserului.')
      // Tăcerea nu e o eroare de arătat.
      else if (event.error !== 'no-speech') toast.error('Eroare la recunoașterea vocii. Încearcă din nou.')
    }
    noua.onend = () => opreste()
    recunoastere.current = noua
    limita.current = setTimeout(() => {
      opreste()
      toast.error('Timeout — nu s-a detectat vorbire.')
    }, TIMP_DICTARE_MS)
    setAsculta(true)
    ultimele.current.onPornit?.()
    noua.start()
  }, [opreste])

  return { suportat, asculta, porneste, opreste }
}
