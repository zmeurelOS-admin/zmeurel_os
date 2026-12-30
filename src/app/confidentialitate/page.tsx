import type { Metadata } from 'next'

import { TextConfidentialitate } from '@/components/legal/TextConfidentialitate'
import { APP_NAME, OPERATOR } from '@/lib/brand'

export const metadata: Metadata = {
  title: `Politica de confidențialitate | ${APP_NAME}`,
}

export default function ConfidentialitatePage() {
  return <TextConfidentialitate operator={OPERATOR} />
}
