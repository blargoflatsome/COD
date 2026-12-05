export default defineEventHandler(async (event) => {
  const ev = await requireHost(event)
  if (!ev.ntfyTopic) throw createError({ statusCode: 400, statusMessage: 'Set an alert topic first.' })
  await notify(ev.ntfyTopic, 'Test alert', `Alerts for "${ev.title}" are working.`)
  return { ok: true }
})
