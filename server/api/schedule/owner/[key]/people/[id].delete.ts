// Take someone off the saved players list (their answers on events stay)
export default defineEventHandler(async (event) => {
  const key = getRouterParam(event, 'key')!
  const o = await getOwner(key)
  if (!o) throw createError({ statusCode: 404, statusMessage: 'Not found.' })
  o.people = o.people.filter(p => p.isHost || p.id !== getRouterParam(event, 'id'))
  await saveOwner(key, o)
  return { ok: true }
})
