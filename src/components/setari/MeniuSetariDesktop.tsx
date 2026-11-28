'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Bell, Eye, FileText, House, Settings, Star, Tag, User, Users, Warehouse } from 'lucide-react'

import { kitFocus, kitText } from '@/components/kit'
import { cn } from '@/lib/utils'

const GRUPURI: ReadonlyArray<{ titlu: string; intrari: ReadonlyArray<{ href: string; label: string; icon: ReactNode }> }> = [
  { titlu: '', intrari: [{ href: '/settings', label: 'Toate setările', icon: <Settings /> }] },
  {
    titlu: 'Ferma',
    intrari: [
      { href: '/settings/ferma', label: 'Ferma', icon: <Warehouse /> },
      { href: '/settings/pret-standard', label: 'Prețul standard', icon: <Tag /> },
      { href: '/settings/acasa', label: 'Ce arată Acasă', icon: <House /> },
    ],
  },
  {
    titlu: 'Aplicația',
    intrari: [
      { href: '/notificari/setari', label: 'Notificări', icon: <Bell /> },
      { href: '/settings/aspect', label: 'Aspect', icon: <Eye /> },
    ],
  },
  {
    titlu: 'Echipă și acte',
    intrari: [
      { href: '/settings/echipa', label: 'Echipa', icon: <Users /> },
      { href: '/settings/ferma/acte', label: 'Actele fermei', icon: <FileText /> },
    ],
  },
  {
    titlu: 'Contul tău',
    intrari: [
      { href: '/settings/cont', label: 'Contul', icon: <User /> },
      { href: '/planuri', label: 'Abonament', icon: <Star /> },
    ],
  },
]

/** Intrarea activă: potrivirea exactă sau cea mai lungă după prefix (`/settings/ferma/acte` e „Actele fermei”). */
export function intrareActivaSetari(pathname: string): string | null {
  const toate = GRUPURI.flatMap((grup) => grup.intrari.map((intrare) => intrare.href))
  let best: string | null = null
  for (const href of toate) {
    if (pathname === href || (href !== '/settings' && pathname.startsWith(`${href}/`))) {
      if (!best || href.length > best.length) best = href
    }
  }
  return best
}

/**
 * Setările pe desktop (promptul 35, §10): meniul setărilor în stânga, pagina aleasă în dreapta. Pe telefon nu apare
 * (lista din `/settings` rămâne cum e).
 */
export function CarcasaSetari({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const activ = intrareActivaSetari(pathname)
  return (
    <div className="lg:mx-auto lg:grid lg:max-w-desktop lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-2 lg:px-6 lg:pt-4">
      <nav aria-label="Setări" className="sticky top-4 hidden self-start rounded-box border border-border bg-surface p-2 lg:block">
        {GRUPURI.map((grup) => (
          <div key={grup.titlu || 'toate'} className="space-y-0.5 pb-2">
            {grup.titlu ? <p className={cn('px-2 pb-1 pt-2 font-bold text-fg-subtle', kitText.helper)}>{grup.titlu}</p> : null}
            {grup.intrari.map((intrare) => (
              <Link
                key={intrare.href}
                href={intrare.href}
                aria-current={activ === intrare.href ? 'page' : undefined}
                className={cn(
                  'flex min-h-touch items-center gap-2.5 rounded-control px-2 font-semibold [&_svg]:size-5',
                  activ === intrare.href ? 'bg-primary-soft text-fg' : 'text-fg-muted hover:bg-surface-muted hover:text-fg',
                  kitText.secondary,
                  kitFocus,
                )}
              >
                <span aria-hidden>{intrare.icon}</span>
                <span className="min-w-0 break-words">{intrare.label}</span>
              </Link>
            ))}
          </div>
        ))}
      </nav>
      {/* Paginile setărilor sunt formulare: pe desktop, o coloană de citit (cel mult 768 px). */}
      <div className="min-w-0 lg:[&_.max-w-modul]:max-w-3xl">{children}</div>
    </div>
  )
}
