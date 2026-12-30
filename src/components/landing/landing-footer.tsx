
import { kitFocus, kitText } from '@/components/kit'
import { LinkCuSursa } from '@/components/masurare/LinkCuSursa'
import { APP_NAME } from '@/lib/brand'
import { SUPPORT_WHATSAPP_URL } from '@/lib/support'
import { cn } from '@/lib/utils'

const LINKURI = [
  { href: '/start', label: 'Demo' },
  { href: '/login', label: 'Intră în cont' },
  // Ajutorul duce direct la WhatsApp (promptul 50).
  { href: SUPPORT_WHATSAPP_URL, label: 'Ajutor', extern: true },
  { href: '/termeni', label: 'Termeni' },
  { href: '/confidentialitate', label: 'Confidențialitate' },
]

/** Subsolul primei pagini (și al paginilor Ajutor, Termeni, Confidențialitate). */
export function LandingFooter() {
  return (
    <footer className="border-t border-border-subtle bg-page px-4 py-8" aria-label="Subsol">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <nav className="flex flex-wrap gap-x-1 gap-y-1" aria-label="Legături">
          {LINKURI.map((link) => {
            const clasa = cn(kitText.secondary, 'inline-flex h-touch items-center rounded-control px-2 font-semibold text-fg-muted hover:text-fg', kitFocus)
            return 'extern' in link ? (
              <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className={clasa}>
                {link.label}
              </a>
            ) : (
              <LinkCuSursa key={link.href} href={link.href} className={clasa}>
                {link.label}
              </LinkCuSursa>
            )
          })}
        </nav>
        <p className={cn(kitText.helper, 'px-2 text-fg-muted')}>© {new Date().getFullYear()} {APP_NAME}</p>
      </div>
    </footer>
  )
}
