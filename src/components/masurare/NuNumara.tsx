'use client'

import { useEffect } from 'react'

import { nuMaNumara } from '@/lib/masurare/trimite'

/** Randat doar la superadmin: browserul lui nu intră la vizitatori (promptul 50). */
export function NuNumara() {
  useEffect(() => {
    nuMaNumara()
  }, [])
  return null
}
