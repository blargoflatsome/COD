// Add events made before the list existed: { events: [{ id, hostKey }] }
export default defineEventHandler(async (event) => {
  const key = getRouterParam(event, 'key')!
  const o = await getOwner(key)
  if (!o) throw createError({ statusCode: 404, statusMessage: 'Not found.' })
  const list = (await readBody(event))?.events
  for (const e of (Array.isArray(list) ? list : []).slice(0, 50)) {
    if (o.events.some(x => x.id === e?.id)) continue
    const ev = await getEvent(e?.id)
    if (!ev || ev.hostKey !== e.hostKey) continue
    if (!ev.ownerKey) {
      ev.ownerKey = key
      await saveEvent(ev)
    }
    o.events.push({ id: ev.id, hostKey: ev.hostKey, title: ev.title, createdAt: ev.createdAt })
  }
  o.events.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  await saveOwner(key, o)
  return { ok: true }
})
