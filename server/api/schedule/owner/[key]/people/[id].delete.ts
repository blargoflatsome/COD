// Take someone off the saved players list (their answers on events stay)
export default defineEventHandler(async (event) => {
  const done = await changeOwner(getRouterParam(event, 'key'), (o) => {
    o.people = o.people.filter(p => p.isHost || p.id !== getRouterParam(event, 'id'))
    return { ok: true }
  })
  if (!done) throw createError({ statusCode: 404, statusMessage: 'Not found.' })
  return done
})
