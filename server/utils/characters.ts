// The DM's saved characters (Netlify Blobs, .data/tavern in dev). Sheets are private: every route needs requireAdmin.
import type { H3Event } from 'h3'
import { createRoster } from '#shared/characters/roster'
import { fetchSheet, SheetError } from '#shared/dndbeyond/sheet'

export const roster = () => createRoster(useStorage('tavern'), async (id) => {
  try {
    return await fetchSheet(id)
  }
  catch (e) {
    if (e instanceof SheetError) throw e
    // Something in the data wasn't where it used to be
    console.error(`D&D Beyond sheet ${id} couldn't be read`, e)
    throw new SheetError('D&D Beyond has changed its sheets, so the importer needs fixing.', 502)
  }
})

/** The characters as the tavern games use them, without their sheets. */
export const getParty = async () => (await roster().list()).map(c => c.character)

/** A DM-only route that works on the characters. Their errors reach the page as messages. */
export const defineRosterHandler = <T>(run: (r: ReturnType<typeof roster>, event: H3Event) => Promise<T>) => defineEventHandler(async (event) => {
  await requireAdmin(event)
  try {
    return await run(roster(), event)
  }
  catch (e) {
    if (e instanceof SheetError) throw createError({ statusCode: e.status, statusMessage: e.message })
    throw e
  }
})
