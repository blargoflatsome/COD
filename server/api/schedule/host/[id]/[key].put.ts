// Change the event's name or alert topic
export default defineEventHandler(async (event) => {
  const ev = await requireHost(event)
  const body = await readBody(event) ?? {}
  if (body.title !== undefined) ev.title = String(body.title).trim().slice(0, 80) || ev.title
  if (body.ntfyTopic !== undefined) ev.ntfyTopic = cleanTopic(body.ntfyTopic)
  await saveEvent(ev)
  return hostView(ev)
})
