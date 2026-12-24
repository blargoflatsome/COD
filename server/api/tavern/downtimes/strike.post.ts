// Take one strike off a character: { character, place }
export default defineDmDowntimeHandler(async (d, event) => {
  const { character, place } = await readBody<{ character?: unknown, place?: unknown }>(event) ?? {}
  await d.removeStrike(character, place)
})
