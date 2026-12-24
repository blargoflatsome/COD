import type { TavernGame } from '#shared/tavern/setup'

// Open a live room on the Cloudflare Worker from a saved setup: { setupId }
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody(event) ?? {}
  const setup = await requireSetup(body.setupId)
  const party = await getParty()
  const config = useRuntimeConfig(event)
  if (!config.tavernCreateSecret) throw createError({ statusCode: 500, statusMessage: 'NUXT_TAVERN_CREATE_SECRET isn\'t set.' })
  // Typed as a plain address, or TypeScript checks it against every route on this site and gives up
  const rooms: string = `${config.public.tavernUrl}/rooms`
  let room: { code: string, dmToken: string }
  try {
    room = await $fetch<{ code: string, dmToken: string }>(rooms, {
      method: 'POST',
      headers: { 'x-tavern-secret': config.tavernCreateSecret },
      body: {
        game: setup.game,
        title: setup.title,
        drink: setup.drink,
        characters: party.filter(c => setup.characterIds.includes(c.id)),
        npcs: setup.npcs.map(n => ({ ...n, bankAt: setup.bankAt[n.id], style: setup.style[n.id], wouldCheat: setup.wouldCheat[n.id] })),
        stake: setup.stake,
        prompts: setup.prompts,
      },
    })
  }
  catch (e) {
    const data = (e as { data?: { error?: string } }).data
    console.error('Tavern room failed to open', e)
    throw createError({ statusCode: 502, statusMessage: data?.error ?? 'The game server didn\'t answer. Try again.' })
  }
  const game: TavernGame = { code: room.code, setupId: setup.id, title: setup.title, startedAt: new Date().toISOString() }
  await addGame({ ...game, dmToken: room.dmToken })
  setResponseStatus(event, 201)
  return game
})
