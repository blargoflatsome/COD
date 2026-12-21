// Rooms opened in the last day (they close an hour after the last action)
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  return (await getGames()).map(({ dmToken: _, ...g }) => g)
})
