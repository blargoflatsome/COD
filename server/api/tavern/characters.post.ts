import type { CharacterInput } from '#shared/characters/roster'

// Add a character: { campaign, link } from D&D Beyond, or { campaign, character } typed by hand
export default defineRosterHandler(async (r, event) => {
  const saved = await r.add(newId(), await readBody<CharacterInput>(event) ?? {})
  setResponseStatus(event, 201)
  return saved
})
