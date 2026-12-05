// A player's own page: only their name and days, never anyone else's
export default defineEventHandler(async (event) => {
  const { ev, person } = await requirePlayer(event)
  const r = await getResponse(ev.id, person.token)
  return {
    title: ev.title,
    months: ev.months,
    name: person.name,
    isHost: !!person.isHost,
    days: r?.days ?? {},
    note: r?.note ?? '',
    savedAt: r?.savedAt ?? null,
  }
})
