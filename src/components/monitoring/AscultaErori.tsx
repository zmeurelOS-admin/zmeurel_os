'use client'

import { useEffect } from 'react'

import { trimiteEroare } from '@/lib/monitoring/trimite-eroare'

/** Erorile care nu ajung la un ecran de eroare: din evenimente și din promisiuni (promptul 50). */
export function AscultaErori() {
  useEffect(() => {
    const laEroare = (event: ErrorEvent) => trimiteEroare(event.error ?? event.message, 'fereastra')
    const laPromisiune = (event: PromiseRejectionEvent) => trimiteEroare(event.reason, 'promisiune')
    window.addEventListener('error', laEroare)
    window.addEventListener('unhandledrejection', laPromisiune)
    return () => {
      window.removeEventListener('error', laEroare)
      window.removeEventListener('unhandledrejection', laPromisiune)
    }
  }, [])
  return null
}
