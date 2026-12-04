// Delete the event and everyone's answers
export default defineEventHandler(async (event) => {
  const ev = await requireHost(event)
  await deleteEvent(ev.id)
  return { ok: true }
})
