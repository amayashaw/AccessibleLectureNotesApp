import 'server-only'

import { cookies } from 'next/headers'
import type { NextResponse } from 'next/server'
import { getPayloadClient } from '@/lib/payload'

const SESSION_COOKIE = 'app-session'
const SESSION_MAX_AGE = 60 * 60 * 24 * 30
const isEmbeddedFigmaPreview = process.env.FIGMA === '1'

const sessionCookieOptions = {
  httpOnly: true,
  sameSite: isEmbeddedFigmaPreview ? ('none' as const) : ('lax' as const),
  secure: isEmbeddedFigmaPreview || process.env.NODE_ENV === 'production',
  partitioned: isEmbeddedFigmaPreview,
  path: '/',
  maxAge: SESSION_MAX_AGE,
  priority: 'high' as const,
}

export function createAppAuth(collection: 'users') {
  return {
    async currentUser() {
      const token = (await cookies()).get(SESSION_COOKIE)?.value
      if (!token) return null
      const payload = await getPayloadClient()
      const authHeaders = new Headers({ Authorization: `JWT ${token}` })
      const { user } = await payload.auth({ headers: authHeaders })
      return user?.collection === collection ? user : null
    },
async login(identifier: string, password: string, response: NextResponse) {
    const payload = await getPayloadClient()

    const data = identifier.includes('@')
        ? { email: identifier.toLowerCase(), password }
        : { username: identifier.toLowerCase(), password }

    const result = await payload.login({ collection, data })

    if (!result.token) throw new Error('Unable to create a session')

    response.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions)

    response.cookies.set('payload-token', result.token, sessionCookieOptions)

    return result.user
    },
logout(response: NextResponse) {
    response.cookies.set(SESSION_COOKIE, '', {
        ...sessionCookieOptions,
        maxAge: 0,
    })

    response.cookies.set('payload-token', '', {
        ...sessionCookieOptions,
        maxAge: 0,
    })
    },
  }
}

export const appAuth = createAppAuth('users')
