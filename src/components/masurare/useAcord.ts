'use client'

import { useMemo, useSyncExternalStore } from 'react'

import { abonareAcord, citesteAcord, parseazaAcord, type Acord } from '@/lib/masurare/acord'

/** Alegerea din browser; `null` pe server și la prima randare (atunci nu se arată nimic). */
export function useAcord(): Acord | null {
  const text = useSyncExternalStore(
    abonareAcord,
    () => JSON.stringify(citesteAcord()),
    () => null,
  )
  return useMemo(() => (text === null ? null : parseazaAcord(text)), [text])
}
