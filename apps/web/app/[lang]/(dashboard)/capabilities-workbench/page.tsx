import type { Metadata } from 'next'
import { CapabilitiesWorkbenchContainer } from '@hisabche/ui'

export const metadata: Metadata = { title: 'Capabilities Workbench' }
export default function CapabilitiesWorkbenchPage() {
  return <CapabilitiesWorkbenchContainer />
}
