export const dynamic = 'force-static'
import { appAuth } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'

const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''

const validID = (value: unknown): value is string | number =>
  (typeof value === 'string' && value.trim().length > 0) ||
  (typeof value === 'number' && Number.isFinite(value))

export async function GET() {
  const user = await appAuth.currentUser()
  if (!user) return Response.json({ success: false, error: 'Sign in to open your notes.' }, { status: 401 })
  const payload = await getPayloadClient()
  const options = { overrideAccess: false as const, user, limit: 100, depth: 0 }
  const [folders, notebooks, notes] = await Promise.all([
    payload.find({ collection: 'notebook-folders', ...options, sort: 'name' }),
    payload.find({ collection: 'notebooks', ...options, sort: '-updatedAt' }),
    payload.find({ collection: 'notes', ...options, sort: '-updatedAt' }),
  ])
  return Response.json({ success: true, folders: folders.docs, notebooks: notebooks.docs, notes: notes.docs })
}

export async function POST(request: Request) {
  const user = await appAuth.currentUser()
  if (!user) return Response.json({ success: false, error: 'Sign in to update your notes.' }, { status: 401 })
  const body = await request.json() as Record<string, unknown>
  const payload = await getPayloadClient()

  try {
    if (body.action === 'createFolder') {
      const name = text(body.name, 60)
      if (name.length < 1) return Response.json({ success: false, error: 'Enter a folder name.' }, { status: 400 })
      const document = await payload.create({
        collection: 'notebook-folders',
        data: { name, owner: user.id },
        depth: 0,
        draft: false,
        overrideAccess: false,
        user,
      })
      return Response.json({ success: true, document })
    }

    if (body.action === 'createNotebook') {
      const title = text(body.title, 100)
      if (title.length < 1) return Response.json({ success: false, error: 'Enter a notebook title.' }, { status: 400 })
      const folder = validID(body.folder) ? body.folder : undefined
      const document = await payload.create({
        collection: 'notebooks',
        data: { title, folder: folder as never, color: 'violet', owner: user.id },
        depth: 0,
        draft: false,
        overrideAccess: false,
        user,
      })
      return Response.json({ success: true, document })
    }

    if (body.action === 'createNote') {
      const title = text(body.title, 120) || 'Untitled page'
      const content = text(body.content, 100000)
      if (!validID(body.notebook)) return Response.json({ success: false, error: 'Choose a notebook.' }, { status: 400 })
      const document = await payload.create({
        collection: 'notes',
        data: {
          title,
          notebook: body.notebook as never,
          plainText: content,
          source: body.source === 'transcript' ? 'transcript' : 'manual',
          visibility: 'private',
          owner: user.id,
        },
        depth: 0,
        draft: false,
        overrideAccess: false,
        user,
      })
      return Response.json({ success: true, document })
    }

    return Response.json({ success: false, error: 'Unsupported workspace action.' }, { status: 400 })
  } catch {
    return Response.json({ success: false, error: 'That workspace change could not be saved.' }, { status: 400 })
  }
}

export async function PATCH(request: Request) {
  const user = await appAuth.currentUser()
  if (!user) return Response.json({ success: false, error: 'Sign in to update your notes.' }, { status: 401 })
  const body = await request.json() as Record<string, unknown>
  const payload = await getPayloadClient()

  try {
    if (body.action === 'saveNote' && validID(body.id)) {
      const title = text(body.title, 120) || 'Untitled page'
      const document = await payload.update({
        collection: 'notes',
        id: body.id,
        data: { title, plainText: text(body.content, 100000) },
        depth: 0,
        overrideAccess: false,
        user,
      })
      return Response.json({ success: true, document })
    }

    if (body.action === 'renameFolder' && validID(body.id)) {
      const name = text(body.name, 60)
      if (name.length < 1) return Response.json({ success: false, error: 'Enter a folder name.' }, { status: 400 })
      const document = await payload.update({
        collection: 'notebook-folders',
        id: body.id,
        data: { name },
        depth: 0,
        overrideAccess: false,
        user,
      })
      return Response.json({ success: true, document })
    }

    if (body.action === 'deleteFolder' && validID(body.id)) {
      // Unlink any notebooks inside this folder first so SQLite deletes cleanly
      const childNotebooks = await payload.find({
        collection: 'notebooks',
        where: { folder: { equals: body.id } },
        limit: 100,
        depth: 0,
        overrideAccess: false,
        user,
      })
      for (const nb of childNotebooks.docs) {
        await payload.update({
          collection: 'notebooks',
          id: nb.id,
          data: { folder: null },
          depth: 0,
          overrideAccess: false,
          user,
        })
      }
      const document = await payload.delete({
        collection: 'notebook-folders',
        id: body.id,
        depth: 0,
        overrideAccess: false,
        user,
      })
      return Response.json({ success: true, document })
    }

    if (body.action === 'renameNotebook' && validID(body.id)) {
      const title = text(body.title, 100)
      if (title.length < 1) return Response.json({ success: false, error: 'Enter a notebook title.' }, { status: 400 })
      const document = await payload.update({
        collection: 'notebooks',
        id: body.id,
        data: { title },
        depth: 0,
        overrideAccess: false,
        user,
      })
      return Response.json({ success: true, document })
    }

    if (body.action === 'deleteNotebook' && validID(body.id)) {
      const document = await payload.delete({
        collection: 'notebooks',
        id: body.id,
        depth: 0,
        overrideAccess: false,
        user,
      })
      return Response.json({ success: true, document })
    }

    if (body.action === 'moveNotebook' && validID(body.id)) {
      const document = await payload.update({
        collection: 'notebooks',
        id: body.id,
        data: { folder: validID(body.folder) ? (body.folder as never) : null },
        depth: 0,
        overrideAccess: false,
        user,
      })
      return Response.json({ success: true, document })
    }

    return Response.json({ success: false, error: 'Unsupported workspace action.' }, { status: 400 })
  } catch {
    return Response.json({ success: false, error: 'That workspace change could not be saved.' }, { status: 400 })
  }
}
