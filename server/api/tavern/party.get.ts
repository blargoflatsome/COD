// The DM's saved party
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  return await getParty()
})
