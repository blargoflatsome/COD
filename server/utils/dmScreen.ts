// The DM Screen's saved data (Netlify Blobs, .data/dmscreen in dev). Each tool keeps its own keys,
// starting with the tool's name. Every route needs requireAdmin, except a player's own travel link.
import type { H3Event } from 'h3'
import { createDrugTracker } from '#shared/dm/drugStore'
import { DmError } from '#shared/dm/error'
import { createLists } from '#shared/dm/lists'
import { createOwnLoot, createOwnProfiles } from '#shared/dm/ownLoot'
import { createOwnSpells } from '#shared/dm/ownSpells'
import { createTravel } from '#shared/dm/travelStore'

/** The characters in a campaign. */
const partyOf = async (campaign: string) => (await roster().list()).filter(c => c.campaign === campaign)

const drugTracker = () => createDrugTracker({
  storage: versionedStorage('dmscreen'),
  party: async campaign => (await partyOf(campaign)).map(({ character: { id, name } }) => ({ id, name })),
  newId,
})
export const travelTracker = () => createTravel({
  storage: versionedStorage('dmscreen'),
  party: async campaign => (await partyOf(campaign)).map(({ character: { id, name }, sheet }) => ({
    id,
    name,
    skills: sheet && Object.fromEntries(Object.entries(sheet.skills).map(([skill, { bonus }]) => [skill, bonus])),
  })),
  newId,
  now: () => new Date().toISOString(),
})
const randomLists = () => createLists({ storage: versionedStorage('dmscreen'), newId })
const ownSpells = () => createOwnSpells({ storage: versionedStorage('dmscreen'), newId })
const ownLoot = () => createOwnLoot({ storage: versionedStorage('dmscreen'), newId })
const ownProfiles = () => createOwnProfiles({ storage: versionedStorage('dmscreen'), newId })

/** The tools' own errors reach the page as messages. */
export const defineToolHandler = <T>(run: (event: H3Event) => Promise<T>) => defineEventHandler(async (event) => {
  try {
    return await run(event)
  }
  catch (e) {
    if (e instanceof DmError) throw createError({ statusCode: e.status, statusMessage: e.message, message: e.message })
    throw e
  }
})

/** A DM-only route. */
export const defineDmHandler = <T>(run: (event: H3Event) => Promise<T>) => defineToolHandler(async (event) => {
  await requireAdmin(event)
  return await run(event)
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

interface OwnThings {
  all: () => Promise<object[]>
  add: (input: Record<string, unknown>) => Promise<object[]>
  save: (id: string, input: Record<string, unknown>) => Promise<object[]>
  remove: (id: string) => Promise<object[]>
}

/** A DM-only route for the DM's own loot: the items or the profiles. */
export const defineLootHandler = <T>(run: (own: OwnThings, event: H3Event) => Promise<T>) => defineDmHandler((event) => {
  const kind = getRouterParam(event, 'kind')
  if (kind !== 'items' && kind !== 'profiles') throw new DmError('There\'s nothing here.', 404)
  return run(kind === 'items' ? ownLoot() : ownProfiles(), event)
})

/** A DM-only travel tracker route. */
export const defineTravelHandler = <T>(run: (t: ReturnType<typeof travelTracker>, campaign: string, event: H3Event) => Promise<T>) =>
  defineDmHandler(event => run(travelTracker(), getRouterParam(event, 'campaign') ?? '', event))

/** A player's travel route. Their private link only reaches their own character. */
export const definePlayerTravelHandler = <T>(run: (t: ReturnType<typeof travelTracker>, token: string, event: H3Event) => Promise<T>) =>
  defineToolHandler(async event => await run(travelTracker(), await travelTokenOf(event), event))
