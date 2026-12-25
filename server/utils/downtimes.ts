// Downtimes (Netlify Blobs with the characters, .data/tavern in dev). The DM's routes need requireAdmin;
// a player's private link, /downtime/<id>/<code>, only reaches their own character.
import type { H3Event } from 'h3'
import { createDowntimes } from '#shared/downtime/store'
import { DowntimeError } from '#shared/downtime/rules'
import { cryptoDice } from '#shared/tavern/dice'

export const downtimes = () => createDowntimes({
  storage: useStorage('tavern'),
  characters: () => roster().list(),
  newId,
  dice: cryptoDice,
  now: () => new Date().toISOString(),
})
type Downtimes = ReturnType<typeof downtimes>

/** A player's route. The rules' own errors reach the page as messages. */
export const defineDowntimeHandler = <T>(run: (d: Downtimes, event: H3Event) => Promise<T>) => defineEventHandler(async (event) => {
  try {
    return await run(downtimes(), event)
  }
  catch (e) {
    if (e instanceof DowntimeError) throw createError({ statusCode: e.status, statusMessage: e.message, message: e.message })
    throw e
  }
})

/** The same, for the DM only. Always answers with the whole list, so the page stays current. */
export const defineDmDowntimeHandler = (run: (d: Downtimes, event: H3Event) => Promise<unknown>) => defineDowntimeHandler(async (d, event) => {
  await requireAdmin(event)
  await run(d, event)
  return await d.list()
})
