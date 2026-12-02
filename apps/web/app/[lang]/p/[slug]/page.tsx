import { EngagementPublicPortalContainer } from '@hisabche/ui'

export default async function PublicPortalHomePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  return <EngagementPublicPortalContainer slug={slug} section="home" />
}
