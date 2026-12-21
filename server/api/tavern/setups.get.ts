// Every game setup, newest first
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  return await getSetups()
})
