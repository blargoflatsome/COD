// Change one: its fields and the `rev` the page was looking at. Answers with all of them.
export default defineSpellsHandler(async (spells, event) => await spells.save(getRouterParam(event, 'id')!, await readBody<Record<string, unknown>>(event) ?? {}))
