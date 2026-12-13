import type { Metadata } from 'next'

import { AssociationCatalogPageClient } from '@/components/shop/association/AssociationCatalogPageClient'
import { APP_NAME } from '@/lib/brand'
import { asociatiaActiva } from '@/lib/asociatie/activa'
import { cereAsociatiaActiva } from '@/lib/asociatie/garda'

const title = 'Magazin — Gustă din Bucovina'
const description =
  `Produse locale oferite de Asociația Gustă din Bucovina — catalog cu filtre și coș. Operator tehnic: ${APP_NAME}.`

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

export default function MagazinAsociatieProdusePage() {
  cereAsociatiaActiva()
  return <AssociationCatalogPageClient />
}
