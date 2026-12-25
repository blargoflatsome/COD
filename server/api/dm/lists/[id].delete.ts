// Delete one. Answers with all of them.
export default defineListsHandler((lists, event) => lists.remove(getRouterParam(event, 'id')!))
