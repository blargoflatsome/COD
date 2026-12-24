import type { DowntimeInput } from '#shared/downtime/store'

// Change, close or reopen a downtime. Anyone new in the campaign gets a link.
export default defineDmDowntimeHandler(async (d, event) => d.edit(getRouterParam(event, 'id'), await readBody<DowntimeInput>(event) ?? {}))
