'use client'

import { useState } from 'react'

import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { FacturaDinPozaForm } from '@/components/factura/FacturaDinPozaForm'

import { AmCumparatStepForm, type AmCumparatStepFormProps } from './AmCumparatStepForm'

/**
 * „+ Am cumpărat”, de mână sau din poză (promptul 45). Niciodată două ferestre una peste alta: „Din poză” închide
 * formularul și deschide „Factura din poză”, iar „Completez de mână” se întoarce, cu poza păstrată ca bon.
 */
export function CumparaturaMagazie(props: AmCumparatStepFormProps) {
  const { open, onOpenChange, todayIso } = props
  const { areAI } = useDashboardAuth()
  const [faza, setFaza] = useState<'manual' | 'poza'>('manual')
  const [bon, setBon] = useState<Blob | null>(null)

  if (!open && (faza !== 'manual' || bon !== null)) {
    setFaza('manual')
    setBon(null)
  }

  return (
    <>
      <AmCumparatStepForm {...props} open={open && faza === 'manual'} bonInitial={bon} onDinPoza={areAI ? () => setFaza('poza') : undefined} />
      <FacturaDinPozaForm
        open={open && faza === 'poza'}
        onOpenChange={onOpenChange}
        todayIso={todayIso}
        onDeMana={(poza) => {
          setBon(poza)
          setFaza('manual')
        }}
      />
    </>
  )
}
