// Save a player's days, then alert the host
export default defineEventHandler(async (event) => {
  const { ev, person } = await requirePlayer(event)
  const body = await readBody(event) ?? {}
  const prev = await getResponse(ev.id, person.token)
  const r: ScheduleResponse = {
    days: cleanDays(body.days, ev.months),
    note: String(body.note ?? '').slice(0, 300),
    savedAt: new Date().toISOString(),
  }
  await saveResponse(ev.id, person.token, r)
  await rememberDays(ev, person, r)
  if (!person.isHost) {
    const vals = Object.values(r.days)
    const free = vals.filter(v => v === 'free').length
    const maybe = vals.length - free
    await notify(
      ev.ntfyTopic,
      `${person.name} ${prev ? 'updated' : 'added'} their days`,
      `${ev.title}: ${free} free day${free === 1 ? '' : 's'}${maybe ? `, ${maybe} maybe` : ''}.`,
    )
  }
  return { ok: true, savedAt: r.savedAt }
})
