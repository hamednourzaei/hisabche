import { PublicBookingStatusView } from '@hisabche/ui'

export default async function PublicBookingStatusPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  return <PublicBookingStatusView token={token} />
}
