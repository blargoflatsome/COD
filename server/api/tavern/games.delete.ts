// Clears the DM's list of games
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  await clearGames()
  setResponseStatus(event, 204)
})
