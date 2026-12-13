'use client'

import { useState } from 'react'

import { AppShell } from '@/components/app/AppShell'
import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { Button, EmptyState, FileDesktop, FilterPills, dText } from '@/components/kit'
import { ProfitAniDesktop } from '@/components/rapoarte/ProfitAniDesktop'
import { OPTIUNI_IMPARTIRE, ProfitAniTelefon } from '@/components/rapoarte/ProfitAniTelefon'
import { useProfitAni } from '@/components/rapoarte/useProfitAni'
import { ScreenBody, ScreenHeader } from '@/components/setari/SetariUi'
import { useTrackModuleView } from '@/lib/analytics/useTrackModuleView'
import { vedeBanii } from '@/lib/navigatie/meniu'
import type { ImpartireComune } from '@/lib/rapoarte/profit-parcela'
import { useTodayIso } from '@/lib/ui/use-today-iso'
import { cn } from '@/lib/utils'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'

export function ProfitParcelePageClient() {
  useTrackModuleView('rapoarte')
  const azi = useTodayIso()
  const esteDesktop = useEsteDesktop()
  const { memberRole, memberAccess } = useDashboardAuth()
  const proprietar = vedeBanii({ memberRole, memberAccess })
  const query = useProfitAni(azi, proprietar)
  /** Pornește mereu pe „Nu” și nu se ține minte: împărțirea e o privire, nu o setare. */
  const [impartire, setImpartire] = useState<ImpartireComune>('nu')
  const [anAles, setAnAles] = useState<string | null>(null)

  const ani = query.data ?? []
  const an = ani.find((item) => String(item.an) === anAles) ?? ani[0] ?? null

  let corp: React.ReactNode
  if (!proprietar) {
    corp = (
      <ScreenBody>
        <EmptyState title="Doar pentru proprietar" description="Profitul pe parcele îl vede doar proprietarul fermei." />
      </ScreenBody>
    )
  } else if (query.isError) {
    corp = (
      <ScreenBody>
        <EmptyState
          title="Cifrele nu s-au putut încărca"
          description="Verifică internetul și încearcă din nou."
          action={
            <Button type="button" variant="neutral" size="touch" loading={query.isRefetching} onClick={() => void query.refetch()}>
              Reîncearcă
            </Button>
          }
        />
      </ScreenBody>
    )
  } else if (!query.data) {
    corp = (
      <ScreenBody>
        <div className="space-y-3" aria-busy="true" aria-label="Se calculează profitul pe parcele">
          <div className="h-touch animate-pulse rounded-box bg-surface-muted" />
          <div className="h-40 animate-pulse rounded-box bg-surface-muted" />
        </div>
      </ScreenBody>
    )
  } else if (!an) {
    corp = (
      <ScreenBody>
        <EmptyState title="Încă nu e nimic de arătat" description="Profitul pe parcele apare după prima recoltare sau cheltuială." />
      </ScreenBody>
    )
  } else if (esteDesktop) {
    corp = <ProfitAniDesktop ani={ani} impartire={impartire} />
  } else {
    corp = (
      <ScreenBody className="space-y-3.5 pb-8">
        <FilterPills aria-label="Anul" options={ani.map((item) => ({ value: String(item.an), label: String(item.an) }))} value={String(an.an)} onValueChange={setAnAles} />
        <ProfitAniTelefon profit={an.profit} an={an.an} impartire={impartire} onImpartire={setImpartire} />
      </ScreenBody>
    )
  }

  return (
    <AppShell
      desktop={esteDesktop ? 'plin' : undefined}
      header={
        <ScreenHeader
          title="Profit pe parcele"
          titleDesktop="Profit pe parcele, pe ani"
          backHref="/rapoarte"
          desktop={{
            comutatoare: proprietar ? (
              <div className="flex items-center gap-2">
                <span className={cn('text-fg-muted', dText.secundar)}>Împarte comunele după</span>
                <FileDesktop aria-label="Împarte comunele după" options={OPTIUNI_IMPARTIRE} value={impartire} onValueChange={setImpartire} />
              </div>
            ) : null,
            faraCautare: true,
          }}
        />
      }
    >
      {corp}
    </AppShell>
  )
}
