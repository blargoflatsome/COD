import { newSetup } from '#shared/tavern/setup'

// A new setup for a game, with the whole party in it: { game }
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody(event) ?? {}
  const setup = newSetup(newId(9), await getParty(), body.game)
  await saveSetup(setup)
  setResponseStatus(event, 201)
  return setup
})
