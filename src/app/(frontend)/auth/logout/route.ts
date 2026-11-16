import { appAuth } from '@/lib/app-auth'
import { NextResponse } from 'next/server'

export function POST() {
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: '/login' },
  })
  appAuth.logout(response)
  return response
}
