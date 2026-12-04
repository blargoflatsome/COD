// Remove a player: their link stops working and their answers are deleted
export default defineEventHandler(async (event) => {
  const ev = await requireHost(event)
  const token = getRouterParam(event, 'token')
  const p = ev.people.find(x => x.token === token)
  if (!p || p.isHost) throw createError({ statusCode: 400, statusMessage: 'Can\'t remove that person.' })
  ev.people = ev.people.filter(x => x.token !== token)
  await saveEvent(ev)
  await deleteResponse(ev.id, p.token)
  return hostView(ev)
})
