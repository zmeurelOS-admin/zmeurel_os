'use client'

import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, CircleAlert, FlaskConical, Hourglass } from 'lucide-react'

import { ActiuniFisa, BottomSheet, Button, EmptyState, ListRow, Notice, PastilaStare, RandLista, TabelDate, TitluLista, VedereListaDetaliu, kitTextAdaptiv as kitText, type ActiuneFisa, type ColoanaTabel } from '@/components/kit'
import { AnalizaFisaContinut } from '@/components/analize/AnalizaFisa'
import { FisaAnalizaDesktop } from '@/components/analize/FisaAnalizaDesktop'
import { RaportSheet } from '@/components/analize/RaportSheet'
import type { ParcelaAnaliza } from '@/components/analize/AnalizaNouaStepForm'
import { dataScurtaAnaliza, ordoneazaAnalize, textParceleAnaliza, titluAnaliza, ultimaCuRezultat } from '@/lib/analize/lista'
import { depasesteLimita, type AnalizaRow } from '@/lib/analize/model'
import { ETICHETA_STARE_ANALIZA, randuriTabelAnalize, type RandTabelAnaliza } from '@/lib/analize/tabel'
import type { ActivitatePentruAnaliza, AplicarePentruAnaliza } from '@/lib/analize/tratamente-inainte'
import { queryKeys } from '@/lib/query-keys'
import { AnalizeIndisponibileError, getAnalize } from '@/lib/supabase/queries/analize'
import { ZiCuDataRo } from '@/lib/tratamente/zile'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import type { VedereDesktopFila } from '@/lib/ui/vedere-desktop'
import { cn } from '@/lib/utils'

function Insigna({ status }: { status: AnalizaRow['status'] }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-11 shrink-0 items-center justify-center rounded-control [&_svg]:size-5',
        status === 'la_laborator' && 'bg-info-bg text-info-text',
        status === 'conform' && 'bg-success-bg text-success-text',
        status === 'neconform' && 'bg-danger-bg text-danger-text',
      )}
    >
      {status === 'la_laborator' ? <Hourglass /> : status === 'conform' ? <Check strokeWidth={2.6} /> : <CircleAlert />}
    </span>
  )
}

function detaliuRand(analiza: AnalizaRow, azi: string): string {
  if (analiza.status === 'la_laborator') {
    return [`La laborator din ${dataScurtaAnaliza(analiza.data_predare ?? analiza.data_prelevare, azi)}`, analiza.laborator].filter(Boolean).join(' · ')
  }
  const verdict = analiza.status === 'conform' ? 'Conform' : 'Neconform'
  const analizat = analiza.ce_s_a_analizat?.trim()
  const scurt = analizat ? (analizat.length > 40 ? `${analizat.slice(0, 40).trim()}…` : analizat).toLocaleLowerCase('ro-RO') : null
  return [verdict, scurt, analiza.buletin_data ? `rezultat ${dataScurtaAnaliza(analiza.buletin_data, azi)}` : null].filter(Boolean).join(' · ')
}

export interface AnalizeTabProps {
  azi: string
  parcele: ParcelaAnaliza[]
  /** Toate parcelele (și cele personale), pentru numele din analizele vechi. */
  numeParcele: ReadonlyMap<string, string>
  aplicari: readonly AplicarePentruAnaliza[]
  activitati: readonly ActivitatePentruAnaliza[]
  poateScrie: boolean
  esteProprietar: boolean
  onAnalizaNoua: () => void
  onEditeazaPrelevarea: (analiza: AnalizaRow) => void
  onAdaugaRezultat: (analiza: AnalizaRow) => void
  /** Deschide raportul unei analize (ex. după „Salvează și fă raportul”). */
  raportDeschis: string | null
  onRaportDeschisChange: (id: string | null) => void
  /** Desktop (promptul 36, §A2): listă + fișa analizei, sau Tabel. Pe telefon lipsește. */
  desktop?: VedereDesktopFila
}

