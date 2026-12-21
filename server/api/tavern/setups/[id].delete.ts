export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const setup = await requireSetup(getRouterParam(event, 'id'))
  await deleteSetup(setup.id)
  setResponseStatus(event, 204)
})
