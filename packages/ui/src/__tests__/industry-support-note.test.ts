// ============================================
// packages/ui/src/__tests__/industry-support-note.test.ts
//
// The sentence under an industry choice must match what the resolver says the
// product can really do: nothing for a complete specialised profile, the
// "generic" note for a trade with no capability, and the "partial" note for a
// trade whose capability is real but not complete (V53 — a half-built chain is
// never allowed to read as a finished one).
// ============================================

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  INDUSTRY_NOTE_GENERIC_KEY,
  INDUSTRY_NOTE_PARTIAL_KEY,
  industrySupportNoteKey,
} from '../lib/industry-support-note'

const MESSAGES = resolve(__dirname, '../../../i18n/messages')

describe('industrySupportNoteKey', () => {
  it('says nothing when nothing was chosen', () => {
    expect(industrySupportNoteKey([])).toBeNull()
    expect(industrySupportNoteKey('')).toBeNull()
  })

  it('says nothing for a specialised profile whose capabilities are all complete', () => {
    // `tailoring` enables only capabilities the registry marks `complete`.
    expect(industrySupportNoteKey(['tailoring'])).toBeNull()
    expect(industrySupportNoteKey(['hardware'])).toBeNull()
  })

  it('uses the generic note for a trade with no capability', () => {
    expect(industrySupportNoteKey(['retail'])).toBe(INDUSTRY_NOTE_GENERIC_KEY)
    expect(industrySupportNoteKey(['other'])).toBe(INDUSTRY_NOTE_GENERIC_KEY)
  })

  it('freight transport is no longer generic (it gained a profile, 13 Nov 2026)', () => {
    expect(industrySupportNoteKey(['freightTransport'])).not.toBe(INDUSTRY_NOTE_GENERIC_KEY)
  })

  it('uses the partial note for a trade that rides on a partial capability', () => {
    expect(industrySupportNoteKey(['clothing'])).toBe(INDUSTRY_NOTE_PARTIAL_KEY)
    expect(industrySupportNoteKey('clothing,jewellery')).toBe(INDUSTRY_NOTE_PARTIAL_KEY)
  })

  it('says "partial" for a chain the registry still marks partial, and nothing for a whole one', () => {
    // Wave 1 promoted `fleet_dispatch`/`delivery_pod` from "requested" to enabled
    // because the server routes and PG tests exist. The registry still marks those
    // capabilities `partial`, so the note must disclose that — never read as a
    // finished chain.
    expect(industrySupportNoteKey(['courier'])).toBe(INDUSTRY_NOTE_PARTIAL_KEY)
    // The jewellery gold chain became whole when GET /api/gold/report closed the
    // weight/value report gap; a whole chain must not carry a partial confession.
    expect(industrySupportNoteKey(['jewellery'])).toBeNull()
  })
})

describe('both note keys exist in every language', () => {
  for (const lang of ['fa', 'af', 'en'] as const) {
    it(lang, () => {
      const messages = JSON.parse(readFileSync(resolve(MESSAGES, lang, 'common.json'), 'utf8')) as {
        industry: { supportNote: Record<string, string> }
      }
      expect(messages.industry.supportNote.generic).toBeTruthy()
      expect(messages.industry.supportNote.partial).toBeTruthy()
    })
  }

  it('the English generic support note promises general tools, never specialized trade completeness', () => {
    const en = JSON.parse(readFileSync(resolve(MESSAGES, 'en', 'common.json'), 'utf8')) as {
      industry: { supportNote: Record<string, string> }
    }
    expect(en.industry.supportNote.generic).toMatch(/universal|general/i)
    expect(en.industry.supportNote.generic).toMatch(/not yet available/i)
  })
})
