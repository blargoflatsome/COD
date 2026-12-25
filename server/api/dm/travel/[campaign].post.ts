import type { TravelAction } from '#shared/dm/travel'
import type { TrackerRequest } from '#shared/dm/undoStore'

// Change it: { rev, action }. Answers with the whole tracker.
export default defineTravelHandler(async (t, campaign, event) => await t.change(campaign, await readBody<TrackerRequest<TravelAction>>(event) ?? {}))
