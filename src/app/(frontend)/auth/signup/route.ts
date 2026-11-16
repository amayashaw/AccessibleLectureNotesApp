import { appAuth } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'
import { NextResponse } from 'next/server'

const redirectResponse = (location: string): NextResponse =>
  new NextResponse(null, { status: 303, headers: { Location: location } })

export async function POST(request: Request) {
  const form = await request.formData()
  const name = String(form.get('name') ?? '').trim()
  const username = String(form.get('username') ?? '').trim().toLowerCase()
  const organization = String(form.get('organization') ?? '').trim()
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  const password = String(form.get('password') ?? '')

  if (
    name.length < 2 ||
    name.length > 80 ||
    !/^[a-z0-9_]{3,24}$/.test(username) ||
    !email.includes('@') ||
    email.length > 254 ||
    organization.length > 120 ||
    password.length < 8
  ) {
    return redirectResponse('/signup?error=Please+check+your+details')
  }

  const payload = await getPayloadClient()
  try {
    await payload.create({
      collection: 'users',
      overrideAccess: false,
      data: { name, username, email, organization, password },
    })
    const response = redirectResponse('/')
    await appAuth.login(email, password, response)
    return response
  } catch {
    return redirectResponse(
      '/signup?error=That+account+could+not+be+created.+If+you+already+signed+up,+try+signing+in',
    )
  }
}
