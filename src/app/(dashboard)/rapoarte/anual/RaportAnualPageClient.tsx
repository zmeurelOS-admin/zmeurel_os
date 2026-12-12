'use client'

import { useCallback, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Download } from 'lucide-react'

import { AppShell } from '@/components/app/AppShell'
import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { Button, EmptyState, FileDesktop, NavigarePerioada } from '@/components/kit'
import { RaportAnual } from '@/components/rapoarte/anual/RaportAnual'
import { RaportAnualDesktop, SezonDesktop } from '@/components/rapoarte/anual/RaportAnualDesktop'
import { ScreenBody, ScreenHeader } from '@/components/setari/SetariUi'
import { useTrackModuleView } from '@/lib/analytics/useTrackModuleView'
import { trackEvent } from '@/lib/analytics/trackEvent'
import { APP_NAME } from '@/lib/brand'
import { vedeBanii } from '@/lib/navigatie/meniu'
import { usePraguriPret } from '@/lib/pret-standard'
import {
  calculeazaRaport,
  calitateDate,
  hrefPerioada,
  htmlRaportAnual,
  perioadaAn,
  perioadaDinParametri,
  perioadaSezon,
  recomandari as genereazaRecomandari,
  type DateAnual,
  type PerioadaAnual,
} from '@/lib/rapoarte/anual'
import { toast } from '@/lib/ui/toast'
import { useTodayIso } from '@/lib/ui/use-today-iso'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'

/** Deschide HTML-ul raportului în fereastra de tipărire a browserului („Salvează ca PDF”), ca exportul din Rapoarte. */
function tipareste(html: string): boolean {
  const fereastra = window.open('', '_blank', 'width=960,height=720')
  if (!fereastra) return false
  fereastra.document.write(html)
  fereastra.document.close()
  fereastra.focus()
  fereastra.print()
  return true
}

/** Sezonul implicit când se trece de la „An” la „Sezon”: 1 martie – 30 noiembrie din anul ales. */
const sezonImplicit = (an: number) => perioadaSezon(`${an}-03-01`, `${an}-11-30`)

export function RaportAnualPageClient({ date }: { date: DateAnual | null }) {
  useTrackModuleView('rapoarte')
  const router = useRouter()
  const cautare = useSearchParams()
  const azi = useTodayIso()
  const esteDesktop = useEsteDesktop()
  const praguri = usePraguriPret()
  const { farmName, memberRole, memberAccess } = useDashboardAuth()
  const proprietar = vedeBanii({ memberRole, memberAccess })

  const perioada = useMemo(
    () => (azi ? perioadaDinParametri({ an: cautare.get('an'), de: cautare.get('de'), pana: cautare.get('pana') }, azi) : null),
    [azi, cautare],
  )
  const anCurent = azi ? Number(azi.slice(0, 4)) : new Date().getFullYear()

  const raport = useMemo(() => (date && perioada ? calculeazaRaport(date, perioada) : null), [date, perioada])
  const calitate = useMemo(() => (date && raport ? calitateDate(date, raport, praguri) : null), [date, raport, praguri])
  const recomandari = useMemo(() => (raport && calitate ? genereazaRecomandari(raport, calitate) : []), [raport, calitate])

  const schimbaPerioada = useCallback(
    (noua: PerioadaAnual) => {
      router.replace(hrefPerioada(noua), { scroll: false })
    },
    [router],
  )

  const descarcaPdf = useCallback(() => {
    if (!raport || !calitate) return
    const html = htmlRaportAnual({
      raport,
      calitate,
      recomandari,
      numeFerma: farmName ?? '',
      generatLa: azi ?? '',
    })
    if (!tipareste(html)) {
      toast.error(`Browserul a blocat fereastra de tipărire. Permite ferestrele noi pentru ${APP_NAME} și încearcă din nou.`)
      return
    }
    trackEvent({ eventName: 'export_raport', moduleName: 'rapoarte', status: 'success', metadata: { format: 'pdf', reportType: `raport_anual_${raport.perioada.tip}` } })
  }, [azi, calitate, farmName, raport, recomandari])

  const gata = Boolean(raport && calitate && perioada)

  return (
    <AppShell
      desktop={esteDesktop ? 'panou' : undefined}
      header={
        <ScreenHeader
          title="Raport anual"
          titleDesktop="Raport financiar"
          backHref="/rapoarte"
          desktop={
            proprietar && perioada
              ? {
                  comutatoare: (
                    <FileDesktop
                      aria-label="Perioada"
                      options={[
                        { value: 'an', label: 'Anul' },
                        { value: 'sezon', label: 'Sezonul' },
                      ]}
                      value={perioada.tip}
                      onValueChange={(tip) => schimbaPerioada(tip === 'an' ? perioadaAn(perioada.an) : sezonImplicit(perioada.an))}
                    />
                  ),
                  selector:
                    perioada.tip === 'an' ? (
                      <NavigarePerioada
                        eticheta={String(perioada.an)}
                        etichetaInapoi="Anul dinainte"
                        etichetaInainte="Anul următor"
                        onInapoi={() => schimbaPerioada(perioadaAn(perioada.an - 1))}
                        onInainte={() => schimbaPerioada(perioadaAn(perioada.an + 1))}
                        inainteDezactivat={perioada.an >= anCurent}
                      />
                    ) : (
                      <SezonDesktop perioada={perioada} onPerioada={schimbaPerioada} />
                    ),
                  alte: (
                    <Button type="button" variant="neutral" size="d" disabled={!gata} onClick={descarcaPdf}>
                      <Download aria-hidden />
                      Descarcă PDF
                    </Button>
                  ),
                }
              : undefined
          }
        />
      }
    >
      {!proprietar ? (
        <ScreenBody>
          <EmptyState title="Doar pentru proprietar" description="Raportul financiar îl vede doar proprietarul fermei." />
        </ScreenBody>
      ) : !date ? (
        <ScreenBody>
          <EmptyState title="Raportul nu s-a putut încărca" description="Verifică legătura la internet și deschide pagina din nou." />
        </ScreenBody>
      ) : raport && calitate && perioada ? (
        esteDesktop ? (
          <RaportAnualDesktop raport={raport} calitate={calitate} recomandari={recomandari} perioada={perioada} />
        ) : (
          <ScreenBody className="pb-8">
            <RaportAnual
              raport={raport}
              calitate={calitate}
              recomandari={recomandari}
              perioada={perioada}
              onPerioada={schimbaPerioada}
              anCurent={anCurent}
              onPdf={descarcaPdf}
            />
          </ScreenBody>
        )
      ) : (
        <ScreenBody>
          <div className="space-y-3" aria-busy="true" aria-label="Se calculează raportul">
            <div className="h-36 animate-pulse rounded-card bg-surface-muted" />
            <div className="h-40 animate-pulse rounded-box bg-surface-muted" />
          </div>
        </ScreenBody>
      )}
    </AppShell>
  )
}
