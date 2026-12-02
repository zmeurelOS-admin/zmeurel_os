import type { Metadata } from 'next'

import { requireAssociationAccess } from '@/lib/association/auth'

export const metadata: Metadata = {
  title: 'Gustă din Bucovina — Administrare',
}

export default async function AsociatieLayout({ children }: { children: React.ReactNode }) {
  await requireAssociationAccess()
  // Promptul 38, grupul G: controalele vechi trec la mărimile de desktop de la 1024 px (regulile din `globals.css`).
  return (
    <div data-desktop-compact="" className="contents">
      {children}
    </div>
  )
}
