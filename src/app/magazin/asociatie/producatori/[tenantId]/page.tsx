import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { GustProducerProfilePage } from '@/components/shop/association/producers/GustProducerProfilePage'
import { loadProducerProfileCached } from '@/lib/shop/load-producer-profile'
import { APP_URL } from '@/lib/brand'
import { asociatiaActiva } from '@/lib/asociatie/activa'
import { cereAsociatiaActiva } from '@/lib/asociatie/garda'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ tenantId: string }> }

const siteUrl = APP_URL

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!asociatiaActiva()) return {}
  const { tenantId } = await params
  const profile = await loadProducerProfileCached(tenantId)
  if (!profile) {
    return {
      title: 'Producător — Gustă din Bucovina',
    }
  }
  const { farm } = profile
  const title = `${farm.numeFerma} — Gustă din Bucovina`
  const description =
    farm.descrierePublica?.trim() || `Produse locale de la ${farm.numeFerma}`
  const ogImage = farm.logoUrl || farm.pozeFerma[0] || `${siteUrl.replace(/\/$/, '')}/images/gusta-logo.png`
  const imageAbsolute =
    ogImage.startsWith('http://') || ogImage.startsWith('https://') ? ogImage : `${siteUrl.replace(/\/$/, '')}${ogImage.startsWith('/') ? '' : '/'}${ogImage}`

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      locale: 'ro_RO',
      images: [{ url: imageAbsolute, alt: farm.numeFerma }],
    },
  }
}

export default async function MagazinAsociatieProducerProfilePage({ params }: Props) {
  cereAsociatiaActiva()
  const { tenantId } = await params
  const profile = await loadProducerProfileCached(tenantId)
  if (!profile) notFound()

  return (
    <GustProducerProfilePage
      tenantId={tenantId}
      farm={profile.farm}
      products={profile.products}
    />
  )
}
