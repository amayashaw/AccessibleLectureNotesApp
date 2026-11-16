import type { CollectionConfig } from 'payload'
import { appUsersOnly, ownOrSharedDocuments, ownDocuments, setOwner } from '@/access/appAccess'

export const SharedResources: CollectionConfig = {
  slug: 'shared-resources',
  admin: { group: 'Community', useAsTitle: 'title' },
  access: {
    create: appUsersOnly,
    delete: ownDocuments,
    read: ownOrSharedDocuments,
    update: ownDocuments,
  },
  hooks: { beforeValidate: [setOwner] },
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
    { name: 'course', type: 'relationship', relationTo: 'courses', required: true },
    { name: 'note', type: 'relationship', relationTo: 'notes' },
    { name: 'videoURL', type: 'text' },
    { name: 'description', type: 'textarea' },
    { name: 'visibility', type: 'select', defaultValue: 'community', options: ['private', 'community'], required: true },
  ],
}
