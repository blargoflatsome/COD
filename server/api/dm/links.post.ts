// A new code for one character: { person }. Answers with everyone's.
export default defineDmHandler(async event => await renewCode((await readBody<{ person?: unknown }>(event))?.person))
