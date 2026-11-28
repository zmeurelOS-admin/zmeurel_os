import type { ReactNode } from 'react'

import { CarcasaSetari } from '@/components/setari/MeniuSetariDesktop'

/** Setările: pe desktop, meniul setărilor alături de pagina aleasă (promptul 35, §10); pe telefon, nimic în plus. */
export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <CarcasaSetari>{children}</CarcasaSetari>
}
