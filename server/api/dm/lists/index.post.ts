// Add one. Answers with all of them.
export default defineListsHandler(async (lists, event) => await lists.add(await readBody<Record<string, unknown>>(event) ?? {}))
