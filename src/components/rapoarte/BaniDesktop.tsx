'use client'

import { useMemo } from 'react'
import Link from '@/components/app/LinkLaCerere'
import { BookOpen, Download } from 'lucide-react'

import { Button, CasetaFisa, CorpDesktop, GraficBare, GrilaDetalii, PlacaCifra, TabelMic, dText, todayIso } from '@/components/kit'
import { cateOperatiuni } from '@/components/registru/afisare'
import { useRegistru } from '@/components/registru/useRegistru'
import { useFarmSettings } from '@/lib/farm-settings'
import { sumarSezonButasi } from '@/lib/vanzari-butasi/sezon'
import { formatKg, formatLei, formatNumber } from '@/lib/format-ro'
import { textProgres, type TotalEstimari } from '@/lib/parcele/estimare'
import type { MiscareStoc } from '@/lib/magazie/stoc'
import { ETICHETA_COMUNE, profitPeParcele, REGULA_PROFIT_PARCELA, TITLU_PROFIT_PARCELA, type IesireMagazieParcela } from '@/lib/rapoarte/profit-parcela'
import { luniRaport, peClienti, peCulegatori, perioadaRaport, sumarRaport, type DateRaport, type TipPerioada } from '@/lib/rapoarte/raport'
import { lunaDinRegistru, numeLuna, registru } from '@/lib/rapoarte/registru'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { cn } from '@/lib/utils'

const lei = (valoare: number) => (valoare < 0 ? `− ${formatLei(Math.abs(valoare))}` : formatLei(valoare))

export interface BaniDesktopProps {
  azi: string
  tip: TipPerioada
  date: DateRaport
  magazieMiscari: readonly MiscareStoc[]
  iesiriParcele: readonly IesireMagazieParcela[]
  cheltuieliMagazie?: readonly string[]
  /** Estimarea fiecărei parcele și cât s-a cules din ea (promptul 44). */
  progres?: ReadonlyMap<string, TotalEstimari>
  /** Deschide exporturile existente (raportul perioadei, registrul de tratamente). */
  onExporturi: () => void
  /** Perioada fără nimic notat (promptul 55): mesajul ține locul cifrelor; registrul, butașii și exporturile rămân. */
  perioadaGoala?: React.ReactNode
}

/**
 * Bani și rapoarte pe desktop (promptul 35, §8, varianta B; compact din 37, §3), doar proprietarul: plăcile joase ale
 * perioadei, venitul și cheltuielile pe luni, profitul ESTIMAT pe parcelă (cu regula scrisă și rândul „Comune,
 * neîmpărțite pe parcele”), totalurile registrului de încasări și plăți (ecranul lui e `/rapoarte/registru`), sezonul de butași, pe culegători / clienți și
 * „Registre și exporturi”. Un tablou: corpul derulează ca un singur panou (`CorpDesktop derulare`).
 */
