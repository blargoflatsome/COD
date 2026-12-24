import { fetchSheet, sheetId, SheetError } from '#shared/dndbeyond/sheet'

// A public D&D Beyond character sheet, added up. DM only, so the site isn't an open door to D&D Beyond.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = sheetId(getRouterParam(event, 'id') ?? '')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'That isn\'t a D&D Beyond character.' })
  try {
    return await fetchSheet(id)
  }
  catch (e) {
    if (e instanceof SheetError) throw createError({ statusCode: e.status, statusMessage: e.message })
    // Something in the data wasn't where it used to be
    console.error(`D&D Beyond sheet ${id} couldn't be read`, e)
    throw createError({ statusCode: 502, statusMessage: 'D&D Beyond has changed its sheets, so the importer needs fixing.' })
  }
})
