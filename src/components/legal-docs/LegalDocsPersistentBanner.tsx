import Link from '@/components/app/LinkLaCerere'
import { AlertTriangle } from 'lucide-react'

import { adaptiv } from '@/components/kit/desktop/adaptiv'
import { Button } from '@/components/ui/button'
import { asociatiaActiva } from '@/lib/asociatie/activa'
import { cn } from '@/lib/utils'

/**
 * Bannerul din aplicație când actele fermei nu sunt complete. Textul vine din `textBannerActe` (aceeași regulă ca ecranul).
 * Pe desktop: o bandă de cel mult 36 px, textul pe un rând (promptul 39, §2).
 */
export function LegalDocsPersistentBanner({ mesaj }: { mesaj: string }) {
  return (
    <div data-banner="acte" className="border-b border-warning-border bg-warning-bg">
      <div className={cn('mx-auto flex w-full max-w-[1600px] flex-col gap-3 px-4 py-3 text-warning-text md:flex-row md:items-center md:justify-between md:px-6', adaptiv.bannerCuButon)}>
        <div className="flex min-w-0 items-start gap-3 lg:items-center lg:gap-2">
          <AlertTriangle className={cn('mt-0.5 h-5 w-5 shrink-0', adaptiv.bannerIconita)} aria-hidden />
          <p className={cn('text-[15px] font-semibold', adaptiv.bannerText)}>{mesaj}{asociatiaActiva() ? ' Fără ele nu poți vinde prin platformă.' : ''}</p>
        </div>
        <Button size="touch" variant="neutral" className="w-full shrink-0 md:w-auto" asChild>
          <Link href="/settings/ferma/acte">Completează actele</Link>
        </Button>
      </div>
    </div>
  )
}
