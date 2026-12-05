// The DM's events (newest first) and the people they've invited before
export default defineEventHandler(async (event) => {
  const key = getRouterParam(event, 'key')
  const o = await getOwner(key)
  if (!o) throw createError({ statusCode: 404, statusMessage: 'Not found.' })
  const events = []
  for (const e of o.events) {
    const ev = await getEvent(e.id)
    if (!ev || ev.hostKey !== e.hostKey) continue // deleted
    const responses = await getResponses(ev.id)
    const players = ev.people.filter(p => !p.isHost)
    events.push({
      id: ev.id,
      hostKey: ev.hostKey,
      title: ev.title,
      createdAt: ev.createdAt,
      months: ev.months,
      players: players.length,
      answered: players.filter(p => responses[p.token]).length,
    })
  }
  return {
    events,
    people: o.people.map(p => ({ id: p.id, name: p.name, isHost: !!p.isHost, savedAt: p.savedAt })),
  }
})
