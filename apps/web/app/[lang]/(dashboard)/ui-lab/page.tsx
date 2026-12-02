import type { Metadata } from 'next'
import { UiLabContainer } from '@hisabche/ui/screens'

export const metadata: Metadata = {
  title: 'UI Lab — Hisabche',
  robots: { index: false, follow: false },
}

export default function UiLabPage() {
  return <UiLabContainer />
}
