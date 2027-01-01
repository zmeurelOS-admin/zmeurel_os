'use client'

import Link from '@/components/app/LinkLaCerere'

import { CampDesktop, CasetaFisa, CorpDesktop, GraficBare, GrilaDetalii, PlacaCifra, PastilaStare, TabelMic, dText } from '@/components/kit'
import { formatKg, formatLei, formatLeiKg, formatNumber } from '@/lib/format-ro'
import { perioadaSezon, type CalitateDate, type PerioadaAnual, type RaportAnual, type Recomandare } from '@/lib/rapoarte/anual'
import { cn } from '@/lib/utils'

import { leiKgRo, leiSemn, procentRo, textMaterialSaditor } from './RaportAnual'

export interface RaportAnualDesktopProps {
  raport: RaportAnual
  calitate: CalitateDate
  recomandari: Recomandare[]
  perioada: PerioadaAnual
  /** Caseta „Pe parcele” (promptul 44), construită de pagină. */
  peParcele?: React.ReactNode
}

/** Steluța de lângă eticheta cifrei; explicația („* Date incomplete …”) e sub tabelul calității datelor. */
const marcaj = (calitate: CalitateDate, cheie: 'venituri' | 'cheltuieli' | 'profit' | 'kg') => (calitate.afectati.has(cheie) ? ' *' : '')

/** Sezonul pe desktop: două câmpuri de dată, în selectorul din antet. */
export function SezonDesktop({ perioada, onPerioada }: { perioada: PerioadaAnual; onPerioada: (perioada: PerioadaAnual) => void }) {
  return (
    <div className={cn('flex items-center gap-2 text-fg-muted', dText.secundar)}>
      <label className="flex items-center gap-1.5">
        De la
        <CampDesktop type="date" value={perioada.start} onChange={(event) => event.target.value && onPerioada(perioadaSezon(event.target.value, perioada.end))} className="w-auto" />
      </label>
      <label className="flex items-center gap-1.5">
        până la
        <CampDesktop type="date" value={perioada.end} onChange={(event) => event.target.value && onPerioada(perioadaSezon(perioada.start, event.target.value))} className="w-auto" />
      </label>
    </div>
  )
}

/**
 * Raportul anual pe desktop (promptul 38-financiar, §4): un tablou care derulează ca un singur panou. Din promptul 40
 * (§3), cifrele sunt primele, iar calitatea datelor vine sub ele: la 1440 × 900 cifrele se văd fără derulare.
 */
