'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { ClipboardCheck, Package, Plus } from 'lucide-react'

import { AppShell } from '@/components/app/AppShell'
import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { BaraUnelte, Button, CorpDesktop, EmptyState, FileDesktop, FilterPills, Notice, PastilaStare, RandLista, StatTile, StatusPill, TabelDate, TitluLista, VedereListaDetaliu, kitTextAdaptiv as kitText, type ColoanaTabel } from '@/components/kit'
import { ComutatorVedere } from '@/components/comenzi/ComutatoareComenzi'
import { AmCumparatStepForm } from '@/components/magazie/AmCumparatStepForm'
import { AmNumaratStepForm } from '@/components/magazie/AmNumaratStepForm'
import { MagazieIndisponibila, RandMagazie } from '@/components/magazie/RandMagazie'
import { ScreenBody, ScreenHeader } from '@/components/setari/SetariUi'
import { ProdusMagazieClient } from './[produsId]/ProdusMagazieClient'
import { useTrackModuleView } from '@/lib/analytics/useTrackModuleView'
import { accessLevelForModule } from '@/lib/farm-members/access'
import { formatNumber } from '@/lib/format-ro'
import { potrivesteFiltruMagazie, rezumatMagazie, type FiltruMagazie, type StocProdus } from '@/lib/magazie/stoc'
import { randuriTabelMagazie, type RandTabelMagazie } from '@/lib/magazie/tabel'
import { formatCantitateStoc } from '@/lib/magazie/unitati'
import { queryKeys } from '@/lib/query-keys'
import { getMagazieStoc, MagazieIndisponibilaError } from '@/lib/supabase/queries/magazie'
import { getProduseFitosanitare } from '@/lib/supabase/queries/tratamente'
import { aziRo } from '@/lib/tratamente/zile'
import { useIdDinUrl, useVedereDinUrl } from '@/lib/ui/useIdDinUrl'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { cn } from '@/lib/utils'

