// Takes one game off the DM's list
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const code = getRouterParam(event, 'code')?.toUpperCase()
  if (!code || !/^[A-Z]{4}$/.test(code)) throw createError({ statusCode: 404, statusMessage: 'That game isn\'t on the list.' })
  await clearGames(code)
  setResponseStatus(event, 204)
})
