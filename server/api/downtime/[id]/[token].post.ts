import type { ActionInput } from '#shared/downtime/actions'

// A player takes an action. Answers with their page as it is now.
export default defineDowntimeHandler(async (d, event) => {
  const [id, token] = [getRouterParam(event, 'id'), getRouterParam(event, 'token')]
  await d.act(id, token, await readBody<ActionInput>(event) ?? {})
  return await d.view(id, token)
})
