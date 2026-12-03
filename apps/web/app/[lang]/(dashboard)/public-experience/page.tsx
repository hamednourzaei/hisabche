import type { Metadata } from 'next'
import { PublicExperienceHubContainer } from '@hisabche/ui'

export const metadata: Metadata = {
  title: 'Public Experience',
}

export default function PublicExperiencePage() {
  return <PublicExperienceHubContainer />
}
