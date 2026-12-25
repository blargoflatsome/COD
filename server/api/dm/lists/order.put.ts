// Put them in a new order: { ids }. Answers with all of them.
export default defineListsHandler(async (lists, event) => await lists.order((await readBody<{ ids?: unknown }>(event))?.ids))
