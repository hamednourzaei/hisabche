import type { Metadata } from 'next'
import { TableServiceContainer } from '@hisabche/ui'

export const metadata: Metadata = { title: 'Table Service' }
export default function TableServicePage() {
  return <TableServiceContainer />
}
