import type { CollectionConfig } from 'payload'
import { appUsersOnly, ownOrSharedDocuments, ownDocuments, setOwner } from '@/access/appAccess'

export const CourseFiles: CollectionConfig = {
  slug: 'course-files',
  admin: { group: 'Student workspace', useAsTitle: 'title' },
  access: {
    create: appUsersOnly,
    delete: ownDocuments,
    read: ownOrSharedDocuments,
    update: ownDocuments,
  },
  hooks: { beforeValidate: [setOwner] },
  upload: {
    mimeTypes: ['application/pdf', 'image/*', 'text/*', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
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
    {
      name: 'visibility',
      type: 'select',
      defaultValue: 'private',
      options: ['private', 'community'],
      required: true,
    },
  ],
}
