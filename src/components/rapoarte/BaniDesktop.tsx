'use client'

import { useMemo, useState } from 'react'
import { Download, FileSpreadsheet, Printer } from 'lucide-react'

import { Button, CasetaFisa, CorpDesktop, GraficBare, GrilaDetalii, PlacaCifra, SelectDesktop, TabelMic, dText, todayIso } from '@/components/kit'
import { useFarmSettings } from '@/lib/farm-settings'
import { sumarSezonButasi } from '@/lib/vanzari-butasi/sezon'
import { formatKg, formatLei, formatNumber, shortDateRo } from '@/lib/format-ro'
import type { MiscareStoc } from '@/lib/magazie/stoc'
import { documentHtml, documentRegistruCasa, numeFisier } from '@/lib/rapoarte/export'
import { ETICHETA_COMUNE, profitPeParcele, REGULA_PROFIT_PARCELA, TITLU_PROFIT_PARCELA, type IesireMagazieParcela } from '@/lib/rapoarte/profit-parcela'
import { luniRaport, peClienti, peCulegatori, perioadaRaport, sumarRaport, type DateRaport, type TipPerioada } from '@/lib/rapoarte/raport'
import { luniCuMiscari, registruCasa } from '@/lib/rapoarte/registru-casa'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { cn } from '@/lib/utils'

const LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie']
const numeLuna = (luna: string) => `${LUNI[Number(luna.slice(5, 7)) - 1]} ${luna.slice(0, 4)}`
const lei = (valoare: number) => (valoare < 0 ? `− ${formatLei(Math.abs(valoare))}` : formatLei(valoare))

