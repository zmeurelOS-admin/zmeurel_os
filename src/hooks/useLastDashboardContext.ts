'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { citesteCheie, scrieCheie } from '@/lib/storage/chei'

const STORAGE_KEY = 'caiet_last_context'

/**
 * Persistă preferința fermă vs asociație și restaurează asociația la revenire pe /dashboard
 * doar la primul mount al sesiunii client (nu la navigări ulterioare către /dashboard).
 */
export function useLastDashboardContext() {
  const pathname = usePathname()
  const router = useRouter()
  const { associationRole } = useDashboardAuth()
  const initialHandledRef = useRef(false)

  useEffect(() => {
    if (!initialHandledRef.current) {
      initialHandledRef.current = true
      if (pathname === '/dashboard' && associationRole) {
        try {
          if (citesteCheie(STORAGE_KEY) === 'association') {
            router.replace('/asociatie')
            return
          }
        } catch {
          /* ignore */
        }
      }
    }

    try {
      if (pathname.startsWith('/asociatie')) {
        scrieCheie(STORAGE_KEY, 'association')
      } else {
        scrieCheie(STORAGE_KEY, 'farm')
      }
    } catch {
      /* ignore */
    }
  }, [pathname, associationRole, router])
}
