// Players' short links. One code reaches one character: their page, their travels and their downtimes.
import type { H3Event } from 'h3'
import { cleanCode, CODE_LETTERS, createPlayerLinks, type PlayerHome } from '#shared/characters/links'
import { DmError } from '#shared/dm/error'

/** 8 random characters, each as likely as the others. */
function newCode() {
  let code = ''
  while (code.length < 8) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      // The last few byte values would make some letters likelier
      if (b < 256 - 256 % CODE_LETTERS.length) code += CODE_LETTERS[b % CODE_LETTERS.length]
    }
  }
  return cleanCode(code.slice(0, 8))
}

export const playerLinks = () => createPlayerLinks({ storage: versionedStorage('dmscreen'), newCode })

/** The travel token behind a link: a short code's character's, or the token itself from an older link. */
export async function travelTokenOf(event: H3Event): Promise<string> {
  const who = getRouterParam(event, 'token') ?? ''
  return cleanCode(who) ? await travelTracker().tokenOf(await playerLinks().characterOf(who)) : who
}

/** The same for a downtime: its id and the player's token. */
export async function downtimePlayerOf(event: H3Event): Promise<[id: string, token: string]> {
  const [id, who] = [getRouterParam(event, 'id') ?? '', getRouterParam(event, 'token') ?? '']
  return [id, cleanCode(who) ? await downtimes().tokenOf(id, await playerLinks().characterOf(who)) : who]
}

/** Everyone's code, by character id. */
export const allCodes = async () => await playerLinks().codesFor((await roster().list()).map(c => c.character.id))

/** A new code for one character. Their old code and older travel link stop working. */
export async function renewCode(id: unknown) {
  const saved = (await roster().list()).find(c => c.character.id === id)
  if (!saved) throw new DmError('That character isn\'t there any more.', 404)
  await playerLinks().renew(saved.character.id)
  await travelTracker().renewToken(saved.character.id)
  return await allCodes()
}

/** A player's page, from their code. */
export async function playerHome(code: unknown): Promise<PlayerHome> {
  const id = await playerLinks().characterOf(code)
  const saved = id && (await roster().list()).find(c => c.character.id === id)
  if (!saved) throw new DmError('That code isn\'t valid. Check it, or ask your DM for a new one.', 404)
  const [travel, list] = await Promise.all([
    saved.campaign ? travelTracker().viewOf(saved.campaign, id) : null,
    downtimes().listFor(id),
  ])
  return {
    name: saved.character.name,
    travel: travel && { stage: travel.stage, destination: travel.destination, hope: travel.hope },
    downtimes: list,
  }
}
