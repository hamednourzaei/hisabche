import { EngagementPublicPortalContainer } from '@hisabche/ui'

export default async function PublicPortalInquirePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  return <EngagementPublicPortalContainer slug={slug} section="inquire" />
}
