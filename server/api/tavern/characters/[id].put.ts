import type { CharacterInput } from '#shared/characters/roster'

// Change a character: any of { campaign, link, character: { name, con, … } }
export default defineRosterHandler(async (r, event) =>
  await r.edit(getRouterParam(event, 'id') ?? '', await readBody<CharacterInput>(event) ?? {}))
