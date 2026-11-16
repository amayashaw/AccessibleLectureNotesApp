import type { CollectionConfig } from 'payload'
import { appUsersOnly, ownDocuments, setOwner } from '@/access/appAccess'

export const NotebookFolders: CollectionConfig = {
  slug: 'notebook-folders',
  admin: { group: 'Student workspace', useAsTitle: 'name' },
  access: {
    create: appUsersOnly,
    delete: ownDocuments,
    read: ownDocuments,
    update: ownDocuments,
  },
  hooks: { beforeValidate: [setOwner] },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      access: { create: () => false, update: () => false },
    },
  ],
}
