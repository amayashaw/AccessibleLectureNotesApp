import type { CollectionBeforeValidateHook, CollectionConfig } from 'payload'
import { appUsersOnly, ownDocuments, setOwner } from '@/access/appAccess'

const ensureOwnedFolder: CollectionBeforeValidateHook = async ({ data, req }) => {
  if (!data?.folder || req.user?.collection !== 'users') return data
  const folderID = typeof data.folder === 'object' ? data.folder.id : data.folder
  await req.payload.findByID({
    collection: 'notebook-folders',
    id: folderID,
    overrideAccess: false,
    user: req.user,
  })
  return data
}

export const Notebooks: CollectionConfig = {
  slug: 'notebooks',
  admin: { group: 'Student workspace', useAsTitle: 'title' },
  access: {
    create: appUsersOnly,
    delete: ownDocuments,
    read: ownDocuments,
    update: ownDocuments,
  },
  hooks: { beforeValidate: [setOwner, ensureOwnedFolder] },
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      access: { create: () => false, update: () => false },
    },
    { name: 'course', type: 'relationship', relationTo: 'courses' },
    { name: 'folder', type: 'relationship', relationTo: 'notebook-folders' },
    { name: 'parentNotebook', type: 'relationship', relationTo: 'notebooks' },
    {
      name: 'layout',
      type: 'select',
      defaultValue: 'cards',
      options: ['cards', 'outline', 'cornell', 'canvas'],
    },
    { name: 'color', type: 'select', defaultValue: 'violet', options: ['violet', 'blue', 'mint', 'amber', 'rose'] },
  ],
}
