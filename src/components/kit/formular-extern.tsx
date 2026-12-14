'use client'

/**
 * Un formular pe pași deschis pentru o înregistrare care are deja o cheie (promptul 45: rândul din „Notează
 * dintr-o frază”). `useStepForm` pornește cu cheia asta, ca salvarea din formular și cea din listă să nu se dubleze,
 * și anunță când s-a salvat. „Încă o…” (`restart`) primește cheie nouă și nu mai anunță.
 */
import { createContext, useContext } from 'react'

export interface FormularExtern {
  cheie: string
  onSalvat: () => void
}

const FormularExternContext = createContext<FormularExtern | null>(null)

export const FormularExternProvider = FormularExternContext.Provider

export const useFormularExtern = () => useContext(FormularExternContext)
