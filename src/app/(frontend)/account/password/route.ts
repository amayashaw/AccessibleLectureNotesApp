import { appAuth } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const user = await appAuth.currentUser()
  if (!user) {
    return NextResponse.json(
      { success: false, error: 'Please sign in again before changing your password.' },
      { status: 401 },
    )
  }

  const form = await request.formData()
  const currentPassword = String(form.get('currentPassword') ?? '')
  const newPassword = String(form.get('newPassword') ?? '')
  const confirmPassword = String(form.get('confirmPassword') ?? '')

  if (currentPassword.length < 8) {
    return NextResponse.json(
      { success: false, error: 'Enter your current password.' },
      { status: 400 },
    )
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    return NextResponse.json(
      { success: false, error: 'New password must be between 8 and 128 characters.' },
      { status: 400 },
    )
  }
  if (newPassword !== confirmPassword) {
    return NextResponse.json(
      { success: false, error: 'New passwords do not match.' },
      { status: 400 },
    )
  }
  if (newPassword === currentPassword) {
    return NextResponse.json(
      { success: false, error: 'Choose a password different from your current password.' },
      { status: 400 },
    )
  }

  const payload = await getPayloadClient()
  try {
    await payload.login({
      collection: 'users',
      data: { email: user.email, password: currentPassword },
    })
  } catch {
    return NextResponse.json(
      { success: false, error: 'Your current password is incorrect.' },
      { status: 400 },
    )
  }

  try {
    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: false,
      user,
      data: { password: newPassword },
    })

    const response = NextResponse.json({ success: true })
    await appAuth.login(user.email, newPassword, response)
    return response
  } catch {
    return NextResponse.json(
      { success: false, error: 'Your password could not be changed. Please try again.' },
      { status: 500 },
    )
  }
}
