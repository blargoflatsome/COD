// The DM Screen's saved data (Netlify Blobs, .data/dmscreen in dev). Each tool keeps its own keys,
// starting with the tool's name. Everything here is for the DM only: every route needs requireAdmin.
import type { H3Event } from 'h3'
import { createDrugTracker } from '#shared/dm/drugStore'
import { DmError } from '#shared/dm/error'
import { createLists } from '#shared/dm/lists'
import { createOwnSpells } from '#shared/dm/ownSpells'

const drugTracker = () => createDrugTracker({
  storage: versionedStorage('dmscreen'),
  party: async campaign => (await roster().list())
    .filter(c => c.campaign === campaign)
    .map(({ character: { id, name } }) => ({ id, name })),
  newId,
})
const randomLists = () => createLists({ storage: versionedStorage('dmscreen'), newId })
const ownSpells = () => createOwnSpells({ storage: versionedStorage('dmscreen'), newId })

/** A DM-only route. The tools' own errors reach the page as messages. */
const defineDmHandler = <T>(run: (event: H3Event) => Promise<T>) => defineEventHandler(async (event) => {
  await requireAdmin(event)
  try {
    return await run(event)
  }
  catch (e) {
    if (e instanceof DmError) throw createError({ statusCode: e.status, statusMessage: e.message, message: e.message })
    throw e
  }
})

/** A DM-only drug tracker route. */
export const defineDrugHandler = <T>(run: (d: ReturnType<typeof drugTracker>, campaign: string, event: H3Event) => Promise<T>) =>
  defineDmHandler(event => run(drugTracker(), getRouterParam(event, 'campaign') ?? '', event))

/** A DM-only random lists route. */
export const defineListsHandler = <T>(run: (lists: ReturnType<typeof randomLists>, event: H3Event) => Promise<T>) =>
  defineDmHandler(event => run(randomLists(), event))

/** A DM-only route for the DM's own spells. */
export const defineSpellsHandler = <T>(run: (spells: ReturnType<typeof ownSpells>, event: H3Event) => Promise<T>) =>
  defineDmHandler(event => run(ownSpells(), event))
