import { appAuth } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'

const usernamePattern = /^[a-z0-9_]{3,24}$/

export async function POST(request: Request) {
  const user = await appAuth.currentUser()
  if (!user) {
    return Response.json(
      { success: false, error: 'Please sign in again before updating your account.' },
      { status: 401 },
    )
  }

  const form = await request.formData()
  const name = String(form.get('name') ?? '').trim()
  const username = String(form.get('username') ?? '').trim().toLowerCase()
  const organization = String(form.get('organization') ?? '').trim()

  if (name.length < 2 || name.length > 80) {
    return Response.json(
      { success: false, error: 'Name must be between 2 and 80 characters.' },
      { status: 400 },
    )
  }
  if (!usernamePattern.test(username)) {
    return Response.json(
      { success: false, error: 'Username must be 3–24 letters, numbers, or underscores.' },
      { status: 400 },
    )
  }
  if (organization.length > 120) {
    return Response.json(
      { success: false, error: 'School or organization must be 120 characters or fewer.' },
      { status: 400 },
    )
  }

  try {
    const payload = await getPayloadClient()
    const updated = await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: false,
      user,
      data: { name, username, organization },
    })
    return Response.json({
      success: true,
      profile: {
        name: updated.name,
        username: updated.username,
        organization: updated.organization,
      },
    })
  } catch {
    return Response.json(
      { success: false, error: 'That username may already be in use. Try another one.' },
      { status: 409 },
    )
  }
}
