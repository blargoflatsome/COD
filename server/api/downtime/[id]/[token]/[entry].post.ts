import type { ActionInput } from '#shared/downtime/actions'

// The second half of an action: fight or back out of a pit fight, or roll an allowed robbery
export default defineDowntimeHandler(async (d, event) => {
  const [id, token] = [getRouterParam(event, 'id'), getRouterParam(event, 'token')]
  await d.finish(id, token, getRouterParam(event, 'entry'), await readBody<ActionInput>(event) ?? {})
  return await d.view(id, token)
})
