// Add a player after the event was made
export default defineEventHandler(async (event) => {
  const ev = await requireHost(event)
  const name = cleanName((await readBody(event))?.name)
  if (!name) throw createError({ statusCode: 400, statusMessage: 'Name is required.' })
  if (ev.people.length >= 31) throw createError({ statusCode: 400, statusMessage: 'That\'s a lot of players.' })
  const owner = ev.ownerKey ? await getOwner(ev.ownerKey) : null
  ev.people.push({ name, token: newId(), rosterId: owner ? rosterPerson(owner, name).id : undefined })
  if (owner) await saveOwner(ev.ownerKey!, owner)
  await saveEvent(ev)
  return hostView(ev)
})
