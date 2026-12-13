import type { Metadata, Viewport } from 'next'
import { Baloo_2, Inter } from 'next/font/google'

import { AssociationMagazinRoot } from '@/components/shop/association/AssociationMagazinRoot'
import { CookieConsentBanner } from '@/components/shop/association/legal/CookieConsentBanner'
import { loadAssociationCategoryDefinitionsCached } from '@/lib/association/public-categories'
import { loadAssociationSettingsCached } from '@/lib/association/public-settings'
import { loadAssociationCatalogCached } from '@/lib/shop/load-association-catalog'

import '@/styles/association-shop.css'
import '@/styles/gusta-brand.css'
import { APP_NAME, APP_URL } from '@/lib/brand'
import { asociatiaActiva } from '@/lib/asociatie/activa'
import { cereAsociatiaActiva } from '@/lib/asociatie/garda'

const siteUrl = APP_URL

const metadataAsociatie: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'Gustă din Bucovina', template: '%s · Gustă din Bucovina' },
  description:
    `Magazin online al Asociației Gustă din Bucovina — produse locale din Suceava. Comandă prin platforma ${APP_NAME}, fără cont obligatoriu.`,
  openGraph: {
    siteName: 'Gustă din Bucovina',
    locale: 'ro_RO',
    type: 'website',
    description:
      'Magazin online al Asociației Gustă din Bucovina — produse locale din Suceava.',
    images: [{ url: '/images/asociatie/logo_hero_pe_verde.png', alt: 'Gustă din Bucovina' }],
  },
}

// Asociația pe pauză (promptul 47): pagina 404 nu poartă titlul magazinului.
export function generateMetadata(): Metadata {
  return asociatiaActiva() ? metadataAsociatie : {}
}

export const viewport: Viewport = {
  viewportFit: 'cover',
}

const baloo = Baloo_2({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-assoc-display',
  display: 'swap',
})

const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-assoc-sans',
  display: 'swap',
})

export default async function AsociatieMagazinLayout({ children }: { children: React.ReactNode }) {
  cereAsociatiaActiva()
  const [products, publicSettings, categoryDefinitions] = await Promise.all([
    loadAssociationCatalogCached(),
    loadAssociationSettingsCached(),
    loadAssociationCategoryDefinitionsCached(),
  ])
  return (
    <div
      className={`${baloo.className} ${baloo.variable} ${inter.variable} assoc-root assoc-body light`}
      data-theme="light"
    >
      <AssociationMagazinRoot
        products={products}
        publicSettings={publicSettings}
        categoryDefinitions={categoryDefinitions}
      >
        {children}
      </AssociationMagazinRoot>
      <CookieConsentBanner />
    </div>
  )
}
