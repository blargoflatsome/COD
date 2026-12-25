// Delete the event and everyone's answers
export default defineEventHandler(async (event) => {
  const ev = await requireHost(event)
  await deleteEvent(ev.id)
  await changeOwner(ev.ownerKey, (owner) => {
    owner.events = owner.events.filter(e => e.id !== ev.id)
  })
  return { ok: true }
})
