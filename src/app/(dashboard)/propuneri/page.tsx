import type { Metadata } from 'next'

import { PropuneriClient } from '@/components/propuneri/PropuneriClient'

export const metadata: Metadata = { title: 'Notează dintr-o frază' }

export default function PropuneriPage() {
  return <PropuneriClient />
}
