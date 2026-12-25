// Add events made before the list existed: { events: [{ id, hostKey }] }
export default defineEventHandler(async (event) => {
  const key = getRouterParam(event, 'key')!
  const saved = await getOwner(key)
  if (!saved) throw createError({ statusCode: 404, statusMessage: 'Not found.' })
  const list = (await readBody(event))?.events
  const found: Owner['events'] = []
  for (const e of (Array.isArray(list) ? list : []).slice(0, 50)) {
    if (saved.events.some(x => x.id === e?.id)) continue
    const ev = await getEvent(e?.id)
    if (!ev || ev.hostKey !== e.hostKey) continue
    if (!ev.ownerKey) {
      ev.ownerKey = key
      await saveEvent(ev)
    }
    found.push({ id: ev.id, hostKey: ev.hostKey, title: ev.title, createdAt: ev.createdAt })
  }
  await changeOwner(key, (o) => {
    o.events.push(...found.filter((e, i) => ![...o.events, ...found.slice(0, i)].some(x => x.id === e.id)))
    o.events.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  })
  return { ok: true }
})
