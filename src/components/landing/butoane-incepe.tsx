
import { buttonVariants } from '@/components/kit'
import { LinkCuSursa } from '@/components/masurare/LinkCuSursa'
import { cn } from '@/lib/utils'

/** Cele două drumuri de pe prima pagină (promptul 50): contul nou (principal) și demo-ul fără cont. */
export function ButoaneIncepe({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2.5 sm:flex-row', className)}>
      <LinkCuSursa href="/login?mode=register" className={cn(buttonVariants({ variant: 'primary', size: 'touch-lg' }), 'w-full sm:w-auto sm:px-8')}>
        Fă-ți cont gratuit
      </LinkCuSursa>
      <LinkCuSursa href="/start?demo=1" className={cn(buttonVariants({ variant: 'neutral', size: 'touch-lg' }), 'w-full sm:w-auto sm:px-8')}>
        Încearcă fără cont
      </LinkCuSursa>
    </div>
  )
}
