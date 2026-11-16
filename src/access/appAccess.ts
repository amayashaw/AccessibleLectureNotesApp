import type { Access, CollectionBeforeValidateHook, Where } from 'payload'

const isAppUser = (user: { collection?: string } | null | undefined) =>
  user?.collection === 'users'

export const ownDocuments: Access = ({ req }) => {
  if (!isAppUser(req.user)) return false
  return { owner: { equals: req.user!.id } }
}

export const ownOrSharedDocuments: Access = ({ req }) => {
  if (!isAppUser(req.user)) {
    const sharedOnly: Where = { visibility: { equals: 'community' } }
    return sharedOnly
  }
  const ownedOrShared: Where = {
    or: [
      { owner: { equals: req.user!.id } },
      { visibility: { equals: 'community' } },
    ],
  }
  return ownedOrShared
}

export const appUsersOnly: Access = ({ req }) => isAppUser(req.user)

export const setOwner: CollectionBeforeValidateHook = ({ data, operation, req }) => {
  if (operation === 'create' && isAppUser(req.user)) {
    return { ...data, owner: req.user!.id }
  }
  return data
}
