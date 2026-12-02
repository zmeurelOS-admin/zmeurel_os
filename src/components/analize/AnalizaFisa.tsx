'use client'

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, CircleAlert } from 'lucide-react'

import { ListRow, Notice, kitTextAdaptiv as kitText } from '@/components/kit'
import { dataScurtaAnaliza, zileLaLaborator } from '@/lib/analize/lista'
import { ETICHETA_PRELEVAT, type AnalizaRow } from '@/lib/analize/model'
import { textPauzaInainte, tratamenteInaintePrelevare, type ActivitatePentruAnaliza, type AplicarePentruAnaliza } from '@/lib/analize/tratamente-inainte'
import { linkFisierAnaliza } from '@/lib/supabase/queries/analize'
import { cn } from '@/lib/utils'

export interface AnalizaFisaContinutProps {
  fisa: AnalizaRow
  azi: string
  aplicari: readonly AplicarePentruAnaliza[]
  activitati: readonly ActivitatePentruAnaliza[]
  /** Foaia e deschisă (pe desktop: mereu); abia atunci se cere linkul pozei PV. */
  activ: boolean
}

/**
 * Conținutul fișei unei analize (promptul 26; scos din foaia din `AnalizeTab` în promptul 36, §A2, fără schimbări):
 * etapele (prelevată, predată, rezultat) și tratamentele din cele 30 de zile dinainte. Îl folosesc foaia de pe telefon
 * și fișa din dreapta pe desktop.
 */
export function AnalizaFisaContinut({ fisa, azi, aplicari, activitati, activ }: AnalizaFisaContinutProps) {
  const pvQuery = useQuery({
    queryKey: ['analize', 'fisier', fisa.pv_poza_path ?? ''],
    queryFn: () => linkFisierAnaliza(fisa.pv_poza_path),
    enabled: activ && Boolean(fisa.pv_poza_path),
    staleTime: 30 * 60_000,
  })

  const tratamente = useMemo(
    () => tratamenteInaintePrelevare({ aplicari, activitati, parcelaIds: fisa.parcele, dataPrelevare: fisa.data_prelevare }),
    [activitati, aplicari, fisa],
  )

  return (
          <div className="space-y-3">
            {fisa.status === 'la_laborator' ? (
              <Notice tone="info" title={`La laborator de ${zileLaLaborator(fisa, azi) === 1 ? 'o zi' : `${zileLaLaborator(fisa, azi)} zile`}`}>
                Când vine buletinul, treci rezultatul.
              </Notice>
            ) : fisa.status === 'neconform' ? (
              <Notice tone="danger" title="Neconform">
                Fără raport public pentru această analiză. Verifică tratamentele de mai jos și vorbește cu laboratorul.
              </Notice>
            ) : null}

            <ol className="overflow-hidden rounded-box border border-border">
              {[
                {
                  gata: true,
                  titlu: `Prelevată · ${dataScurtaAnaliza(fisa.data_prelevare, azi)}`,
                  detaliu: (
                    <>
                      {[fisa.pv_numar ? `PV nr. ${fisa.pv_numar}` : null, fisa.prelevat_de ? `de ${ETICHETA_PRELEVAT[fisa.prelevat_de] === 'Eu' ? 'tine' : ETICHETA_PRELEVAT[fisa.prelevat_de]}` : null]
                        .filter(Boolean)
                        .join(' · ') || 'fără PV notat'}
                      {fisa.pv_poza_path && pvQuery.data ? (
                        <>
                          {' · '}
                          <a href={pvQuery.data} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline underline-offset-2">
                            poza PV
                          </a>
                        </>
                      ) : null}
                    </>
                  ),
                },
                {
                  gata: Boolean(fisa.data_predare || fisa.laborator),
                  titlu: `Predată${fisa.data_predare ? ` · ${dataScurtaAnaliza(fisa.data_predare, azi)}` : ''}`,
                  detaliu: fisa.laborator ?? 'laboratorul nenotat',
                },
                {
                  gata: fisa.status !== 'la_laborator',
                  titlu: fisa.status === 'la_laborator' ? 'Rezultat' : `Rezultat: ${fisa.status === 'conform' ? 'conform' : 'neconform'}`,
                  detaliu:
                    fisa.status === 'la_laborator'
                      ? 'în așteptare'
                      : [fisa.buletin_numar ? `buletin nr. ${fisa.buletin_numar}` : 'buletin', fisa.buletin_data ? `din ${dataScurtaAnaliza(fisa.buletin_data, azi)}` : null].filter(Boolean).join(' '),
                },
              ].map((etapa, index) => (
                <li key={index} className="flex items-start gap-3 border-b border-border px-3.5 py-3 last:border-b-0">
                  <span
                    aria-hidden
                    className={cn(
                      'flex size-7 shrink-0 items-center justify-center rounded-full font-extrabold',
                      kitText.helper,
                      etapa.gata ? 'bg-primary-soft text-primary' : 'bg-surface-muted text-fg-muted',
                    )}
                  >
                    {etapa.gata ? <Check className="size-4" strokeWidth={3} /> : index + 1}
                  </span>
                  <span className="min-w-0">
                    <span className={cn('block font-bold text-fg', kitText.base)}>{etapa.titlu}</span>
                    <span className={cn('block text-fg-muted', kitText.secondary)}>{etapa.detaliu}</span>
                  </span>
                </li>
              ))}
            </ol>

            {fisa.status !== 'la_laborator' && fisa.ce_s_a_analizat ? (
              <p className={cn('text-fg-muted', kitText.secondary)}>Analiza: {fisa.ce_s_a_analizat}</p>
            ) : null}

            <h3 className={cn('px-1 pt-1 font-bold uppercase tracking-wide text-fg-subtle', kitText.helper)}>Tratamente în cele 30 de zile dinainte</h3>
            {tratamente.length > 0 ? (
              <ul className="space-y-2">
                {tratamente.map((t) => (
                  <li key={t.key}>
                    <ListRow
                      avatar={false}
                      leading={
                        <span
                          aria-hidden
                          className={cn(
                            'flex size-10 shrink-0 items-center justify-center rounded-control [&_svg]:size-5',
                            t.respectata ? 'bg-success-bg text-success-text' : 'bg-warning-bg text-warning-text',
                          )}
                        >
                          {t.respectata ? <Check strokeWidth={2.6} /> : <CircleAlert />}
                        </span>
                      }
                      title={t.nume}
                      detail={`${dataScurtaAnaliza(t.zi, azi)} · ${textPauzaInainte(t)}`}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className={cn('px-1 text-fg-muted', kitText.secondary)}>Niciun tratament notat pe aceste parcele în cele 30 de zile dinainte de prelevare.</p>
            )}
            <p className={cn('px-1 text-fg-muted', kitText.helper)}>Tratamentele vin singure din registru, ca să vezi dacă a fost ceva aproape de prelevare.</p>
          </div>
  )
}
