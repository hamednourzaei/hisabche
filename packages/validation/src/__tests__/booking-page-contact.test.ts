// Opt-in contact channels are stored normalised (owner, 5 Dec 2026).
import { describe, expect, it } from 'vitest'

import { updateBookingPageSchema } from '../schemas/public-experience'

const parse = (input: Record<string, unknown>) => updateBookingPageSchema.safeParse(input)

describe('booking page contact', () => {
  it('a WhatsApp number keeps its digits only — Persian digits, +, spaces and dashes folded', () => {
    const result = parse({ contactWhatsapp: '+۹۳ ۷۰۰-۱۲۳-۴۵۶' })
    expect(result.success && result.data.contactWhatsapp).toBe('93700123456')
  })

  it('a Telegram username loses its @', () => {
    const result = parse({ contactTelegram: '@amin_teacher' })
    expect(result.success && result.data.contactTelegram).toBe('amin_teacher')
  })

  it('refuses a number too short and a username with spaces or too short', () => {
    expect(parse({ contactWhatsapp: '12345' }).success).toBe(false)
    expect(parse({ contactTelegram: 'ab' }).success).toBe(false)
    expect(parse({ contactTelegram: 'amin teacher' }).success).toBe(false)
  })

  it('null clears a channel; leaving it out changes nothing', () => {
    const cleared = parse({ contactWhatsapp: null })
    expect(cleared.success && cleared.data.contactWhatsapp).toBeNull()
    const untouched = parse({ name: 'x' })
    expect(untouched.success && 'contactWhatsapp' in untouched.data).toBe(false)
  })
})
