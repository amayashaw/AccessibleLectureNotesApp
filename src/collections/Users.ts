import type { Access, CollectionConfig } from 'payload'

const ownProfile: Access = ({ req }) => {
  if (req.user?.collection !== 'users') return false
  return { id: { equals: req.user.id } }
}

export const Users: CollectionConfig = {
  slug: 'users',
  auth: {
    loginWithUsername: {
      allowEmailLogin: true,
      requireEmail: true,
      requireUsername: false,
    },
  },
  admin: {
    hidden: true,
    useAsTitle: 'name',
  },
  access: {
    create: () => true,
    delete: ownProfile,
    read: ownProfile,
    update: ownProfile,
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'organization', type: 'text' },
    {
      name: 'accessibilityPreferences',
      type: 'group',
      fields: [
        { name: 'reducedMotion', type: 'checkbox', defaultValue: false },
        { name: 'largerText', type: 'checkbox', defaultValue: false },
      ],
    },
  ],
}
