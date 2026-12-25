// Add one. Answers with all of them.
export default defineSpellsHandler(async (spells, event) => await spells.add(await readBody<Record<string, unknown>>(event) ?? {}))
