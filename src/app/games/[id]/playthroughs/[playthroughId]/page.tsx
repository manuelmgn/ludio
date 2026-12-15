import { redirect } from "next/navigation"

export default async function PlaythroughRedirectPage({
  params,
}: {
  params: Promise<{ id: string; playthroughId: string }>
}) {
  const { id, playthroughId } = await params
  redirect(`/games/${id}?playthrough=${encodeURIComponent(playthroughId)}`)
}
