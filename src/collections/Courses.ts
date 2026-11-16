import type { CollectionConfig } from 'payload'
import { appUsersOnly } from '@/access/appAccess'

export const Courses: CollectionConfig = {
  slug: 'courses',
  admin: { group: 'Learning', useAsTitle: 'title' },
  access: {
    create: appUsersOnly,
    delete: () => false,
    read: () => true,
    update: () => false,
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'code', type: 'text', required: true, index: true },
    { name: 'organization', type: 'text', required: true, index: true },
    { name: 'term', type: 'text' },
  ],
}
