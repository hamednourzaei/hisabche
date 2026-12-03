import { PublicShowcaseView } from '@hisabche/ui'

export default async function PublicShowcasePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ l?: string }>
}) {
  const { slug } = await params
  const { l } = await searchParams
  return <PublicShowcaseView slug={slug} linkToken={l} />
}
