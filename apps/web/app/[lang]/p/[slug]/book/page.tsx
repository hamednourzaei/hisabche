import { PublicBookingView } from '@hisabche/ui'

export default async function PublicPortalBookPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ l?: string }>
}) {
  const { slug } = await params
  const { l } = await searchParams
  return <PublicBookingView slug={slug} linkToken={l} />
}
