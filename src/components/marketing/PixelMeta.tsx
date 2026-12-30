'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { useAcord } from '@/components/masurare/useAcord'
import { opresteaPixelul, trimitePixel } from '@/lib/marketing/pixel'
import { estePaginaPublica } from '@/lib/masurare/evenimente'

/** `PageView` doar pe paginile publice și doar cu acordul pentru reclamă (promptul 50, §8). */
export function PixelMeta() {
  const pathname = usePathname()
  const marketing = useAcord()?.marketing

  useEffect(() => {
    if (marketing === 'nu') opresteaPixelul()
    else if (marketing === 'da' && estePaginaPublica(pathname)) trimitePixel('PageView')
  }, [pathname, marketing])

  return null
}
