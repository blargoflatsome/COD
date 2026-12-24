import type { TrackerRequest } from '#shared/dm/drugStore'

// Change it: { rev, action }. Answers with the whole tracker.
export default defineDrugHandler(async (d, campaign, event) => await d.change(campaign, await readBody<TrackerRequest>(event) ?? {}))