export function BaniDesktop({ azi, tip, date, magazieMiscari, iesiriParcele, cheltuieliMagazie, progres, onExporturi, perioadaGoala }: BaniDesktopProps) {
  const esteDesktop = useEsteDesktop()
  const perioada = useMemo(() => perioadaRaport(tip, azi, date.recoltari), [azi, date.recoltari, tip])
  const sumar = useMemo(() => sumarRaport(date, perioada), [date, perioada])
  // Graficul pe luni arată tot anul până azi, oricare ar fi perioada aleasă (pe o lună n-ar avea ce compara).
  const luni = useMemo(() => luniRaport(date, { start: tip === 'luna' ? `${azi.slice(0, 4)}-01-01` : perioada.start, end: perioada.end }), [azi, date, perioada, tip])
  const profit = useMemo(
    () =>
      profitPeParcele({
        recoltari: date.recoltari,
        parcele: date.parcele,
        vanzari: date.vanzari,
        cheltuieli: date.cheltuieli,
        miscariMagazie: magazieMiscari,
        iesiri: iesiriParcele,
        investitii: date.investitii,
        cheltuieliMagazie,
        start: perioada.start,
        end: perioada.end,
      }),
    [cheltuieliMagazie, date, iesiriParcele, magazieMiscari, perioada],
  )
  const culegatori = useMemo(() => peCulegatori(date, perioada).slice(0, 8), [date, perioada])
  const clienti = useMemo(() => peClienti(date, perioada).slice(0, 8), [date, perioada])

  // Registrul (promptul 43): aceleași reguli ca ecranul și PDF-ul lui, pe luna de azi.
  const lunaAzi = azi.slice(0, 7)
  const registruQuery = useRegistru(esteDesktop)
  const lunaRegistru = useMemo(
    () => (registruQuery.data ? lunaDinRegistru(registru(registruQuery.data.date, Number(azi.slice(0, 4)), azi), lunaAzi) : null),
    [azi, lunaAzi, registruQuery.data],
  )
  const { settings } = useFarmSettings()
  // Caseta sezonului de butași (promptul 37, §4): comenzile neanulate, cu `avans_suma` (citite de pagina Rapoarte).
  const sezonButasi = useMemo(
    () =>
      sumarSezonButasi(
        date.butasi.map((comanda, index) => ({
          id: comanda.id ?? `b${index}`,
          status: comanda.status ?? '',
          total_lei: comanda.total_lei,
          avans_suma: comanda.avans_suma ?? 0,
          data_comanda: comanda.data_comanda,
          created_at: comanda.created_at ?? null,
        })),
        todayIso(),
        settings.extrasezonInceputLa,
      ),
    [date.butasi, settings.extrasezonInceputLa],
  )
  if (!esteDesktop) return null

  const gol = (text: string) => <p className={cn('text-fg-muted', dText.secundar)}>{text}</p>

  return (
    <CorpDesktop derulare>
      <div className="space-y-3.5 px-5 py-4">
        {perioadaGoala ?? (
        <>
        <section aria-label={`Cifrele ${perioada.eticheta}`} className="grid grid-cols-5 gap-3">
          <PlacaCifra ton="principal" valoare={formatLei(sumar.incasat)} eticheta={`Venit ${perioada.eticheta}`} />
          <PlacaCifra valoare={formatLei(sumar.cheltuieli)} eticheta="Cheltuieli" />
          <PlacaCifra ton={sumar.profit < 0 ? 'avertizare' : undefined} valoare={lei(sumar.profit)} eticheta="Profit · încasat − cheltuieli" />
          <PlacaCifra valoare={formatLei(sumar.investitii.totalLei)} eticheta="Investiții · nu scad din profit" />
          <PlacaCifra valoare={formatNumber(sumar.recoltatKg)} unitate="kg" eticheta="Recoltat" />
        </section>

        {/* Tabelul pe parcele are mai multe coloane decât graficul are nevoie de lățime (promptul 44). */}
        <div className="grid gap-3.5 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <CasetaFisa titlu="Venit și cheltuieli pe luni">
            {luni.every((item) => item.incasat === 0 && item.cheltuieli === 0) ? (
              gol('Nimic încasat sau cheltuit în perioada aleasă.')
            ) : (
              <GraficBare
                eticheta="Venitul și cheltuielile pe luni, în lei"
                bare={luni.map((item) => ({ cheie: item.luna, eticheta: item.eticheta, valoare: item.incasat, comparatie: item.cheltuieli }))}
                formatare={(valoare) => formatLei(valoare)}
                legenda={['Venit', 'Cheltuieli']}
                comparatieTon="alerta"
                inaltime={170}
              />
            )}
          </CasetaFisa>

          <CasetaFisa
            titlu={TITLU_PROFIT_PARCELA}
            padding={false}
            dreapta={
              <Button asChild variant="neutral" size="d">
                <Link href="/rapoarte/parcele">Pe ani</Link>
              </Button>
            }
          >
            {profit.parcele.length === 0 ? (
              <div className="p-3">{gol(`Nicio recoltare și nicio cheltuială directă pe parcele ${perioada.eticheta}.`)}</div>
            ) : (
              <TabelMic
                eticheta={TITLU_PROFIT_PARCELA}
                randuri={[
                  ...profit.parcele.map((rand) => ({ ...rand, comune: false })),
                  { id: '__comune', nume: ETICHETA_COMUNE, kg: null, venit: null, directe: profit.comune, alte: 0, rezultat: -profit.comune, comune: true },
                ]}
                cheie={(rand) => rand.id}
                coloane={[
                  {
                    id: 'parcela',
                    titlu: 'Parcelă',
                    // Progresul din estimare stă sub nume, ca sumele să rămână pe un rând.
                    afisare: (rand) => {
                      const total = rand.comune ? undefined : progres?.get(rand.id)
                      return (
                        <>
                          <span className={rand.comune ? 'text-fg-muted' : 'font-medium'}>{rand.nume}</span>
                          {total ? (
                            <span title={textProgres(total)} className={cn('block text-fg-muted', dText.eticheta)}>{`${total.procent} % din ~${formatNumber(total.estimat, 0)} kg`}</span>
                          ) : null}
                        </>
                      )
                    },
                  },
                  { id: 'kg', titlu: 'kg', dreapta: true, afisare: (rand) => (rand.kg === null ? '' : formatNumber(rand.kg)) },
                  { id: 'venit', titlu: 'Venit estimat', dreapta: true, className: 'whitespace-nowrap', afisare: (rand) => (rand.comune ? '' : rand.venit === null ? '—' : formatLei(rand.venit)) },
                  { id: 'directe', titlu: 'Directe', dreapta: true, className: 'whitespace-nowrap', afisare: (rand) => formatLei(rand.directe) },
                  { id: 'alte', titlu: 'din care alte', dreapta: true, className: 'whitespace-nowrap', afisare: (rand) => (rand.comune ? '' : formatLei(rand.alte)) },
                  {
                    id: 'rezultat',
                    titlu: 'Rezultat',
                    dreapta: true,
                    className: 'whitespace-nowrap',
                    afisare: (rand) => <span className={rand.comune ? 'text-fg-muted' : 'font-semibold'}>{rand.rezultat === null ? '—' : lei(rand.rezultat)}</span>,
                    total: profit.total === null ? '—' : lei(profit.total),
                  },
                ]}
              />
            )}
            <p className={cn('border-t border-border px-3 py-2 text-fg-subtle', dText.secundar)}>
              {profit.pretMediuKg === null ? 'Nicio vânzare încasată în perioadă: venitul pe parcelă nu se poate estima. ' : `Preț mediu încasat: ${formatLei(profit.pretMediuKg)}/kg. `}
              {REGULA_PROFIT_PARCELA}
            </p>
          </CasetaFisa>
        </div>
        </>
        )}

        <div className="grid gap-3.5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <CasetaFisa
            titlu={`Registrul de încasări și plăți · ${numeLuna(lunaAzi).toLocaleLowerCase('ro-RO')}`}
            padding={false}
            dreapta={
              <Button asChild variant="neutral" size="d">
                <Link href="/rapoarte/registru">
                  <BookOpen aria-hidden />
                  Deschide registrul
                </Link>
              </Button>
            }
          >
            {lunaRegistru ? (
              <TabelMic
                eticheta="Totalurile registrului"
                randuri={[
                  { cheie: 'luna', text: `${cateOperatiuni(lunaRegistru.randuri.length)} luna asta`, sume: lunaRegistru.total },
                  { cheie: 'an', text: 'Cumulat de la 1 ianuarie', sume: lunaRegistru.cumulat },
                ]}
                cheie={(rand) => rand.cheie}
                coloane={[
                  { id: 'ce', titlu: '', afisare: (rand) => rand.text },
                  { id: 'in', titlu: 'Încasări numerar', dreapta: true, afisare: (rand) => formatLei(rand.sume.incasariNumerar) },
                  { id: 'ib', titlu: 'Încasări bancă', dreapta: true, afisare: (rand) => formatLei(rand.sume.incasariBanca) },
                  { id: 'pn', titlu: 'Plăți numerar', dreapta: true, afisare: (rand) => formatLei(rand.sume.platiNumerar) },
                  { id: 'pb', titlu: 'Plăți bancă', dreapta: true, afisare: (rand) => formatLei(rand.sume.platiBanca) },
                ]}
              />
            ) : (
              <div className="p-3">{gol(registruQuery.isError ? 'Registrul nu s-a putut încărca.' : 'Se face registrul…')}</div>
            )}
            <p className={cn('border-t border-border px-3 py-2 text-fg-subtle', dText.secundar)}>
              Pe modelul oficial (cod 14-1-1/b), cu PDF și Excel. Banii intră la ziua în care au venit, deci cifrele pot diferi de venitul de sus.
            </p>
          </CasetaFisa>

          <CasetaFisa titlu={`Material săditor · sezonul ${sezonButasi.sezon.eticheta}`} padding={false}>
            <GrilaDetalii
              coloane={2}
              className="rounded-none border-0"
              elemente={[
                { cheie: 'comenzi', eticheta: 'Comenzi', valoare: `${sezonButasi.comenzi} · ${sezonButasi.livrate} livrate` },
                { cheie: 'valoare', eticheta: 'Valoare', valoare: formatLei(sezonButasi.valoareLei) },
                { cheie: 'incasat', eticheta: 'Încasat', valoare: formatLei(sezonButasi.incasatLei) },
                { cheie: 'rest', eticheta: 'De încasat', valoare: formatLei(sezonButasi.deIncasatLei), ton: sezonButasi.deIncasatLei > 0 ? 'avertizare' : undefined },
                {
                  cheie: 'trecut',
                  eticheta: 'Din sezoanele trecute',
                  valoare: sezonButasi.ramasTrecutLei > 0 ? `${formatLei(sezonButasi.ramasTrecutLei)} de încasat` : 'Nimic de încasat',
                  ton: sezonButasi.ramasTrecutLei > 0 ? 'avertizare' : undefined,
                  lat: 2,
                },
              ]}
            />
            <p className={cn('border-t border-border px-3 py-2 text-fg-subtle', dText.secundar)}>
              Sezonul de butași începe pe 1 octombrie (sau mai devreme, la „Da, începem” din Acasă). Venitul intră la livrare, cu totalul comenzii.
            </p>
          </CasetaFisa>
        </div>

        <div className={cn('grid gap-3.5', perioadaGoala ? null : 'xl:grid-cols-3')}>
          {perioadaGoala ? null : (
          <>
          <CasetaFisa titlu="Pe culegători" padding={false}>
            <TabelMic
              eticheta="Pe culegători"
              faraCap
              randuri={culegatori}
              cheie={(rand) => rand.id}
              gol="Nicio recoltare în perioadă."
              coloane={[
                { id: 'nume', titlu: 'Culegător', afisare: (rand) => <span className="font-medium">{rand.nume}</span> },
                { id: 'kg', titlu: 'kg', dreapta: true, afisare: (rand) => formatKg(rand.kg) },
                { id: 'plata', titlu: 'Plata', dreapta: true, afisare: (rand) => formatLei(rand.plata) },
              ]}
            />
          </CasetaFisa>
          <CasetaFisa titlu="Pe clienți (încasat)" padding={false}>
            <TabelMic
              eticheta="Pe clienți"
              faraCap
              randuri={clienti}
              cheie={(rand) => rand.id}
              gol="Nicio vânzare încasată în perioadă."
              coloane={[
                { id: 'nume', titlu: 'Client', afisare: (rand) => <span className="font-medium">{rand.nume}</span> },
                { id: 'incasat', titlu: 'Încasat', dreapta: true, afisare: (rand) => formatLei(rand.incasat) },
              ]}
            />
          </CasetaFisa>
          </>
          )}
          <CasetaFisa titlu="Registre și exporturi" className="scroll-mt-4">
            <div id="registre" className="grid gap-2">
              <p className={cn('text-fg-muted', dText.secundar)}>Raportul perioadei și registrul de tratamente (ANSVSA), în Excel sau PDF.</p>
              <Button type="button" variant="primary" size="d" onClick={onExporturi}>
                <Download aria-hidden />
                Exportă raportul sau registrul de tratamente
              </Button>
              <Button asChild variant="neutral" size="d">
                <Link href="/rapoarte/registru">
                  <BookOpen aria-hidden />
                  Registrul de încasări și plăți
                </Link>
              </Button>
            </div>
          </CasetaFisa>
        </div>
      </div>
    </CorpDesktop>
  )
}
