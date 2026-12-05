// The onboarding preview (5 Dec 2026) shows the SAME tiles the dashboard home
// will open with, in order, and the jobs panel for a translator.
import { cleanup, render, screen } from '@testing-library/react'
import { industryHomeFor } from '@hisabche/validation'
import { afterEach, describe, expect, it } from 'vitest'

import { WorkspacePreview } from '../components/ui/onboarding/workspace-preview'

const t = (key: string) => key
afterEach(cleanup)

describe('WorkspacePreview', () => {
  it('lists the home tiles of the chosen trade, in order', () => {
    const { container } = render(<WorkspacePreview industry="mechanic" t={t} />)
    const ids = [...container.querySelectorAll('[data-tile]')].map((el) =>
      el.getAttribute('data-tile'),
    )
    expect(ids).toEqual(industryHomeFor('mechanic').tiles.map((tile) => tile.id))
  })

  it('a translator sees the jobs panel named; no trade, no preview', () => {
    render(<WorkspacePreview industry="translation" t={t} />)
    expect(screen.getByText('translationJobs.title')).toBeTruthy()
    cleanup()
    const { container } = render(<WorkspacePreview industry={undefined} t={t} />)
    expect(container.innerHTML).toBe('')
  })
})
