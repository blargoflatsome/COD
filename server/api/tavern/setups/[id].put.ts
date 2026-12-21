import { cleanSetup } from '#shared/tavern/setup'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const old = await requireSetup(getRouterParam(event, 'id'))
  const setup = cleanSetup(await readBody(event), old.id, await getParty(), () => newId())
  await saveSetup(setup)
  return setup
})
