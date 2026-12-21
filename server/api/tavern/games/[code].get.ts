// The DM's key to a live room, for whichever device the DM is signed in on
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const code = getRouterParam(event, 'code')?.toUpperCase()
  const game = (await getGames()).find(g => g.code === code)
  if (!game) throw createError({ statusCode: 404, statusMessage: 'That game isn\'t running.' })
  return game
})
