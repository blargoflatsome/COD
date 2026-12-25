// Delete one. Answers with all of them.
export default defineSpellsHandler((spells, event) => spells.remove(getRouterParam(event, 'id')!))
