export default defineRosterHandler(async (r, event) => {
  await r.remove(getRouterParam(event, 'id') ?? '')
  setResponseStatus(event, 204)
})