/**
 * Tratamente → „Analize”: „Ultima analiză” sus, apoi lista (cele la laborator sus, cu albastru; titlul = parcelele +
 * data prelevării). O analiză se deschide în fișa ei (etapele, tratamentele din cele 30 de zile dinainte); una
 * conformă are și raportul (link public, PDF, afiș cu QR).
 */
export function AnalizeTab(props: AnalizeTabProps) {
  const { azi, numeParcele, aplicari, activitati, poateScrie } = props
  const queryClient = useQueryClient()
  const esteDesktop = useEsteDesktop()
  const analizeQuery = useQuery({ queryKey: queryKeys.analize, queryFn: getAnalize, staleTime: 30_000, retry: (n, error) => !(error instanceof AnalizeIndisponibileError) && n < 1 })
  const analize = useMemo(() => ordoneazaAnalize(analizeQuery.data ?? []), [analizeQuery.data])
  const ultima = useMemo(() => ultimaCuRezultat(analize), [analize])
  const indisponibil = analizeQuery.error instanceof AnalizeIndisponibileError

  const [fisaId, setFisaId] = useState<string | null>(null)
  const [fisaOpen, setFisaOpen] = useState(false)
  const fisa = analize.find((analiza) => analiza.id === fisaId) ?? null


  // Nimic peste altceva: foaia se închide înainte să se deschidă formularul sau raportul.
  const dinFisa = (actiune: () => void) => {
    setFisaOpen(false)
    window.setTimeout(actiune, 180)
  }

  const nume = (analiza: AnalizaRow) => textParceleAnaliza(analiza.parcele, numeParcele)

  if (indisponibil) {
    return (
      <Notice tone="info" title="Analizele vor merge după actualizarea bazei de date">
        Până atunci poți nota tratamentele ca de obicei.
      </Notice>
    )
  }

  const raportSheet = (
    <RaportSheet
      analiza={analize.find((analiza) => analiza.id === props.raportDeschis) ?? null}
      onClose={() => props.onRaportDeschisChange(null)}
      poateScrie={poateScrie}
      esteProprietar={props.esteProprietar}
      onSchimbat={() => void queryClient.invalidateQueries({ queryKey: queryKeys.analize })}
    />
  )

  // Desktop (promptul 36, §A2): lista analizelor cu fișa în dreapta (aceleași etape și tratamente ca foaia), sau Tabel.
  // Raportul unei analize conforme se deschide în fereastra lui (`RaportSheet`), ca pe telefon.
  if (esteDesktop && props.desktop) {
    const desktop = props.desktop
    const actiuni = (analiza: AnalizaRow): { principala: ActiuneFisa | null; rand: ActiuneFisa[]; meniu: ActiuneFisa[] } => ({
      principala:
        analiza.status === 'conform'
          ? { cheie: 'raport', eticheta: 'Vezi raportul', onClick: () => props.onRaportDeschisChange(analiza.id) }
          : poateScrie && analiza.status === 'la_laborator'
            ? { cheie: 'rezultat', eticheta: 'Adaugă rezultatul', onClick: () => props.onAdaugaRezultat(analiza) }
            : null,
      rand: poateScrie && analiza.status !== 'la_laborator' ? [{ cheie: 'editeaza-rezultat', eticheta: 'Editează rezultatul', onClick: () => props.onAdaugaRezultat(analiza) }] : [],
      meniu: poateScrie ? [{ cheie: 'editeaza-prelevarea', eticheta: 'Editează prelevarea', onClick: () => props.onEditeazaPrelevarea(analiza) }] : [],
    })
    const coloane: ColoanaTabel<RandTabelAnaliza>[] = [
      { id: 'data', titlu: 'Prelevată', valoare: (rand) => rand.dataPrelevare, afisare: (rand) => ZiCuDataRo(rand.dataPrelevare) },
      { id: 'parcele', titlu: 'Parcele', valoare: (rand) => rand.parcele },
      { id: 'laborator', titlu: 'Laborator', valoare: (rand) => rand.laborator },
      {
        id: 'stare',
        titlu: 'Stare',
        valoare: (rand) => ETICHETA_STARE_ANALIZA[rand.stare],
        afisare: (rand) => (
          <PastilaStare tone={rand.stare === 'conform' ? 'success' : rand.stare === 'neconform' ? 'danger' : 'info'}>{ETICHETA_STARE_ANALIZA[rand.stare]}</PastilaStare>
        ),
      },
      { id: 'buletin', titlu: 'Buletin', valoare: (rand) => rand.buletin },
    ]
    // Promptul 37, §3: pe toată înălțimea corpului de desktop.
    return (
      <div className="h-full min-h-0">
        {analizeQuery.isLoading ? (
          <div className="space-y-2 p-5" aria-busy="true" aria-label="Se încarcă analizele">
            <div className="h-14 animate-pulse rounded-box bg-surface-muted" />
          </div>
        ) : analizeQuery.isError ? (
          <div className="p-5">
          <Notice tone="danger" title="Analizele nu s-au încărcat">
            Verifică internetul și deschide din nou pagina.
          </Notice>
          </div>
        ) : desktop.vedere === 'tabel' ? (
          <TabelDate<RandTabelAnaliza>
            eticheta="Analizele"
            coloane={coloane}
            randuri={randuriTabelAnalize(analize, numeParcele)}
            cheie={(rand) => rand.id}
            onDeschide={(rand) => desktop.onDeschideDinTabel(rand.id)}
            numeExport="analize"
            aziIso={azi}
            gol={<EmptyState icon={<FlaskConical />} title="Nicio analiză încă" description="Notează prima analiză." />}
          />
        ) : analize.length === 0 ? (
          <div className="p-6">
          <EmptyState
            icon={<FlaskConical />}
            title="Nicio analiză încă"
            description="Treci fiecare analiză de la prelevare până la rezultat. Din rezultat faci raportul pentru clienți: link, PDF și afiș cu QR."
          />
          </div>
        ) : (
          <VedereListaDetaliu<AnalizaRow>
            etichetaLista="Analizele"
            elemente={analize}
            cheie={(analiza) => analiza.id}
            idAles={desktop.idAles}
            onAlege={desktop.onAlege}
            capLista={<TitluLista>{analize.length} {analize.length === 1 ? 'analiză' : 'analize'}</TitluLista>}
            randeazaRand={(analiza) => (
              <RandLista
                nume={titluAnaliza(analiza, numeParcele, azi)}
                detalii={detaliuRand(analiza, azi)}
                stare={
                  <PastilaStare tone={analiza.status === 'conform' ? 'success' : analiza.status === 'neconform' ? 'danger' : 'info'}>
                    {ETICHETA_STARE_ANALIZA[analiza.status as keyof typeof ETICHETA_STARE_ANALIZA] ?? analiza.status}
                  </PastilaStare>
                }
              />
            )}
            randeazaFisa={(analiza) => (
              // Promptul 39, §1: fișa pe forma din prototip (grila, substanțele, etapele, tratamentele dinainte).
              <FisaAnalizaDesktop
                key={analiza.id}
                analiza={analiza}
                titlu={`${nume(analiza)} · ${dataScurtaAnaliza(analiza.data_prelevare, azi)}`}
                stare={
                  <PastilaStare tone={analiza.status === 'conform' ? 'success' : analiza.status === 'neconform' ? 'danger' : 'info'}>
                    {ETICHETA_STARE_ANALIZA[analiza.status as keyof typeof ETICHETA_STARE_ANALIZA] ?? analiza.status}
                  </PastilaStare>
                }
                actiuni={<ActiuniFisa {...actiuni(analiza)} etichetaMeniu="Mai multe acțiuni pentru analiză" />}
                azi={azi}
                numeParcele={numeParcele}
                aplicari={aplicari}
                activitati={activitati}
              />
            )}
          />
        )}
        {raportSheet}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {analizeQuery.isLoading ? (
        <div className="space-y-2" aria-busy="true" aria-label="Se încarcă analizele">
          <div className="h-[96px] animate-pulse rounded-box bg-surface-muted" />
          <div className="h-[76px] animate-pulse rounded-box bg-surface-muted" />
        </div>
      ) : analizeQuery.isError ? (
        <Notice tone="danger" title="Analizele nu s-au încărcat">
          Verifică internetul și deschide din nou pagina.
        </Notice>
      ) : (
        <>
          {ultima ? (
            <button
              type="button"
              onClick={() => {
                setFisaId(ultima.id)
                setFisaOpen(true)
              }}
              className={cn(
                'block w-full rounded-card p-4 text-left',
                ultima.status === 'conform' ? 'bg-success-bg text-success-text' : 'bg-danger-bg text-danger-text',
              )}
            >
              <span className={cn('block font-bold', kitText.secondary)}>Ultima analiză</span>
              <span className={cn('block font-extrabold', kitText.screen)}>{ultima.status === 'conform' ? 'Conform' : 'Neconform'}</span>
              <span className={cn('block', kitText.secondary)}>
                {[
                  nume(ultima),
                  ultima.buletin_data ? `buletin din ${dataScurtaAnaliza(ultima.buletin_data, azi)}` : null,
                  ultima.status === 'conform'
                    ? 'nicio limită depășită'
                    : ultima.substante.some(depasesteLimita)
                      ? `limită depășită: ${ultima.substante.filter(depasesteLimita).map((s) => s.substanta).join(', ')}`
                      : 'fără raport public',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </button>
          ) : null}

          {analize.length > 0 ? (
            <ul className="space-y-2">
              {analize.map((analiza) => (
                <li key={analiza.id}>
                  <ListRow
                    avatar={false}
                    leading={<Insigna status={analiza.status} />}
                    title={titluAnaliza(analiza, numeParcele, azi)}
                    detail={detaliuRand(analiza, azi)}
                    onClick={() => {
                      setFisaId(analiza.id)
                      setFisaOpen(true)
                    }}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<FlaskConical />}
              title="Nicio analiză încă"
              description="Treci fiecare analiză de la prelevare până la rezultat. Din rezultat faci raportul pentru clienți: link, PDF și afiș cu QR."
            />
          )}
        </>
      )}

      <BottomSheet
        open={fisaOpen}
        onOpenChange={setFisaOpen}
        title={fisa ? `${nume(fisa)} · ${dataScurtaAnaliza(fisa.data_prelevare, azi)}` : 'Analiza'}
        footer={
          fisa ? (
            <div className="flex flex-col gap-2.5">
              {fisa.status === 'conform' ? (
                <Button type="button" variant="primary" size="touch-lg" className="w-full" onClick={() => dinFisa(() => props.onRaportDeschisChange(fisa.id))}>
                  Vezi raportul
                </Button>
              ) : null}
              {poateScrie && fisa.status === 'la_laborator' ? (
                <Button type="button" variant="primary" size="touch-lg" className="w-full" onClick={() => dinFisa(() => props.onAdaugaRezultat(fisa))}>
                  Adaugă rezultatul
                </Button>
              ) : null}
              {poateScrie && fisa.status !== 'la_laborator' ? (
                <Button type="button" variant="neutral" size="touch" className="w-full" onClick={() => dinFisa(() => props.onAdaugaRezultat(fisa))}>
                  Editează rezultatul
                </Button>
              ) : null}
              {poateScrie ? (
                <Button type="button" variant="neutral" size="touch" className="w-full" onClick={() => dinFisa(() => props.onEditeazaPrelevarea(fisa))}>
                  Editează prelevarea
                </Button>
              ) : null}
            </div>
          ) : null
        }
      >
        {fisa ? <AnalizaFisaContinut fisa={fisa} azi={azi} aplicari={aplicari} activitati={activitati} activ={fisaOpen} /> : null}
      </BottomSheet>

      {raportSheet}
    </div>
  )
}
