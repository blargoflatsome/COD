// Make a new event: { title, names[], hostName, ntfyTopic, startMonth, ownerKey }
export default defineEventHandler(async (event) => {
  const body = await readBody(event) ?? {}
  const names = [...new Set((Array.isArray(body.names) ? body.names : []).map(cleanName).filter(Boolean))].slice(0, 30) as string[]
  if (!names.length) throw createError({ statusCode: 400, statusMessage: 'Add at least one player.' })
  const startMonth = /^\d{4}-\d{2}$/.test(body.startMonth ?? '') ? body.startMonth : new Date().toISOString().slice(0, 7)
  const hostName = cleanName(body.hostName) || 'DM'
  const ev: ScheduleEvent = {
    id: newId(9),
    hostKey: newId(18),
    title: String(body.title ?? '').trim().slice(0, 80) || 'D&D Session',
    months: monthsFrom(startMonth),
    ntfyTopic: cleanTopic(body.ntfyTopic),
    createdAt: new Date().toISOString(),
    people: [
      { name: hostName, token: newId(), isHost: true },
      ...names.map(name => ({ name, token: newId() })),
    ],
  }
  // No list for a missing or wrong key: the event still works by its links
  await changeOwner(body.ownerKey, (owner) => {
    ev.ownerKey = body.ownerKey
    for (const p of ev.people) p.rosterId = rosterPerson(owner, p.name, p.isHost).id
    owner.events.unshift({ id: ev.id, hostKey: ev.hostKey, title: ev.title, createdAt: ev.createdAt })
  })
  await saveEvent(ev)
  setResponseStatus(event, 201)
  return { id: ev.id, hostKey: ev.hostKey, title: ev.title, createdAt: ev.createdAt }
})
