// A player's own downtime page: only their character
export default defineDowntimeHandler(async (d, event) => await d.view(...await downtimePlayerOf(event)))
