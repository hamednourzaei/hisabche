import { EngagementPublicPortalContainer } from '@hisabche/ui'

export default async function PublicPortalApprovePage({
  params,
}: {
  params: Promise<{ slug: string; token: string }>
}) {
  const { slug, token } = await params
  return <EngagementPublicPortalContainer slug={slug} section="approve" token={token} />
}
