import type { AnswerInput } from '#shared/downtime/actions'

// Answer a player's request: { answer, refuse, days }
export default defineDmDowntimeHandler(async (d, event) =>
  d.answer(getRouterParam(event, 'id'), getRouterParam(event, 'character'), getRouterParam(event, 'entry'), await readBody<AnswerInput>(event) ?? {}))
