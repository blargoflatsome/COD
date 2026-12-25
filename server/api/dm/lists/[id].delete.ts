// Delete a list or an empty group, whose id has its name in it. Answers with all of them.
export default defineListsHandler((lists, event) => lists.remove(getRouterParam(event, 'id', { decode: true })!))
