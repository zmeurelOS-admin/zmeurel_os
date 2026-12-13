'use client'

import { useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { FileSpreadsheet, FileText } from 'lucide-react'

import { AppShell } from '@/components/app/AppShell'
import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { Button, EmptyState, FileDesktop, NavigarePerioada } from '@/components/kit'
import { FoaieAntet } from '@/components/registru/FoaieAntet'
import { FoaieRand } from '@/components/registru/FoaieRand'
import { RegistruDesktop } from '@/components/registru/RegistruDesktop'
import { RegistruTelefon } from '@/components/registru/RegistruTelefon'
import { useRegistru } from '@/components/registru/useRegistru'
import type { VedereRegistruProps } from '@/components/registru/tipuri'
import { ScreenBody, ScreenHeader } from '@/components/setari/SetariUi'
import { trackEvent } from '@/lib/analytics/trackEvent'
import { useTrackModuleView } from '@/lib/analytics/useTrackModuleView'
import { APP_NAME } from '@/lib/brand'
import { descarcaBlob, tipareste } from '@/lib/export/fisiere'
import { monthOfIso, shiftMonthRef } from '@/lib/financial/view'
import { vedeBanii } from '@/lib/navigatie/meniu'
import { fisierExcelRegistru, htmlRegistru, numeLuna, perioadaDinAdresa, registru as calculeazaRegistru, registruPeLuna, type ExportRegistru } from '@/lib/rapoarte/registru'
import { toast } from '@/lib/ui/toast'
import { useTodayIso } from '@/lib/ui/use-today-iso'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'

const mutaLuna = (luna: string, cu: number) => {
  const noua = shiftMonthRef(monthOfIso(luna), cu)
  return `${noua.year}-${String(noua.month).padStart(2, '0')}`
}

export function RegistruPageClient() {
  useTrackModuleView('rapoarte')
  const router = useRouter()
  const cautare = useSearchParams()
  const azi = useTodayIso()
  const esteDesktop = useEsteDesktop()
  const { memberRole, memberAccess } = useDashboardAuth()
  const proprietar = vedeBanii({ memberRole, memberAccess })
  const query = useRegistru(proprietar)
  const [cheieRand, setCheieRand] = useState<string | null>(null)
  const [antetDeschis, setAntetDeschis] = useState(false)

  const perioada = useMemo(() => (azi ? perioadaDinAdresa({ an: cautare.get('an'), luna: cautare.get('luna') }, azi) : null), [azi, cautare])
  const peAn = useMemo(() => (query.data && perioada && azi ? calculeazaRegistru(query.data.date, perioada.an, azi) : null), [azi, perioada, query.data])
  const ales = useMemo(() => (peAn && perioada ? (perioada.luna ? registruPeLuna(peAn, perioada.luna) : peAn) : null), [peAn, perioada])

  const mergi = (parametri: string) => router.replace(`/rapoarte/registru?${parametri}`, { scroll: false })
  const exportul = (): ExportRegistru | null => (ales && perioada && query.data && azi ? { registru: ales, antet: query.data.antet, luna: perioada.luna, azi } : null)
  const urmarit = (format: 'pdf' | 'xlsx') => trackEvent({ eventName: 'export_raport', moduleName: 'rapoarte', status: 'success', metadata: { format, reportType: 'registru_incasari_plati' } })

  const descarcaPdf = () => {
    const input = exportul()
    if (!input) return
    if (!tipareste(htmlRegistru(input))) {
      toast.error(`Browserul a blocat fereastra de tipărire. Permite ferestrele noi pentru ${APP_NAME} și încearcă din nou.`)
      return
    }
    urmarit('pdf')
  }
  const descarcaExcel = async () => {
    const input = exportul()
    if (!input) return
    try {
      const { nume, continut } = await fisierExcelRegistru(input)
      descarcaBlob(nume, new Blob([continut], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
      urmarit('xlsx')
    } catch {
      toast.error('Fișierul Excel nu s-a putut face. Verifică internetul și încearcă din nou.')
    }
  }

  let vedere: VedereRegistruProps | null = null
  if (ales && perioada && query.data && azi) {
    const { luna, an } = perioada
    const lunaAzi = azi.slice(0, 7)
    const anAzi = Number(azi.slice(0, 4))
    vedere = {
      registru: ales,
      luna,
      antet: query.data.antet,
      eticheta: luna ? numeLuna(luna) : `Anul ${an}`,
      cumulat: luna ? ales.luni[0].cumulat : ales.total,
      sePoateNota: query.data.sePoateNota,
      navigare: luna
        ? { etichetaInapoi: 'Luna dinainte', etichetaInainte: 'Luna următoare', onInapoi: () => mergi(`luna=${mutaLuna(luna, -1)}`), onInainte: () => mergi(`luna=${mutaLuna(luna, 1)}`), inainteDezactivat: luna >= lunaAzi }
        : { etichetaInapoi: 'Anul dinainte', etichetaInainte: 'Anul următor', onInapoi: () => mergi(`an=${an - 1}`), onInainte: () => mergi(`an=${an + 1}`), inainteDezactivat: an >= anAzi },
      onTip: (tip) => mergi(tip === 'an' ? `an=${an}` : `luna=${an === anAzi ? lunaAzi : `${an}-12`}`),
      onLuna: (urmatoarea) => mergi(`luna=${urmatoarea}`),
      onRand: (rand) => setCheieRand(rand.cheie),
      onAntet: () => setAntetDeschis(true),
      onPdf: descarcaPdf,
      onExcel: () => void descarcaExcel(),
    }
  }

  return (
    <AppShell
      desktop={esteDesktop ? 'plin' : undefined}
      header={
        <ScreenHeader
          title={esteDesktop ? 'Registrul de încasări și plăți' : 'Încasări și plăți'}
          backHref="/rapoarte"
          desktop={
            vedere
              ? {
                  comutatoare: (
                    <FileDesktop
                      aria-label="Perioada"
                      options={[
                        { value: 'luna', label: 'Luna' },
                        { value: 'an', label: 'Anul' },
                      ]}
                      value={vedere.luna ? 'luna' : 'an'}
                      onValueChange={vedere.onTip}
                    />
                  ),
                  selector: <NavigarePerioada eticheta={vedere.eticheta} {...vedere.navigare} />,
                  faraCautare: true,
                  alte: (
                    <>
                      {vedere.sePoateNota ? (
                        <Button type="button" variant="quiet" size="d" onClick={vedere.onAntet}>
                          Antetul
                        </Button>
                      ) : null}
                      <Button type="button" variant="neutral" size="d" onClick={vedere.onExcel}>
                        <FileSpreadsheet aria-hidden />
                        Excel
                      </Button>
                      <Button type="button" variant="primary" size="d" onClick={vedere.onPdf}>
                        <FileText aria-hidden />
                        PDF
                      </Button>
                    </>
                  ),
                }
              : undefined
          }
        />
      }
    >
      {!proprietar ? (
        <ScreenBody>
          <EmptyState title="Doar pentru proprietar" description="Registrul de încasări și plăți îl vede doar proprietarul fermei." />
        </ScreenBody>
      ) : vedere ? (
        esteDesktop ? (
          <RegistruDesktop registru={vedere.registru} luna={vedere.luna} eticheta={vedere.eticheta} onRand={vedere.onRand} />
        ) : (
          <ScreenBody className="space-y-3.5 pb-8">
            <RegistruTelefon {...vedere} />
          </ScreenBody>
        )
      ) : query.isError ? (
        <ScreenBody>
          <EmptyState
            title="Registrul nu s-a putut încărca"
            description="Verifică internetul și încearcă din nou."
            action={
              <Button type="button" variant="neutral" size="touch" loading={query.isRefetching} onClick={() => void query.refetch()}>
                Reîncearcă
              </Button>
            }
          />
        </ScreenBody>
      ) : (
        <ScreenBody>
          <div className="space-y-3" aria-busy="true" aria-label="Se face registrul">
            <div className="h-touch animate-pulse rounded-box bg-surface-muted" />
            <div className="h-40 animate-pulse rounded-box bg-surface-muted" />
          </div>
        </ScreenBody>
      )}

      <FoaieRand rand={cheieRand ? (ales?.randuri.find((rand) => rand.cheie === cheieRand) ?? null) : null} sePoateNota={query.data?.sePoateNota ?? false} onInchide={() => setCheieRand(null)} />
      {antetDeschis && query.data ? <FoaieAntet date={query.data} onInchide={() => setAntetDeschis(false)} /> : null}
    </AppShell>
  )
}
