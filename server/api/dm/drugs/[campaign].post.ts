import type { DrugAction } from '#shared/dm/drugs'
import type { TrackerRequest } from '#shared/dm/undoStore'

// Change it: { rev, action }. Answers with the whole tracker.
export default defineDrugHandler(async (d, campaign, event) => await d.change(campaign, await readBody<TrackerRequest<DrugAction>>(event) ?? {}))
