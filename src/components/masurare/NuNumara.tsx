'use client'

import { useEffect } from 'react'

import { CHEIE_NU_NUMARA, opresteMasurarea } from '@/lib/masurare/trimite'
import { scrieCheie } from '@/lib/storage/chei'

/** Randat doar la superadmin: browserul lui nu intră la vizitatori (promptul 50). */
export function NuNumara() {
  useEffect(() => {
    scrieCheie(CHEIE_NU_NUMARA, '1')
    opresteMasurarea()
  }, [])
  return null
}