export function RaportAnualDesktop({ raport, calitate, recomandari, perioada, peParcele }: RaportAnualDesktopProps) {
  const i = raport.indicatori
  const fv = raport.fixeVariabile
  const lv = raport.livrari
  const manopera = raport.din100.find((rand) => rand.grupa === 'manopera')
  const profit = raport.din100.find((rand) => rand.grupa === 'profit')
  const gol = (text: string) => <p className={cn('text-fg-muted', dText.secundar)}>{text}</p>

  return (
    <CorpDesktop derulare>
      <div className="space-y-3 px-5 py-3">
        <section aria-label={`Indicatorii, ${perioada.eticheta}`} className="grid grid-cols-6 gap-2">
          <PlacaCifra ton="principal" valoare={formatLei(i.venituri)} eticheta={`Venituri${marcaj(calitate, 'venituri')}`} />
          <PlacaCifra valoare={formatLei(i.cheltuieli)} eticheta={`Cheltuieli${marcaj(calitate, 'cheltuieli')}`} />
          <PlacaCifra ton={i.profitExploatare < 0 ? 'pericol' : 'succes'} valoare={leiSemn(i.profitExploatare)} eticheta={`Profit din exploatare${marcaj(calitate, 'profit')}`} />
          <PlacaCifra valoare={procentRo(i.marja)} eticheta="Marja de profit" />
          <PlacaCifra valoare={formatLei(i.investitii)} eticheta="Investiții · separat" />
          <PlacaCifra ton={i.profitTotal < 0 ? 'avertizare' : undefined} valoare={leiSemn(i.profitTotal)} eticheta="Profit după investiții" />
          <PlacaCifra valoare={formatNumber(i.kgRecoltate)} unitate="kg" eticheta="Recoltate" />
          <PlacaCifra valoare={formatNumber(i.kgVandute)} unitate="kg" eticheta={`Vândute${marcaj(calitate, 'kg')}`} />
          <PlacaCifra valoare={leiKgRo(i.pretMediu)} eticheta="Preț mediu" />
          <PlacaCifra valoare={leiKgRo(i.costPeKg)} eticheta="Cost pe kg vândut" />
          <PlacaCifra valoare={leiKgRo(i.profitPeKg)} eticheta="Profit pe kg vândut" />
          <PlacaCifra ton={i.deIncasat > 0 ? 'avertizare' : undefined} valoare={formatLei(i.deIncasat)} eticheta={`De încasat · încasat ${formatLei(i.incasat)}`} />
        </section>

        {raport.materialSaditor ? (
          <p className={cn('rounded-d border border-border bg-surface px-3 py-1.5 text-fg-muted', dText.secundar)}>
            <span className="font-semibold text-fg">{textMaterialSaditor(raport.materialSaditor).titlu}.</span> {textMaterialSaditor(raport.materialSaditor).detaliu}
          </p>
        ) : null}

        {calitate.completa ? (
          <p className={cn('flex items-center gap-2 rounded-d border border-border bg-surface px-3 py-1.5 text-fg', dText.secundar)}>
            <PastilaStare tone="success">complete</PastilaStare> Datele sunt complete pentru perioada aleasă.
          </p>
        ) : (
          <CasetaFisa
            titlu={
              <span className="flex items-center gap-2">
                Calitatea datelor <PastilaStare tone="warning">{calitate.probleme.length} {calitate.probleme.length === 1 ? 'problemă' : 'probleme'}</PastilaStare>
              </span>
            }
            padding={false}
          >
            <TabelMic
              eticheta="Ce lipsește din date"
              faraCap
              randuri={calitate.probleme}
              cheie={(rand) => rand.cheie}
              coloane={[
                {
                  id: 'ce',
                  titlu: 'Problema',
                  afisare: (rand) => (
                    <span>
                      <span className="font-semibold">{rand.titlu}.</span> <span className="text-fg-muted">{rand.detaliu}</span>
                    </span>
                  ),
                },
                {
                  id: 'unde',
                  titlu: 'Unde',
                  dreapta: true,
                  afisare: (rand) => (
                    <Link href={rand.href} className="whitespace-nowrap font-semibold text-primary underline-offset-2 hover:underline">
                      {rand.actiune}
                    </Link>
                  ),
                },
              ]}
            />
            <p className={cn('border-t border-border px-3 py-2 text-fg-subtle', dText.secundar)}>* Date incomplete: cifra se schimbă după corectare.</p>
          </CasetaFisa>
        )}

        <div className="grid gap-3 xl:grid-cols-2">
          <CasetaFisa titlu="Din 100 lei" padding={false}>
            <p className={cn('px-3 pb-2 pt-3 text-fg', dText.baza)}>
              {i.venituri > 0
                ? `Din fiecare 100 lei încasați, ${Math.round(manopera?.din100 ?? 0)} lei au mers pe manopera de cules, iar ${
                    (profit?.lei ?? 0) >= 0 ? `${Math.round(profit?.din100 ?? 0)} lei au rămas profit.` : `pierderea a fost de ${Math.round(Math.abs(profit?.din100 ?? 0))} lei.`
                  }`
                : 'Nicio vânzare cu preț în perioada aleasă.'}
            </p>
            <TabelMic
              eticheta="Din 100 lei"
              randuri={raport.din100}
              cheie={(rand) => rand.grupa}
              coloane={[
                {
                  id: 'grupa',
                  titlu: 'Unde au mers banii',
                  afisare: (rand) => (
                    <span className="flex items-center gap-2">
                      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-muted" aria-hidden>
                        <span
                          className={cn('block h-full rounded-full', rand.grupa === 'profit' ? (rand.lei >= 0 ? 'bg-primary' : 'bg-danger') : 'bg-fg-subtle')}
                          style={{ width: `${Math.max(0, Math.min(100, Math.abs(rand.din100)))}%` }}
                        />
                      </span>
                      {rand.eticheta}
                    </span>
                  ),
                },
                { id: 'lei', titlu: 'Lei', dreapta: true, afisare: (rand) => leiSemn(rand.lei) },
                { id: 'din100', titlu: 'Din 100 lei', dreapta: true, afisare: (rand) => `${formatNumber(Math.round(rand.din100 * 10) / 10, 1)} lei` },
              ]}
            />
          </CasetaFisa>

          <CasetaFisa titlu="Evoluția lunară">
            <GraficBare
              eticheta="Veniturile și cheltuielile pe luni, în lei"
              bare={raport.luni.map((luna) => ({ cheie: luna.luna, eticheta: luna.eticheta, valoare: luna.venituri, comparatie: luna.cheltuieli }))}
              formatare={(valoare) => formatLei(valoare)}
              legenda={['Venituri', 'Cheltuieli']}
              comparatieTon="alerta"
              inaltime={190}
            />
          </CasetaFisa>
        </div>

        <div className="grid gap-3 xl:grid-cols-2">
          <CasetaFisa titlu="Veniturile pe prețuri" padding={false}>
            <TabelMic
              eticheta="Veniturile pe prețuri"
              randuri={raport.mixPreturi}
              cheie={(rand) => String(rand.pret ?? 'alte')}
              gol="Nicio vânzare cu preț."
              coloane={[
                { id: 'pret', titlu: 'Preț', afisare: (rand) => (rand.pret === null ? 'Alte prețuri' : formatLeiKg(rand.pret)) },
                { id: 'kg', titlu: 'Kg', dreapta: true, afisare: (rand) => formatKg(rand.kg) },
                { id: 'lei', titlu: 'Lei', dreapta: true, afisare: (rand) => formatLei(rand.lei) },
                { id: 'procent', titlu: '% kg', dreapta: true, afisare: (rand) => procentRo(rand.procentKg) },
              ]}
            />
            <div className="border-t border-border px-3 py-2">
              {raport.peTipClient.suficient ? (
                <p className={cn('text-fg', dText.secundar)}>
                  Pe tip de client: {raport.peTipClient.randuri.map((rand) => `${rand.eticheta} ${procentRo(rand.procent)}`).join(' · ')}
                </p>
              ) : (
                <p className={cn('text-fg-subtle', dText.secundar)}>
                  Pe tip de client: prea puține vânzări au clientul cu tip ({procentRo(raport.peTipClient.acoperire)} din venituri; e nevoie de 80%).
                </p>
              )}
            </div>
          </CasetaFisa>

          <CasetaFisa titlu="Prețul pe kg, descompus" padding={false}>
            {raport.pretPeKg.length === 0 ? (
              <div className="p-3">{gol('Fără kg vândute, prețul pe kg nu se poate descompune.')}</div>
            ) : (
              <TabelMic
                eticheta="Prețul pe kg"
                randuri={raport.pretPeKg}
                cheie={(rand) => rand.grupa}
                coloane={[
                  { id: 'eticheta', titlu: `Din prețul mediu de ${leiKgRo(i.pretMediu)}`, afisare: (rand) => rand.eticheta },
                  { id: 'lei', titlu: 'Lei/kg', dreapta: true, afisare: (rand) => leiKgRo(rand.leiPeKg) },
                ]}
              />
            )}
          </CasetaFisa>
        </div>

        <div className="grid gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <CasetaFisa titlu="Cheltuielile pe categorii" padding={false}>
            <TabelMic
              eticheta="Cheltuielile pe categorii"
              randuri={raport.categorii}
              cheie={(rand) => rand.categorie}
              gol="Nicio cheltuială în perioada aleasă."
              coloane={[
                {
                  id: 'categorie',
                  titlu: 'Categorie',
                  afisare: (rand) => (
                    <span>
                      {rand.categorie} {rand.variabila ? <span className="text-fg-subtle">· variabil</span> : null}
                    </span>
                  ),
                  total: 'Total',
                },
                { id: 'lei', titlu: 'Lei', dreapta: true, afisare: (rand) => formatLei(rand.lei), total: formatLei(i.cheltuieli) },
                { id: 'procent', titlu: '% din venituri', dreapta: true, afisare: (rand) => procentRo(rand.procentVenituri), total: procentRo(i.venituri > 0 ? i.cheltuieli / i.venituri : null) },
                { id: 'kg', titlu: 'Lei/kg vândut', dreapta: true, afisare: (rand) => leiKgRo(rand.leiPeKg), total: leiKgRo(i.costPeKg) },
              ]}
            />
          </CasetaFisa>

          <CasetaFisa titlu="Fixe, variabile și livrări" padding={false}>
            <GrilaDetalii
              coloane={2}
              className="rounded-none border-0"
              elemente={[
                { cheie: 'variabile', eticheta: 'Variabile (cules, ambalaje)', valoare: formatLei(fv.variabile) },
                { cheie: 'fixe', eticheta: 'Fixe', valoare: formatLei(fv.fixe) },
                { cheie: 'contributie', eticheta: 'Contribuția pe kg', valoare: leiKgRo(fv.contributiePeKg) },
                {
                  cheie: 'prag',
                  eticheta: 'Pragul de rentabilitate',
                  valoare: fv.pragKg === null ? '—' : `${formatKg(Math.round(fv.pragKg))}${fv.pragProcent !== null ? ` · ${procentRo(fv.pragProcent)}` : ''}`,
                },
                { cheie: 'comenzi', eticheta: 'Comenzi livrate', valoare: `${lv.comenzi} în ${lv.zile} zile` },
                { cheie: 'medie', eticheta: 'Comanda medie', valoare: lv.comandaMedieKg === null ? '—' : formatKg(Math.round(lv.comandaMedieKg * 10) / 10) },
                { cheie: 'mici', eticheta: 'Comenzi ≤ 3 kg', valoare: `${lv.comenziMici} · ${procentRo(lv.procentMici)}`, ton: (lv.procentMici ?? 0) > 0.3 ? 'avertizare' : undefined },
                { cheie: 'combustibil', eticheta: 'Combustibil pe comandă', valoare: lv.combustibilPeComanda === null ? '—' : formatLei(Math.round(lv.combustibilPeComanda * 100) / 100) },
              ]}
            />
          </CasetaFisa>
        </div>

        {peParcele}

        <CasetaFisa titlu="Recomandări" padding={false}>
          <TabelMic
            eticheta="Recomandări"
            randuri={recomandari}
            cheie={(rand) => rand.cod}
            gol="Nicio regulă nu s-a declanșat pentru perioada aleasă."
            coloane={[
              {
                id: 'ce',
                titlu: 'Ce e de făcut',
                afisare: (rand) => (
                  <span>
                    <span className="font-semibold text-fg">{rand.titlu}.</span> <span className="text-fg-muted">{rand.detaliu}</span>
                  </span>
                ),
              },
              { id: 'regula', titlu: 'Regula', afisare: (rand) => <span className="text-fg-subtle">{`${rand.cod}: ${rand.regula}`}</span> },
              { id: 'impact', titlu: 'Impact estimat', dreapta: true, afisare: (rand) => (rand.impactLei > 0 ? formatLei(rand.impactLei) : '—') },
            ]}
          />
        </CasetaFisa>
      </div>
    </CorpDesktop>
  )
}
