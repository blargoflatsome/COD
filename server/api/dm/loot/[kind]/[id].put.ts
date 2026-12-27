// Change one: its fields and the `rev` the page was looking at. Answers with all of them.
export default defineLootHandler(async (own, event) => await own.save(getRouterParam(event, 'id')!, await readBody<Record<string, unknown>>(event) ?? {}))
