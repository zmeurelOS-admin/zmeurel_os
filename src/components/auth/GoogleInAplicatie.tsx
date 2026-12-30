import { kitText } from '@/components/kit'
import { cn } from '@/lib/utils'

/** Ține locul butonului Google în browserul din Facebook / Instagram (promptul 50): text ajutător sub butonul cu email. */
export function GoogleInAplicatie() {
  return <p className={cn(kitText.helper, 'text-fg-muted')}>Ca să intri cu Google, deschide pagina în Chrome sau Safari.</p>
}
