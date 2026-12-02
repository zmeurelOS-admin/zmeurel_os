'use client'

import { Button, Notice } from '@/components/kit'
import type { TextSigur } from '@/lib/bani/pret-verificare'

export interface AvertismentPretProps {
  /** Textul din `textSigur`; `null` = prețul e în regulă, nu se arată nimic. */
  text: TextSigur | null
  /** Prețul acesta a fost deja confirmat cu „Da, e corect”. */
  confirmat: boolean
  onConfirma: () => void
}

/**
 * „Sigur?” sub un preț ciudat (promptul 38-financiar, §1): comanda, vânzarea rapidă și „Din mesaj” nu se salvează
 * până nu e confirmat prețul (sau corectat).
 */
export function AvertismentPret({ text, confirmat, onConfirma }: AvertismentPretProps) {
  if (!text) return null
  if (confirmat) {
    return (
      <Notice tone="info" title="Preț confirmat">
        {text.detaliu}
      </Notice>
    )
  }
  return (
    <Notice
      tone="warning"
      title={text.titlu}
      action={
        <Button type="button" variant="neutral" size="touch" onClick={onConfirma}>
          Da, e corect
        </Button>
      }
    >
      {text.detaliu} Corectează-l sau confirmă-l.
    </Notice>
  )
}
