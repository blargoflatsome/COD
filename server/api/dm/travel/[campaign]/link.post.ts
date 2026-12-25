// A new link for one character: { person }. Answers with the whole tracker.
export default defineTravelHandler(async (t, campaign, event) => await t.newLink(campaign, (await readBody<{ person?: unknown }>(event))?.person))
