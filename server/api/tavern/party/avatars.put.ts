import { cleanAvatar } from '#shared/tavern/avatar'

// Save looks players picked when they joined back onto the party: { [partyId]: avatar }
// (Tavern Games spec "Avatars": a player keeps their look in every game)
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody(event)
  const looks = body && typeof body === 'object' ? body as Record<string, unknown> : {}
  const party = await getParty()
  for (const c of party) {
    if (Object.hasOwn(looks, c.id)) c.avatar = cleanAvatar(looks[c.id], c.name)
  }
  await saveParty(party)
  return party
})