function descarcaXls(nume: string, html: string) {
  const blob = new Blob([html], { type: 'application/vnd.ms-excel' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = nume
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function tipareste(html: string) {
  const fereastra = window.open('', '_blank')
  if (!fereastra) return
  fereastra.document.write(html)
  fereastra.document.close()
  fereastra.focus()
  fereastra.print()
}

export interface BaniDesktopProps {
  azi: string
  tip: TipPerioada
  date: DateRaport
  magazieMiscari: readonly MiscareStoc[]
  iesiriParcele: readonly IesireMagazieParcela[]
  /** Deschide exporturile existente (raportul perioadei, registrul de tratamente). */
  onExporturi: () => void
}

/**
 * Bani și rapoarte pe desktop (promptul 35, §8, varianta B; compact din 37, §3), doar proprietarul: plăcile joase ale
 * perioadei, venitul și cheltuielile pe luni, profitul ESTIMAT pe parcelă (cu regula scrisă și rândul „Comune,
 * neîmpărțite pe parcele”), registrul de încasări și plăți pe lună, sezonul de butași, pe culegători / clienți și
 * „Registre și exporturi”. Un tablou: corpul derulează ca un singur panou (`CorpDesktop derulare`).
 */
export function BaniDesktop({ azi, tip, date, magazieMiscari, iesiriParcele, onExporturi }: BaniDesktopProps) {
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
        start: perioada.start,
        end: perioada.end,
      }),
    [date, iesiriParcele, magazieMiscari, perioada],
  )
  const culegatori = useMemo(() => peCulegatori(date, perioada).slice(0, 8), [date, perioada])
  const clienti = useMemo(() => peClienti(date, perioada).slice(0, 8), [date, perioada])

  const luniRegistru = useMemo(
    () => luniCuMiscari(azi, [...date.vanzari.map((vanzare) => vanzare.data_incasare ?? vanzare.data), ...date.cheltuieli.map((cheltuiala) => cheltuiala.data), ...date.investitii.map((investitie) => investitie.data)]),
    [azi, date.cheltuieli, date.investitii, date.vanzari],
  )
  const [luna, setLuna] = useState(azi.slice(0, 7))
  const numeClienti = useMemo(() => new Map(date.clienti.map((client) => [client.id, client.nume_client?.trim() || 'Client'])), [date.clienti])
  const registru = useMemo(
    () => registruCasa({ luna, vanzari: date.vanzari, butasi: date.butasi, cheltuieli: date.cheltuieli, investitii: date.investitii, numeClient: (id) => (id ? (numeClienti.get(id) ?? 'Client') : 'Client fără nume') }),
    [date.butasi, date.cheltuieli, date.investitii, date.vanzari, luna, numeClienti],
  )
  const docRegistru = () => documentRegistruCasa(registru)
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
  const esteDesktop = useEsteDesktop()
  if (!esteDesktop) return null

  const gol = (text: string) => <p className={cn('text-fg-muted', dText.secundar)}>{text}</p>

  return (
    <CorpDesktop derulare>
      <div className="space-y-3.5 px-5 py-4">
        <section aria-label={`Cifrele ${perioada.eticheta}`} className="grid grid-cols-5 gap-3">
          <PlacaCifra ton="principal" valoare={formatLei(sumar.incasat)} eticheta={`Venit ${perioada.eticheta}`} />
          <PlacaCifra valoare={formatLei(sumar.cheltuieli)} eticheta="Cheltuieli" />
          <PlacaCifra ton={sumar.profit < 0 ? 'avertizare' : undefined} valoare={lei(sumar.profit)} eticheta="Profit · încasat − cheltuieli" />
          <PlacaCifra valoare={formatLei(sumar.investitii.totalLei)} eticheta="Investiții · nu scad din profit" />
          <PlacaCifra valoare={formatNumber(sumar.recoltatKg)} unitate="kg" eticheta="Recoltat" />
        </section>

        <div className="grid gap-3.5 xl:grid-cols-2">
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

          <CasetaFisa titlu={TITLU_PROFIT_PARCELA} padding={false}>
            {profit.parcele.length === 0 ? (
              <div className="p-3">{gol(`Nicio recoltare și nicio cheltuială directă pe parcele ${perioada.eticheta}.`)}</div>
            ) : (
              <TabelMic
                eticheta={TITLU_PROFIT_PARCELA}
                randuri={[...profit.parcele.map((rand) => ({ ...rand, comune: false })), { id: '__comune', nume: ETICHETA_COMUNE, kg: null, venit: null, directe: profit.comune, rezultat: -profit.comune, cules: 0, tratamente: 0, comune: true }]}
                cheie={(rand) => rand.id}
                coloane={[
                  { id: 'parcela', titlu: 'Parcelă', afisare: (rand) => <span className={rand.comune ? 'text-fg-muted' : 'font-medium'}>{rand.nume}</span> },
                  { id: 'kg', titlu: 'kg', dreapta: true, afisare: (rand) => (rand.kg === null ? '' : formatNumber(rand.kg)) },
                  { id: 'venit', titlu: 'Venit estimat', dreapta: true, afisare: (rand) => (rand.comune ? '' : rand.venit === null ? '—' : formatLei(rand.venit)) },
                  { id: 'directe', titlu: 'Directe', dreapta: true, afisare: (rand) => formatLei(rand.directe) },
                  {
                    id: 'rezultat',
                    titlu: 'Rezultat',
                    dreapta: true,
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

        <div className="grid gap-3.5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <CasetaFisa
            titlu={`Registrul de încasări și plăți · ${numeLuna(luna)}`}
            padding={false}
            dreapta={
              <>
                <label className={cn('flex items-center gap-2 text-fg-muted', dText.secundar)}>
                  Luna
                  <SelectDesktop value={luna} onChange={(event) => setLuna(event.target.value)} className="w-auto">
                    {luniRegistru.map((item) => (
                      <option key={item} value={item}>
                        {numeLuna(item)}
                      </option>
                    ))}
                  </SelectDesktop>
                </label>
                <Button type="button" variant="neutral" size="d" onClick={() => descarcaXls(numeFisier(`registru-incasari-plati-${luna}`, azi, 'xls'), documentHtml(docRegistru()))}>
                  <FileSpreadsheet aria-hidden />
                  Excel
                </Button>
                <Button type="button" variant="neutral" size="d" onClick={() => tipareste(documentHtml(docRegistru(), true))}>
                  <Printer aria-hidden />
                  PDF
                </Button>
              </>
            }
          >
            <TabelMic
              eticheta={`Registrul de încasări și plăți, ${numeLuna(luna)}`}
              randuri={registru.randuri}
              cheie={(rand) => rand.id}
              gol={`Nicio încasare și nicio plată în ${numeLuna(luna)}.`}
              coloane={[
                { id: 'data', titlu: 'Data', afisare: (rand) => <span className="whitespace-nowrap">{shortDateRo(rand.data)}</span> },
                { id: 'explicatie', titlu: 'Explicație', afisare: (rand) => rand.explicatie, total: `Total · diferența ${lei(registru.diferenta)}` },
                { id: 'bon', titlu: 'Bon', afisare: (rand) => <span className="text-fg-muted">{rand.document ? 'Da' : '—'}</span>, total: '' },
                { id: 'incasari', titlu: 'Încasări', dreapta: true, afisare: (rand) => <span className="text-success-text">{rand.incasare > 0 ? formatLei(rand.incasare) : ''}</span>, total: formatLei(registru.totalIncasari) },
                { id: 'plati', titlu: 'Plăți', dreapta: true, afisare: (rand) => (rand.plata > 0 ? formatLei(rand.plata) : ''), total: formatLei(registru.totalPlati) },
              ]}
            />
            <p className={cn('border-t border-border px-3 py-2 text-fg-subtle', dText.secundar)}>
              Încasările intră la ziua încasării (ca în Rapoarte), plățile sunt cheltuielile și investițiile. Fără sold: caietul nu știe cât era în casă la început.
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

        <div className="grid gap-3.5 xl:grid-cols-3">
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
          <CasetaFisa titlu="Registre și exporturi" className="scroll-mt-4">
            <div id="registre" className="grid gap-2">
              <p className={cn('text-fg-muted', dText.secundar)}>Raportul perioadei și registrul de tratamente (ANSVSA), în Excel sau PDF.</p>
              <Button type="button" variant="primary" size="d" onClick={onExporturi}>
                <Download aria-hidden />
                Exportă raportul sau registrul de tratamente
              </Button>
              <Button type="button" variant="neutral" size="d" onClick={() => descarcaXls(numeFisier(`registru-incasari-plati-${luna}`, azi, 'xls'), documentHtml(docRegistru()))}>
                <FileSpreadsheet aria-hidden />
                Registrul de încasări și plăți · {numeLuna(luna)}
              </Button>
            </div>
          </CasetaFisa>
        </div>
      </div>
    </CorpDesktop>
  )
}
