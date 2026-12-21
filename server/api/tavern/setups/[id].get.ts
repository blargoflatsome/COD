export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  return await requireSetup(getRouterParam(event, 'id'))
})
