// Put them in a new order: { order: [{ id, group }] }. Answers with all of them.
export default defineListsHandler(async (lists, event) => await lists.order((await readBody<{ order?: unknown }>(event))?.order))
