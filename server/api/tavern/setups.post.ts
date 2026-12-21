import { newSetup } from '#shared/tavern/setup'

// A new setup with the whole party, Ale and the standard prompts
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const setup = newSetup(newId(9), await getParty())
  await saveSetup(setup)
  setResponseStatus(event, 201)
  return setup
})
