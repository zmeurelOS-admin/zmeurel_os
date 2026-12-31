'use client'

import { useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'

import { usePushSubscription } from '@/components/notifications/usePushSubscription'
import { adaptiv } from '@/components/kit/desktop/adaptiv'
import { Button } from '@/components/ui/button'
import { dispatchDemoBannerDismissed, useDemoBannerVisible } from '@/hooks/useDemoBannerVisible'
import { prepareClientBeforeServerSignOut } from '@/lib/auth/server-sign-out-form'
import { cuSursa } from '@/lib/masurare/intrare'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { cn } from '@/lib/utils'

export function DemoBanner() {
  const isVisible = useDemoBannerVisible()
  const queryClient = useQueryClient()
  const { unsubscribe: unsubscribePush } = usePushSubscription()
  // Pe desktop: banda de 32 px, butonul `d`, „×” `d-icon` (promptul 39, §2). Telefonul rămâne cum era.
  const esteDesktop = useEsteDesktop()

  if (!isVisible) return null

  return (
    <div data-banner="demo" className={cn('z-50 w-full bg-[var(--agri-primary)] px-4 py-3', adaptiv.bannerDemo)}>
      <div className={cn('mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3', adaptiv.bannerDemoRand)}>
        <p className={cn('text-sm font-medium text-primary-contrast', adaptiv.bannerText)}>
          🌱 Ești în modul demo. Datele vor fi șterse. Când ești gata, creează-ți ferma ta.
        </p>
        <div className="flex items-center gap-2">
          <form
            action="/api/auth/leave-demo"
            method="POST"
            onSubmit={async (event) => {
              event.preventDefault()
              const form = event.currentTarget
              await prepareClientBeforeServerSignOut(queryClient, { unsubscribePush })
              form.action = cuSursa('/api/auth/leave-demo')
              form.submit()
            }}
          >
            <Button
              type="submit"
              data-testid="demo-banner-create-farm"
              size={esteDesktop ? 'd' : 'sm'}
              className={cn(
                'bg-[var(--agri-surface)] font-semibold text-[var(--agri-primary)] hover:opacity-90',
                esteDesktop ? 'rounded-full' : 'h-8 rounded-full px-4 text-sm',
              )}
            >
              Creează-ți ferma →
            </Button>
          </form>
          {esteDesktop ? (
            <Button
              type="button"
              size="d-icon"
              variant="quiet"
              aria-label="Închide"
              className="text-primary-contrast hover:bg-white/20 hover:text-primary-contrast"
              onClick={dispatchDemoBannerDismissed}
            >
              <X aria-hidden />
            </Button>
          ) : (
            <button
              type="button"
              aria-label="Închide"
              className="rounded-full p-1 text-primary-contrast transition-colors hover:bg-white/20"
              onClick={dispatchDemoBannerDismissed}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
