import { appAuth } from '@/lib/app-auth'
import { NextResponse } from 'next/server'

const redirectResponse = (location: string): NextResponse =>
  new NextResponse(null, { status: 303, headers: { Location: location } })

export async function POST(request: Request) {
  const form = await request.formData()
  const identifier = String(form.get('identifier') ?? '').trim().toLowerCase()
  const password = String(form.get('password') ?? '')

  if (identifier.length < 3 || password.length < 8) {
    return redirectResponse('/login?error=Check+your+username,+email,+and+password')
  }

  try {
    const response = redirectResponse('/')
    await appAuth.login(identifier, password, response)
    return response
  } catch {
    return redirectResponse('/login?error=We+could+not+sign+you+in.+Check+your+details+and+try+again')
  }
}
