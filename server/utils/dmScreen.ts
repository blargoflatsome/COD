// The DM Screen's saved data (Netlify Blobs, .data/dmscreen in dev). Each tool keeps its own keys,
// starting with the tool's name. Everything here is for the DM only: every route needs requireAdmin.
import type { H3Event } from 'h3'
import { DrugError } from '#shared/dm/drugs'
import { createDrugTracker } from '#shared/dm/drugStore'

const drugTracker = () => createDrugTracker({
  storage: versionedStorage('dmscreen'),
  party: async campaign => (await roster().list())
    .filter(c => c.campaign === campaign)
    .map(({ character: { id, name } }) => ({ id, name })),
  newId,
})

/** A DM-only drug tracker route. The rules' own errors reach the page as messages. */
export const defineDrugHandler = <T>(run: (d: ReturnType<typeof drugTracker>, campaign: string, event: H3Event) => Promise<T>) => defineEventHandler(async (event) => {
  await requireAdmin(event)
  try {
    return await run(drugTracker(), getRouterParam(event, 'campaign') ?? '', event)
  }
  catch (e) {
    if (e instanceof DrugError) throw createError({ statusCode: e.status, statusMessage: e.message, message: e.message })
    throw e
  }
})
