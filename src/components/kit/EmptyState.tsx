import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

import { adaptiv, kitTextAdaptiv } from './desktop/adaptiv'

export interface EmptyStateProps {
  icon?: ReactNode
  title: ReactNode
  description?: ReactNode
  /** De obicei un buton (`Button variant="primary" size="touch"`). */
  action?: ReactNode
  className?: string
}

/** Stare goală: ce lipsește și, dacă există, ce poți face mai departe. */
export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div data-kit="adaptiv" data-kit-nume="EmptyState" className={cn('flex flex-col items-center px-6 py-10 text-center', adaptiv.gol, className)}>
      {icon ? (
        <div className={cn('mb-3 text-fg-muted [&_svg]:size-10', adaptiv.golIconita)} aria-hidden>
          {icon}
        </div>
      ) : null}
      <p className={cn('font-extrabold text-fg', kitTextAdaptiv.card)}>{title}</p>
      {description ? <p className={cn('mt-1 max-w-xs text-fg-muted', kitTextAdaptiv.secondary)}>{description}</p> : null}
      {action ? <div className={cn('mt-5', adaptiv.golActiune)}>{action}</div> : null}
    </div>
  )
}
