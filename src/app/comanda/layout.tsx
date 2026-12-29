import type { Metadata, Viewport } from 'next'
import { Fraunces, Hanken_Grotesk } from 'next/font/google'

import styles from './comanda.module.css'
import { ADRESA_PAGINII, DESCRIERE_PAGINA, NUME_MAGAZIN } from './magazin'

const fraunces = Fraunces({
  subsets: ['latin', 'latin-ext'],
  weight: 'variable',
  axes: ['opsz'],
  variable: '--font-comanda-display',
  display: 'swap',
})

const hanken = Hanken_Grotesk({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '600', '700'],
  variable: '--font-comanda-body',
  display: 'swap',
})

const TITLU = `${NUME_MAGAZIN} revine în sezon`
/** Fișier static, ca să nu treacă prin proxy (pe `zmeurel.ro` restul adreselor pleacă pe domeniul platformei). */
const IMAGINE = { url: '/shop/og-extrasezon.jpg', width: 1200, height: 630, alt: 'Zmeură coaptă pe lăstar' }

export const metadata: Metadata = {
  metadataBase: new URL(ADRESA_PAGINII),
  title: TITLU,
  description: DESCRIERE_PAGINA,
  applicationName: NUME_MAGAZIN,
  alternates: { canonical: `${ADRESA_PAGINII}/` },
  icons: {
    icon: [
      { url: '/shop-icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/shop-icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/shop-icon-192.png', sizes: '192x192', type: 'image/png' }],
  },
  openGraph: {
    title: TITLU,
    description: DESCRIERE_PAGINA,
    url: `${ADRESA_PAGINII}/`,
    siteName: NUME_MAGAZIN,
    locale: 'ro_RO',
    type: 'website',
    images: [IMAGINE],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLU,
    description: DESCRIERE_PAGINA,
    images: [IMAGINE],
  },
  appleWebApp: {
    capable: true,
    title: NUME_MAGAZIN,
    statusBarStyle: 'default',
  },
  robots: { index: true, follow: true },
}

export const viewport: Viewport = {
  themeColor: '#fff6f3',
}

export default function ComandaLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${fraunces.variable} ${hanken.variable} ${styles.radacina}`}>{children}</div>
}
