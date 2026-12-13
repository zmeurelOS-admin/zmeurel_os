import type { Metadata } from 'next'
import Link from 'next/link'

import { kitText } from '@/components/kit/text'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// Fără numele platformei: pagina apare și pe magazinul (`/comanda`), la o adresă greșită (promptul 47).
export const metadata: Metadata = { title: 'Pagina nu există' }

export default function NotFound() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-page px-6 text-center">
      <h1 className={cn(kitText.screen, 'font-extrabold text-fg')}>Pagina nu există</h1>
      <p className={cn(kitText.secondary, 'max-w-sm text-fg-muted')}>Adresa e greșită sau pagina a fost scoasă.</p>
      <Button asChild variant="primary" size="touch-lg" className="mt-2">
        <Link href="/">Mergi la început</Link>
      </Button>
    </main>
  )
}
