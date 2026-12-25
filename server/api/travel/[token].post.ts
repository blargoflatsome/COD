// A player says what they hope for: { hope }. Answers with their page as it is now.
export default definePlayerTravelHandler(async (t, token, event) => await t.sendHope(token, await readBody<{ hope?: unknown }>(event) ?? {}))
