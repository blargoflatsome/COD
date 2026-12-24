import type { DowntimeInput } from '#shared/downtime/store'

// Open a downtime for a campaign: { campaign, title, place, days, gamblingIsCrime }
export default defineDmDowntimeHandler(async (d, event) => d.open(await readBody<DowntimeInput>(event) ?? {}))
