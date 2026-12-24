import { asRecord } from '#shared/tavern/table'

// Save looks players picked when they joined back onto the party: { [partyId]: avatar }
// (Tavern Games spec "Avatars": a player keeps their look in every game)
export default defineRosterHandler(async (r, event) => {
  await r.saveLooks(asRecord(await readBody(event)))
  setResponseStatus(event, 204)
})
