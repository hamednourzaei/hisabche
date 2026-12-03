import type { Metadata } from 'next'
import { RollsContainer } from '@hisabche/ui'

export const metadata: Metadata = { title: 'Rolls & Cutting' }
export default function RollsPage() {
  return <RollsContainer />
}
