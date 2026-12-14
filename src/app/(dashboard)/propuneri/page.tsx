import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'

import { PropuneriClient } from '@/components/propuneri/PropuneriClient'
import { fermaArePermisAI } from '@/lib/ai/ferme-permise'
import { ANTET } from '@/lib/auth/proxy-headers'

export const metadata: Metadata = { title: 'Notează dintr-o frază' }

export default async function PropuneriPage() {
  // Ferma e cea pusă de proxy (și pentru operator); la fermele fără AI pagina nu există.
  if (!fermaArePermisAI((await headers()).get(ANTET.tenantId))) notFound()
  return <PropuneriClient />
}
