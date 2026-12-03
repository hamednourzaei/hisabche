import type { ReactNode } from 'react'
import { ScopedMessages } from '../scoped-messages'

export default async function PublicExperiencePagesLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  return <ScopedMessages lang={lang}>{children}</ScopedMessages>
}