/** Magazia (`/tratamente/magazie`): stocul produselor de tratament, „+ Am cumpărat” și „Am numărat”. */
export function MagaziePageClient() {
  useTrackModuleView('magazie')
  const router = useRouter()
  const esteDesktop = useEsteDesktop()
  const { memberRole, memberAccess } = useDashboardAuth()
  const esteProprietar = memberRole !== 'operator'
  const poateScrie = esteProprietar || accessLevelForModule(memberAccess, 'tratamente') === 'write'
  const [filtru, setFiltru] = useState<FiltruMagazie>('toate')
  const [cumparatOpen, setCumparatOpen] = useState(false)
  const [numaratOpen, setNumaratOpen] = useState(false)
  const [azi] = useState(() => aziRo())
  const [idAles, alegeId] = useIdDinUrl()
  const [vedere, setVedere] = useVedereDinUrl()

  const stocQuery = useQuery({ queryKey: queryKeys.magazieStoc, queryFn: getMagazieStoc, staleTime: 30_000, retry: (n, error) => !(error instanceof MagazieIndisponibilaError) && n < 1 })
  const catalogQuery = useQuery({ queryKey: queryKeys.produseFitosanitare, queryFn: getProduseFitosanitare, staleTime: 5 * 60_000 })
  const indisponibila = stocQuery.error instanceof MagazieIndisponibilaError
  const stoc = useMemo(() => stocQuery.data ?? [], [stocQuery.data])
  const lista = stoc.filter((rand) => potrivesteFiltruMagazie(rand, filtru))
  const rezumat = rezumatMagazie(stoc)
  const valoare = stoc.reduce((sum, rand) => sum + (rand.valoare ?? 0), 0)
  const areValoare = esteProprietar && stoc.some((rand) => rand.valoare !== null)

  const coloaneMagazie: ColoanaTabel<RandTabelMagazie>[] = [
    { id: 'produs', titlu: 'Produs', valoare: (rand) => rand.produs },
    { id: 'stoc', titlu: 'Stoc', valoare: (rand) => rand.stoc, afisare: (rand) => formatCantitateStoc(rand.stoc, null), aliniere: 'dreapta' },
    { id: 'unitate', titlu: 'Unitate', valoare: (rand) => rand.unitate },
    { id: 'prag', titlu: 'Prag', valoare: (rand) => rand.prag, afisare: (rand) => (rand.prag !== null ? formatCantitateStoc(rand.prag, null) : 'implicit'), aliniere: 'dreapta' },
    {
      id: 'pe_terminate',
      titlu: 'Pe terminate',
      valoare: (rand) => (rand.peTerminate ? 'Da' : 'Nu'),
      afisare: (rand) => (rand.peTerminate ? <StatusPill tone="warning">pe terminate</StatusPill> : '—'),
    },
    // Valoarea există doar la proprietar: operatorul nu are coloana nici în tabel, nici în CSV.
    ...(esteProprietar
      ? [
          {
            id: 'valoare',
            titlu: 'Valoare',
            valoare: (rand: RandTabelMagazie) => rand.valoare,
            afisare: (rand: RandTabelMagazie) => (rand.valoare !== null ? `${formatNumber(rand.valoare, 0)} lei` : '—'),
            aliniere: 'dreapta' as const,
          },
        ]
      : []),
  ]

  const butoane = (
    <div className="grid grid-cols-2 gap-2.5">
      <Button type="button" variant="primary" size="touch-lg" className="min-w-0 whitespace-normal px-3 leading-tight has-[>svg]:px-3" onClick={() => setCumparatOpen(true)}>
        <Plus aria-hidden />
        Am cumpărat
      </Button>
      <Button type="button" variant="neutral" size="touch-lg" className="min-w-0 whitespace-normal px-3 leading-tight has-[>svg]:px-3" onClick={() => setNumaratOpen(true)}>
        <ClipboardCheck aria-hidden />
        Am numărat
      </Button>
    </div>
  )

  // Desktop (promptul 37, §3): filele Tratamentelor în antet, banda de cifre, bara de unelte, lista + fișa pe toată înălțimea.
  const corpDesktop = !esteDesktop ? null : (
    <CorpDesktop
      unelte={
        indisponibila ? null : (
          <BaraUnelte
            file={
              <FileDesktop<typeof filtru>
                aria-label="Filtrează produsele"
                options={[
                  { value: 'toate', label: 'Toate', count: stoc.length },
                  { value: 'pe_terminate', label: 'Pe terminate', count: rezumat.peTerminate },
                  { value: 'fertilizanti', label: 'Fertilizanți' },
                  { value: 'protectie', label: 'Protecție' },
                ]}
                value={filtru}
                onValueChange={setFiltru}
              />
            }
            vedere={<ComutatorVedere vedere={vedere} onVedere={setVedere} />}
          />
        )
      }
    >
      {indisponibila ? (
        <div className="p-6">
          <MagazieIndisponibila />
        </div>
      ) : stocQuery.isError ? (
        <div className="p-5">
          <Notice tone="danger" title="Magazia nu s-a încărcat">
            Verifică internetul și deschide din nou pagina.
          </Notice>
        </div>
      ) : stocQuery.isLoading ? (
        <div className="space-y-2 p-5" aria-busy="true" aria-label="Se încarcă magazia">
          <div className="h-14 animate-pulse rounded-box bg-surface-muted" />
          <div className="h-14 animate-pulse rounded-box bg-surface-muted" />
        </div>
      ) : vedere === 'tabel' ? (
        // Valoarea doar la proprietar (operatorul nu primește prețuri), și în CSV.
        <TabelDate<RandTabelMagazie>
          eticheta="Produsele din magazie"
          coloane={coloaneMagazie}
          randuri={randuriTabelMagazie(lista, { esteProprietar })}
          cheie={(rand) => rand.id}
          onDeschide={(rand) => {
            setVedere('lista')
            alegeId(rand.id, { push: true })
          }}
          numeExport="magazia"
          aziIso={azi}
          gol={<EmptyState icon={<Package />} title="Nimic aici" description="Niciun produs pentru filtrul ales." />}
        />
      ) : lista.length > 0 ? (
        <VedereListaDetaliu<StocProdus>
          etichetaLista="Produsele din magazie"
          elemente={lista}
          cheie={(rand) => rand.produs_id}
          idAles={idAles}
          onAlege={(id, { push }) => alegeId(id, { push })}
          capLista={<TitluLista>{lista.length} {lista.length === 1 ? 'produs' : 'produse'} · „ajunge pentru” din ultima aplicare</TitluLista>}
          randeazaRand={(rand) => (
            <RandLista
              nume={rand.nume}
              valoare={formatCantitateStoc(rand.stoc, rand.unitate)}
              valoareAvertizare={rand.pe_terminate}
              detalii={rand.pe_terminate ? 'pe terminate' : 'în magazie'}
              stare={rand.pe_terminate ? <PastilaStare tone="warning">pe terminate</PastilaStare> : null}
            />
          )}
          randeazaFisa={(rand) => <ProdusMagazieClient key={rand.produs_id} produsId={rand.produs_id} inPanou />}
        />
      ) : (
        <div className="p-6">
          <EmptyState
            icon={<Package />}
            title={stoc.length === 0 ? 'Magazia e goală' : 'Nimic aici'}
            description={stoc.length === 0 ? 'Notează ce ai cumpărat sau numără ce ai în magazie. Apoi fiecare tratament făcut scade singur.' : 'Niciun produs pentru filtrul ales.'}
          />
        </div>
      )}
    </CorpDesktop>
  )

  return (
    <AppShell
      desktop={esteDesktop ? 'plin' : undefined}
      header={
        <ScreenHeader
          title="Magazia"
          backHref="/tratamente"
          desktop={{
            actiune: poateScrie && !indisponibila && !stocQuery.isLoading ? { label: 'Am cumpărat', onClick: () => setCumparatOpen(true) } : null,
            comutatoare: (
              <FileDesktop<'aplicari' | 'plan' | 'capcane' | 'analize' | 'magazia'>
                aria-label="Tratamente"
                options={[
                  { value: 'aplicari', label: 'Aplicări' },
                  { value: 'plan', label: 'Plan' },
                  { value: 'capcane', label: 'Capcane' },
                  { value: 'analize', label: 'Analize' },
                  { value: 'magazia', label: 'Magazia' },
                ]}
                value="magazia"
                onValueChange={(next) => router.push(next === 'magazia' ? '/tratamente/magazie' : next === 'aplicari' ? '/tratamente' : `/tratamente?tab=${next}`)}
              />
            ),
            cifre: indisponibila
              ? []
              : [
                  { cheie: 'produse', valoare: stocQuery.isLoading ? '…' : formatNumber(rezumat.produse), eticheta: 'produse' },
                  { cheie: 'terminate', valoare: rezumat.peTerminate, eticheta: 'pe terminate', ton: rezumat.peTerminate > 0 ? 'avertizare' : undefined },
                  { cheie: 'valoare', valoare: areValoare ? `${formatNumber(valoare, 0)} lei` : '—', eticheta: 'în magazie', ascuns: !esteProprietar },
                ],
            alte:
              poateScrie && !indisponibila && !stocQuery.isLoading ? (
                <Button type="button" variant="neutral" size="d" onClick={() => setNumaratOpen(true)}>
                  <ClipboardCheck aria-hidden />
                  Am numărat
                </Button>
              ) : null,
          }}
        />
      }
      bottomBarFixed
      bottomBar={
        poateScrie && !indisponibila && !stocQuery.isLoading ? (
          <div className="mx-auto w-full max-w-md px-4">
            <div className="rounded-box bg-surface shadow-2">{butoane}</div>
          </div>
        ) : undefined
      }
    >
      {esteDesktop ? corpDesktop : (
      <ScreenBody className="space-y-3.5 pb-28">
        {indisponibila ? (
          <MagazieIndisponibila />
        ) : stocQuery.isError ? (
          <Notice tone="danger" title="Magazia nu s-a încărcat">
            Verifică internetul și deschide din nou pagina.
          </Notice>
        ) : null}

        {!indisponibila ? (
          <>
            {esteProprietar ? (
              <div className="grid grid-cols-2 gap-2.5">
                <StatTile label="Produse" value={stocQuery.isLoading ? '…' : formatNumber(rezumat.produse)} />
                <StatTile label="Valoare în magazie" value={stocQuery.isLoading ? '…' : areValoare ? formatNumber(valoare, 0) : '—'} unit={areValoare ? 'lei' : undefined} />
              </div>
            ) : (
              <p className={cn('text-fg-muted', kitText.secondary)}>{stocQuery.isLoading ? 'Se încarcă…' : rezumat.text}</p>
            )}

            {/* Pe desktop bara de jos nu există: butoanele stau în pagină. */}
            {poateScrie && !esteDesktop ? <div className="hidden md:block">{butoane}</div> : null}

            <FilterPills
              aria-label="Filtrează produsele"
              options={[
                { value: 'toate', label: 'Toate' },
                { value: 'pe_terminate', label: rezumat.peTerminate > 0 ? `Pe terminate · ${rezumat.peTerminate}` : 'Pe terminate' },
                { value: 'fertilizanti', label: 'Fertilizanți' },
                { value: 'protectie', label: 'Protecție' },
              ]}
              value={filtru}
              onValueChange={setFiltru}
            />

            {stocQuery.isLoading ? (
              <div className="space-y-2" aria-busy="true" aria-label="Se încarcă magazia">
                <div className="h-[92px] animate-pulse rounded-box bg-surface-muted" />
                <div className="h-[92px] animate-pulse rounded-box bg-surface-muted" />
              </div>
            ) : esteDesktop && vedere === 'tabel' ? (
              // Desktop (promptul 36, §A2): Tabel cu CSV; valoarea doar la proprietar (operatorul nu primește prețuri).
              <TabelDate<RandTabelMagazie>
                eticheta="Produsele din magazie"
                coloane={coloaneMagazie}
                randuri={randuriTabelMagazie(lista, { esteProprietar })}
                cheie={(rand) => rand.id}
                onDeschide={(rand) => {
                  setVedere('lista')
                  alegeId(rand.id, { push: true })
                }}
                numeExport="magazia"
                aziIso={azi}
                gol={<EmptyState icon={<Package />} title="Nimic aici" description="Niciun produs pentru filtrul ales." />}
              />
            ) : esteDesktop && lista.length > 0 ? (
              // Desktop (promptul 36, §A2): lista produselor cu fișa produsului în dreapta.
              <VedereListaDetaliu<StocProdus>
                etichetaLista="Produsele din magazie"
                elemente={lista}
                cheie={(rand) => rand.produs_id}
                idAles={idAles}
                onAlege={(id, { push }) => alegeId(id, { push })}
                randeazaRand={(rand) => (
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="min-w-0 flex-1 break-words font-bold text-fg">{rand.nume}</span>
                      <span className="shrink-0 font-bold text-fg">{formatCantitateStoc(rand.stoc, rand.unitate)}</span>
                    </div>
                    {rand.pe_terminate ? <StatusPill tone="warning">pe terminate</StatusPill> : null}
                  </div>
                )}
                randeazaFisa={(rand) => <ProdusMagazieClient key={rand.produs_id} produsId={rand.produs_id} inPanou />}
              />
            ) : lista.length > 0 ? (
              <ul className="space-y-2">
                {lista.map((rand) => (
                  <li key={rand.produs_id}>
                    <RandMagazie rand={rand} onClick={() => router.push(`/tratamente/magazie/${rand.produs_id}`)} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={<Package />}
                title={stoc.length === 0 ? 'Magazia e goală' : 'Nimic aici'}
                description={
                  stoc.length === 0
                    ? 'Notează ce ai cumpărat sau numără ce ai în magazie. Apoi fiecare tratament făcut scade singur.'
                    : 'Niciun produs pentru filtrul ales.'
                }
              />
            )}

            {stoc.length > 0 ? (
              <p className={cn('px-1 text-fg-muted', kitText.helper)}>„Ajunge pentru” se calculează din cât a cerut ultima aplicare a produsului. Tratamentele planificate nu scad.</p>
            ) : null}
          </>
        ) : null}
      </ScreenBody>
      )}

      <AmCumparatStepForm open={cumparatOpen} onOpenChange={setCumparatOpen} todayIso={azi} catalog={catalogQuery.data ?? []} stoc={stoc} esteProprietar={esteProprietar} />
      <AmNumaratStepForm open={numaratOpen} onOpenChange={setNumaratOpen} todayIso={azi} catalog={catalogQuery.data ?? []} stoc={stoc} />
    </AppShell>
  )
}
