import type { Metadata } from 'next'

import { AssociationProducersPageClient } from '@/components/shop/association/AssociationProducersPageClient'
import { asociatiaActiva } from '@/lib/asociatie/activa'
import { cereAsociatiaActiva } from '@/lib/asociatie/garda'

const title = 'Producători — Gustă din Bucovina'
const description =
  'Producători din rețeaua Asociației Gustă din Bucovina — prezentare publică în magazinul asociației.'

export const dynamic = 'force-dynamic'

const metadataAsociatie: Metadata = {
  title,
  description,
  openGraph: {
    title,
    description,
    images: [{ url: '/images/asociatie/logo_hero_pe_verde.png', alt: 'Gustă din Bucovina' }],
  },
}

// Asociația pe pauză (promptul 47): pagina 404 nu poartă titlul magazinului.
export function generateMetadata(): Metadata {
  return asociatiaActiva() ? metadataAsociatie : {}
}

export default function MagazinAsociatieProducatoriPage() {
  cereAsociatiaActiva()
  return <AssociationProducersPageClient />
}
