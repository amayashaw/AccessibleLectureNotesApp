import AppShell from '@/components/AppShell'
import { appAuth } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'
import { redirect } from 'next/navigation'

export default async function HomePage() {
  const user = await appAuth.currentUser()
  const isFigmaDevelopmentPreview =
    process.env.FIGMA === '1' && process.env.NODE_ENV === 'development'

  if (!user && !isFigmaDevelopmentPreview) redirect('/login')

  let userName = user?.name ?? undefined
  let username = user?.username ?? undefined
  let organization = user?.organization ?? undefined
  if (!userName && isFigmaDevelopmentPreview) {
    const payload = await getPayloadClient()
    const previewUsers = await payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 1,
      sort: '-updatedAt',
      select: { name: true, username: true, organization: true },
    })
    const previewUser = previewUsers.docs[0]
    userName = previewUser?.name ?? undefined
    username = previewUser?.username ?? undefined
    organization = previewUser?.organization ?? undefined
  }

  return (
    <AppShell
      userEmail={user?.email ?? undefined}
      userName={userName}
      userOrganization={organization ?? undefined}
      userUsername={username ?? undefined}
    />
  )
}
