'use client'

import { useMemo } from 'react'
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText } from 'lucide-react'

import { Button, EmptyState, ListRow, Segments, StatTile, kitTextAdaptiv as kitText } from '@/components/kit'
import { capitalizeRo, formatLei, formatNumber, weekdayDateRo } from '@/lib/format-ro'
import { NOTA_NEINCLUSE, NOTA_REGISTRU, numeLuna, type RandJurnal } from '@/lib/rapoarte/registru'
import { cn } from '@/lib/utils'

import { MarcajLipsa } from './MarcajLipsa'
import { cateOperatiuni, etichetaMetoda, observatii, sumaRand, totalIncasari, totalPlati } from './afisare'
import type { VedereRegistruProps } from './tipuri'

function pePeZile(randuri: readonly RandJurnal[]): { zi: string; randuri: RandJurnal[] }[] {
  const zile: { zi: string; randuri: RandJurnal[] }[] = []
  for (const rand of randuri) {
    const ultima = zile.at(-1)
    if (ultima?.zi === rand.data) ultima.randuri.push(rand)
    else zile.push({ zi: rand.data, randuri: [rand] })
  }
  return zile
}

/** Registrul pe telefon: totalurile, apoi operațiunile pe zile. Tabelul complet e doar în PDF și Excel. */
export function RegistruTelefon({ registru, luna, antet, eticheta, cumulat, sePoateNota, navigare, onTip, onLuna, onRand, onAntet, onPdf, onExcel }: VedereRegistruProps) {
  const zile = useMemo(() => pePeZile(registru.randuri), [registru.randuri])
  const total = registru.total
  return (
    <>
      <Segments
        aria-label="Perioada"
        options={[
          { value: 'luna', label: 'Luna' },
          { value: 'an', label: 'Anul' },
        ]}
        value={luna ? 'luna' : 'an'}
        onValueChange={onTip}
      />
      <div className="flex items-center gap-2">
        <Button type="button" variant="neutral" size="icon-touch" aria-label={navigare.etichetaInapoi} onClick={navigare.onInapoi}>
          <ChevronLeft aria-hidden />
        </Button>
        <p className={cn('min-w-0 flex-1 text-center font-extrabold text-fg', kitText.card)} aria-live="polite">
          {eticheta}
        </p>
        <Button type="button" variant="neutral" size="icon-touch" aria-label={navigare.etichetaInainte} disabled={navigare.inainteDezactivat} onClick={navigare.onInainte}>
          <ChevronRight aria-hidden />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <StatTile label="Încasări · numerar" value={formatNumber(total.incasariNumerar)} unit="lei" />
        <StatTile label="Încasări · bancă" value={formatNumber(total.incasariBanca)} unit="lei" />
        <StatTile label="Plăți · numerar" value={formatNumber(total.platiNumerar)} unit="lei" />
        <StatTile label="Plăți · bancă" value={formatNumber(total.platiBanca)} unit="lei" />
      </div>
      {luna ? (
        <p className={cn('px-1 text-fg-muted', kitText.secondary)}>
          De la 1 ianuarie: încasări <b className="text-fg">{formatLei(totalIncasari(cumulat))}</b>, plăți <b className="text-fg">{formatLei(totalPlati(cumulat))}</b>.
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5">
        <Button type="button" variant="primary" size="touch" onClick={onPdf}>
          <FileText aria-hidden />
          PDF
        </Button>
        <Button type="button" variant="neutral" size="touch" onClick={onExcel}>
          <FileSpreadsheet aria-hidden />
          Excel
        </Button>
      </div>
      <ListRow
        avatar={false}
        title="Antetul registrului"
        detail={[antet.denumire || 'Denumirea lipsește', antet.cui ? `CUI ${antet.cui}` : 'fără CUI', antet.adresa].filter(Boolean).join(' · ')}
        onClick={sePoateNota ? onAntet : undefined}
      />

      {registru.randuri.length === 0 ? (
        <EmptyState title="Nicio operațiune" description={`Nicio încasare și nicio plată: ${eticheta}.`} />
      ) : luna ? (
        zile.map(({ zi, randuri }) => (
          <section key={zi} className="space-y-2" aria-label={weekdayDateRo(zi)}>
            <h2 className={cn('px-1 font-bold text-fg-muted', kitText.secondary)}>{capitalizeRo(weekdayDateRo(zi))}</h2>
            {randuri.map((rand) => {
              const suma = sumaRand(rand)
              return (
                <ListRow
                  key={rand.cheie}
                  avatar={false}
                  chevron={false}
                  title={rand.explicatie}
                  detail={`${rand.document || 'fără document'} · ${etichetaMetoda(rand)}`}
                  trailing={
                    <span className={cn('flex items-center gap-1.5 whitespace-nowrap font-extrabold tabular-nums', kitText.base, suma.incasare ? 'text-success-text' : 'text-fg')}>
                      {rand.faraMetoda ? <MarcajLipsa /> : null}
                      {suma.incasare ? '+' : '−'} {formatLei(suma.lei)}
                    </span>
                  }
                  onClick={() => onRand(rand)}
                />
              )
            })}
          </section>
        ))
      ) : (
        <ul className="space-y-2">
          {registru.luni.map((item) => (
            <li key={item.luna}>
              <ListRow
                avatar={false}
                title={numeLuna(item.luna)}
                detail={`${cateOperatiuni(item.randuri.length)} · încasări ${formatLei(totalIncasari(item.total))} · plăți ${formatLei(totalPlati(item.total))}`}
                onClick={() => onLuna(item.luna)}
              />
            </li>
          ))}
        </ul>
      )}

      <div className={cn('space-y-1.5 px-1 text-fg-muted', kitText.helper)}>
        <p className="font-semibold text-fg">{NOTA_REGISTRU}</p>
        {observatii(registru).map((text) => (
          <p key={text}>{text}</p>
        ))}
        <p>{NOTA_NEINCLUSE}</p>
      </div>
    </>
  )
}
