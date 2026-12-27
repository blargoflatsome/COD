// Add one. Answers with all of them.
export default defineLootHandler(async (own, event) => await own.add(await readBody<Record<string, unknown>>(event) ?? {}))
