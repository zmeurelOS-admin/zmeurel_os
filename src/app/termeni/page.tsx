import type { Metadata } from 'next'

import { TextTermeni } from '@/components/legal/TextTermeni'
import { APP_NAME, OPERATOR } from '@/lib/brand'

export const metadata: Metadata = {
  title: `Termeni și condiții | ${APP_NAME}`,
}

export default function TermeniPage() {
  return <TextTermeni operator={OPERATOR} />
}
