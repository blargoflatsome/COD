import { cleanCharacter, type Character } from '#shared/tavern/character'
import { MAX_PARTY } from '#shared/tavern/setup'

// Save the whole party: [{ id?, name, con, … }]. Characters without a name are dropped.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody(event)
  const party = (Array.isArray(body) ? body : [])
    .map(c => cleanCharacter(c, typeof c?.id === 'string' && /^[\w-]{4,40}$/.test(c.id) ? c.id : newId()))
    .filter((c): c is Character => !!c)
    .slice(0, MAX_PARTY)
  await saveParty(party)
  return party
})
