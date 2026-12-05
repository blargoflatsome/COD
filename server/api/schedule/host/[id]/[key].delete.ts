// Delete the event and everyone's answers
export default defineEventHandler(async (event) => {
  const ev = await requireHost(event)
  await deleteEvent(ev.id)
  const owner = ev.ownerKey ? await getOwner(ev.ownerKey) : null
  if (owner) {
    owner.events = owner.events.filter(e => e.id !== ev.id)
    await saveOwner(ev.ownerKey!, owner)
  }
  return { ok: true }
})
