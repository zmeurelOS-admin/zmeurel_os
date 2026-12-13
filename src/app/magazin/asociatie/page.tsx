import type { Metadata } from 'next'

import { AssociationLandingView } from '@/components/shop/association/AssociationLandingView'
import { loadAssociationSettingsCached } from '@/lib/association/public-settings'
import { APP_NAME } from '@/lib/brand'
import { asociatiaActiva } from '@/lib/asociatie/activa'
import { cereAsociatiaActiva } from '@/lib/asociatie/garda'

const title = 'Gustă din Bucovina — Produse locale din Suceava'
const description =
  `Magazin online al Asociației Gustă din Bucovina — produse locale din Suceava. Platformă tehnică: ${APP_NAME}.`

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

export default async function MagazinAsociatieLandingPage() {
  cereAsociatiaActiva()
  const settings = await loadAssociationSettingsCached()
  return <AssociationLandingView settings={settings} />
}
