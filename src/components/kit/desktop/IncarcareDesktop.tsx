import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

/**
 * Încărcarea paginilor pe desktop (promptul 38, grupul E–F, decizia 4): două noduri, alese din CSS. Sub 1024 px se
 * vede scheletul de azi (neschimbat, în `lg:hidden`), de la 1024 px scheletul de desktop: antetul de 52 px, bara de
 * unelte de 46 px și forma paginii (listă + fișă, panou, Setări, fișă), la mărimile de desktop.
 */

export type VariantaIncarcare = 'lista' | 'panou' | 'setari' | 'fisa'

const bloc = 'animate-pulse bg-surface-muted'

function Antet() {
  return (
    <div className="flex h-d-antet shrink-0 items-center gap-3.5 border-b border-border px-5">
      <div className={cn(bloc, 'h-5 w-36 rounded-d')} />
      <div className="ml-auto flex items-center gap-2">
        <div className={cn(bloc, 'h-d-control w-44 rounded-d')} />
        <div className={cn(bloc, 'h-d-control w-28 rounded-d')} />
      </div>
    </div>
  )
}

function Unelte() {
  return (
    <div className="flex h-d-unelte shrink-0 items-center gap-2.5 border-b border-border px-5">
      <div className={cn(bloc, 'h-d-fila w-48 rounded-d')} />
      <div className={cn(bloc, 'h-d-control w-56 rounded-d')} />
    </div>
  )
}

function Randuri({ cate }: { cate: number }) {
  return (
    <div className="space-y-1.5">
      {Array.from({ length: cate }, (_, index) => (
        <div key={index} className={cn(bloc, 'h-11 rounded-d')} />
      ))}
    </div>
  )
}

function Caseta({ inaltime = 'h-40' }: { inaltime?: string }) {
  return <div className={cn(bloc, 'rounded-d-caseta', inaltime)} />
}

function Corp({ varianta }: { varianta: VariantaIncarcare }) {
  if (varianta === 'lista') {
    return (
      <>
        <Unelte />
        <div className="grid min-h-0 flex-1 grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[var(--d-lista)_minmax(0,1fr)]">
          <div className="border-r border-border p-3">
            <Randuri cate={8} />
          </div>
          <div className="space-y-3 p-5">
            <div className={cn(bloc, 'h-6 w-64 rounded-d')} />
            <Caseta />
            <Caseta inaltime="h-28" />
          </div>
        </div>
      </>
    )
  }
  if (varianta === 'panou') {
    return (
      <div className="space-y-3 p-5">
        <div className="grid grid-cols-4 gap-3">
          {Array.from({ length: 4 }, (_, index) => (
            <Caseta key={index} inaltime="h-[72px]" />
          ))}
        </div>
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
          <Caseta inaltime="h-64" />
          <Caseta inaltime="h-64" />
        </div>
      </div>
    )
  }
  if (varianta === 'setari') {
    return (
      <div className="mx-auto w-full max-w-modul space-y-4 p-5">
        {[3, 2, 2].map((cate, index) => (
          <div key={index} className="space-y-1.5">
            <div className={cn(bloc, 'h-3.5 w-28 rounded-d')} />
            <Randuri cate={cate} />
          </div>
        ))}
      </div>
    )
  }
  return (
    <div className="mx-auto w-full max-w-5xl space-y-3 p-5">
      <div className={cn(bloc, 'h-6 w-72 rounded-d')} />
      <div className="grid grid-cols-2 gap-3">
        <Caseta />
        <Caseta />
      </div>
      <Caseta inaltime="h-56" />
    </div>
  )
}

export function IncarcareDesktop({ varianta, eticheta, className }: { varianta: VariantaIncarcare; eticheta: string; className?: string }) {
  return (
    <div className={cn('min-h-0 flex-1 flex-col', className)} aria-busy="true" aria-label={eticheta} data-incarcare-desktop="">
      <Antet />
      <Corp varianta={varianta} />
    </div>
  )
}

/**
 * Pagina se încarcă: `children` = scheletul de telefon de azi (doar sub 1024 px), apoi cel de desktop (de la 1024 px).
 */
export function Incarcare({ varianta, eticheta, children }: { varianta: VariantaIncarcare; eticheta: string; children: ReactNode }) {
  return (
    <>
      <div className="lg:hidden">{children}</div>
      <IncarcareDesktop varianta={varianta} eticheta={eticheta} className="hidden lg:flex" />
    </>
  )
}
