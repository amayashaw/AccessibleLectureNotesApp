import type { CollectionConfig } from 'payload'
import { appUsersOnly, ownDocuments, setOwner } from '@/access/appAccess'

export const Recordings: CollectionConfig = {
  slug: 'recordings',
  admin: { group: 'Student workspace', useAsTitle: 'title' },
  access: {
    create: appUsersOnly,
    delete: ownDocuments,
    read: ownDocuments,
    update: ownDocuments,
  },
  hooks: { beforeValidate: [setOwner] },
  upload: {
    staticDir: 'recordings',
    mimeTypes: ['audio/*'],
    modifyResponseHeaders: ({ headers }) => {
      headers.set('Cache-Control', 'private, no-store')
      return headers
    },
  },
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
    { name: 'note', type: 'relationship', relationTo: 'notes' },
    { name: 'transcript', type: 'textarea' },
    { name: 'segments', type: 'json' },
    {
      name: 'transcriptionStatus',
      type: 'select',
      defaultValue: 'ready',
      options: ['queued', 'processing', 'ready', 'needs-review', 'failed'],
    },
    { name: 'durationSeconds', type: 'number', min: 0 },
  ],
}
