import { EngagementPublicPortalContainer } from '@hisabche/ui'

export default async function PublicPortalBookPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  return <EngagementPublicPortalContainer slug={slug} section="book" />
}
