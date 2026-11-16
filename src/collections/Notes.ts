import type { CollectionBeforeValidateHook, CollectionConfig } from 'payload'
import { appUsersOnly, ownOrSharedDocuments, ownDocuments, setOwner } from '@/access/appAccess'

const ensureOwnedNotebook: CollectionBeforeValidateHook = async ({ data, req }) => {
  if (!data?.notebook || req.user?.collection !== 'users') return data
  const notebookID = typeof data.notebook === 'object' ? data.notebook.id : data.notebook
  await req.payload.findByID({
    collection: 'notebooks',
    id: notebookID,
    overrideAccess: false,
    user: req.user,
  })
  return data
}

export const Notes: CollectionConfig = {
  slug: 'notes',
  admin: { group: 'Student workspace', useAsTitle: 'title' },
  access: {
    create: appUsersOnly,
    delete: ownDocuments,
    read: ownOrSharedDocuments,
    update: ownDocuments,
  },
  hooks: { beforeValidate: [setOwner, ensureOwnedNotebook] },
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
    { name: 'notebook', type: 'relationship', relationTo: 'notebooks', required: true },
    { name: 'course', type: 'relationship', relationTo: 'courses' },
    { name: 'content', type: 'richText' },
    { name: 'plainText', type: 'textarea' },
    { name: 'source', type: 'select', defaultValue: 'manual', options: ['manual', 'transcript'] },
    {
      name: 'visibility',
      type: 'select',
      defaultValue: 'private',
      options: ['private', 'community'],
      required: true,
    },
  ],
}
