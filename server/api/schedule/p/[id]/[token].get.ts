// A player's own page: only their name and days, never anyone else's
export default defineEventHandler(async (event) => {
  const { ev, person } = await requirePlayer(event)
  const r = await getResponse(ev.id, person.token)
  // Not answered yet: start them off with the days they gave last time
  let suggested: Record<string, DayState> = {}
  if (!r && ev.ownerKey && person.rosterId) {
    const past = (await getOwner(ev.ownerKey))?.people.find(p => p.id === person.rosterId)
    if (past) suggested = suggestDays(past, ev.months)
  }
  return {
    suggested,
    title: ev.title,
    months: ev.months,
    name: person.name,
    isHost: !!person.isHost,
    days: r?.days ?? {},
    note: r?.note ?? '',
    savedAt: r?.savedAt ?? null,
  }
})
