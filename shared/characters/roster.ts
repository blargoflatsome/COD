// The DM's saved characters: every player character, with their whole D&D Beyond sheet if they have one.
// Each character has its own storage key, and their look another, so a refresh, an edit and a player's
// new look landing at the same moment can't overwrite each other.
import { SheetError, sheetId, type Sheet, type SheetSkill } from '../dndbeyond/sheet'
import { cleanAvatar, type Avatar } from '../tavern/avatar'
import { cleanCharacter, type Character } from '../tavern/character'
import { fromSheet } from '../tavern/fromSheet'
import { changesBetween } from './changes'

export interface SavedCharacter {
  /** What the tavern games use. Setups point at its id. */
  character: Character
  /** A campaign's slug (content/journal/campaigns), or null for one that hasn't been given one. */
  campaign: string | null
  /** The last sheet that could be read. Its id is the D&D Beyond link. Null for a character made by hand. */
  sheet: Sheet | null
  /** When `sheet` was read. */
  sheetAt: string | null
  /** What the last refresh changed; null if there hasn't been one. */
  changes: string[] | null
  /** Why the last refresh failed; null if it worked. */
  error: string | null
  addedAt: string
}

/** What the DM can send. On an edit, anything left out stays as it is. */
export interface CharacterInput {
  campaign?: unknown
  /** A D&D Beyond link; empty takes the sheet off. */
  link?: unknown
  character?: unknown
}

/** The parts of Nitro's storage this uses. */
export interface RosterStorage {
  getItem: (key: string) => Promise<unknown>
  setItem: (key: string, value: object | boolean) => Promise<void>
  removeItem: (key: string) => Promise<void>
  getKeys: (base: string) => Promise<string[]>
}
type ReadSheet = (id: number) => Promise<Sheet>

export const MAX_CHARACTERS = 30

/** The page for a character on D&D Beyond. */
export const sheetLink = (sheet: Sheet) => `https://www.dndbeyond.com/characters/${sheet.id}`

/** The group for characters in no campaign, or one that's gone. */
export const NO_CAMPAIGN = 'none'

/** The characters under each campaign that has any. Ones in no campaign, or one that's gone, come first so they get noticed. */
export const groupByCampaign = (characters: SavedCharacter[], campaigns: { label: string, value: string }[]) => [
  { slug: NO_CAMPAIGN, name: 'No campaign yet', characters: characters.filter(c => !campaigns.some(i => i.value === c.campaign)) },
  ...campaigns.map(i => ({ slug: i.value, name: i.label, characters: characters.filter(c => c.campaign === i.value) })),
].filter(g => g.characters.length)

/** The lowest bonus that counts as being good at a skill. */
const BEST_SKILL_MIN = 4

/** The skills a character has +4 or more in, and more than everyone else in `group`, best first. Null if nobody else has a sheet to compare with. */
export function bestSkills(saved: SavedCharacter, group: SavedCharacter[]): { skill: SheetSkill, bonus: number }[] | null {
  const others = group.flatMap(c => c.sheet && c.character.id !== saved.character.id ? [c.sheet] : [])
  if (!saved.sheet || !others.length) return null
  return (Object.entries(saved.sheet.skills) as [SheetSkill, Sheet['skills'][SheetSkill]][])
    .filter(([skill, { bonus }]) => bonus >= BEST_SKILL_MIN && others.every(o => bonus > o.skills[skill].bonus))
    .map(([skill, { bonus }]) => ({ skill, bonus }))
    .sort((a, b) => b.bonus - a.bonus)
}

const cleanCampaign = (v: unknown) => typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : null
const now = () => new Date().toISOString()

/** The character with a newly read sheet: its numbers win, the id, name and look stay. */
export function withSheet(saved: SavedCharacter, sheet: Sheet): SavedCharacter {
  const character = fromSheet(sheet, saved.character.id, saved.character) ?? saved.character
  // A different sheet has nothing to compare with except the tavern numbers
  const before = { character: saved.character, sheet: saved.sheet?.id === sheet.id ? saved.sheet : null }
  return { ...saved, character, sheet, sheetAt: now(), changes: changesBetween(before, { character, sheet }), error: null }
}

/** Reads and saves characters in `storage`. `readSheet` fetches a sheet, or throws a SheetError. */
export function createRoster(storage: RosterStorage, readSheet: ReadSheet) {
  const save = (c: SavedCharacter) => storage.setItem(`character:${c.character.id}`, c)
  const saveLook = (id: string, look: Avatar) => storage.setItem(`look:${id}`, look)

  async function find(id: string): Promise<SavedCharacter | null> {
    if (!/^[\w-]{1,40}$/.test(id)) return null
    const [saved, look] = await Promise.all([storage.getItem(`character:${id}`) as Promise<SavedCharacter | null>, storage.getItem(`look:${id}`)])
    const character = saved && cleanCharacter({ ...saved.character, avatar: look ?? saved.character?.avatar }, id)
    return character ? { ...saved, character } : null
  }

  async function need(id: string) {
    const saved = await find(id)
    if (!saved) throw new SheetError('That character isn\'t saved any more.', 404)
    return saved
  }

  /**
   * Before this list there was one saved `party`. Copies it in once, keeping ids, looks and order.
   * The old key is left alone: deploy previews share the live site's storage, and the live site may
   * still be using it.
   */
  async function moveOldParty() {
    if (await storage.getItem('party-moved')) return
    const party = await storage.getItem('party')
    if (!Array.isArray(party)) return
    await Promise.all(party.map(async (old, i) => {
      const id = String(old?.id ?? '')
      const character = cleanCharacter(old, id)
      if (!character || await storage.getItem(`character:${id}`)) return
      await saveLook(id, character.avatar)
      await save({ character, campaign: null, sheet: null, sheetAt: null, changes: null, error: null, addedAt: new Date(i).toISOString() })
    }))
    await storage.setItem('party-moved', true)
  }

  /** Every character, oldest first. */
  async function list(): Promise<SavedCharacter[]> {
    await moveOldParty()
    const keys = await storage.getKeys('character')
    const all = await Promise.all(keys.map(k => find(k.split(':').pop()!)))
    return all.filter((c): c is SavedCharacter => !!c)
      .sort((a, b) => a.addedAt.localeCompare(b.addedAt) || a.character.id.localeCompare(b.character.id))
  }

  /** Reads the sheet at a link, unless another character already has it. */
  async function sheetAt(link: string, others: SavedCharacter[]) {
    const id = sheetId(link)
    if (!id) throw new SheetError('Paste a link like dndbeyond.com/characters/12345678.', 400)
    const owner = others.find(c => c.sheet?.id === id)
    if (owner) throw new SheetError(`${owner.character.name} already has that sheet.`, 409)
    return await readSheet(id)
  }

  /** A new character, from a D&D Beyond link or typed by hand. */
  async function add(id: string, input: CharacterInput): Promise<SavedCharacter> {
    const others = await list()
    if (others.length >= MAX_CHARACTERS) throw new SheetError(`That's the most there's room for (${MAX_CHARACTERS}). Remove someone first.`, 409)
    const link = String(input.link ?? '').trim()
    const sheet = link ? await sheetAt(link, others) : null
    const character = sheet ? fromSheet(sheet, id) : cleanCharacter(input.character, id)
    if (!character) throw new SheetError('Give this character a name.', 400)
    const saved: SavedCharacter = { character, campaign: cleanCampaign(input.campaign), sheet, sheetAt: sheet && now(), changes: null, error: null, addedAt: now() }
    await saveLook(id, character.avatar)
    await save(saved)
    return saved
  }

  /** Changes only what was sent: the campaign, the link, or some of the numbers. */
  async function edit(id: string, input: CharacterInput): Promise<SavedCharacter> {
    const link = typeof input.link === 'string' ? input.link.trim() : null
    let sheet: Sheet | null = null
    if (link) {
      const all = await list()
      const mine = all.find(c => c.character.id === id)
      if (!mine?.sheet || sheetId(link) !== mine.sheet.id) sheet = await sheetAt(link, all.filter(c => c !== mine))
    }
    // Read after the wait for D&D Beyond, so nothing saved meanwhile is lost
    let saved = await need(id)
    if (input.campaign !== undefined) saved.campaign = cleanCampaign(input.campaign)
    if (input.character && typeof input.character === 'object') {
      const character = cleanCharacter({ ...saved.character, ...input.character }, id)
      if (!character) throw new SheetError('Give this character a name.', 400)
      saved.character = character
      if ('avatar' in input.character) await saveLook(id, character.avatar)
    }
    if (link === '') saved = { ...saved, sheet: null, sheetAt: null, changes: null, error: null }
    if (sheet) saved = withSheet(saved, sheet)
    await save(saved)
    return saved
  }

  /** Reads the character's sheet again. If that fails they keep their numbers, marked with the reason. */
  async function refresh(id: string): Promise<SavedCharacter> {
    const before = await need(id)
    if (!before.sheet) throw new SheetError('This character has no D&D Beyond link.', 400)
    const result = await readSheet(before.sheet.id).catch((e: unknown) => {
      if (e instanceof SheetError) return e
      throw e
    })
    // Removed or edited while D&D Beyond was answering: work from what's saved now
    const saved = await need(id)
    if (saved.sheet?.id !== before.sheet.id) return saved
    const next = result instanceof SheetError ? { ...saved, error: result.message } : withSheet(saved, result)
    await save(next)
    return next
  }

  async function remove(id: string) {
    await need(id)
    await storage.removeItem(`character:${id}`)
    await storage.removeItem(`look:${id}`)
  }

  /** Saves looks by character id, skipping anyone who isn't saved. */
  async function saveLooks(looks: Record<string, unknown>) {
    const all = await list()
    await Promise.all(all.filter(c => Object.hasOwn(looks, c.character.id))
      .map(({ character: c }) => saveLook(c.id, cleanAvatar(looks[c.id], c.name))))
  }

  return { list, add, edit, refresh, remove, saveLooks }
}
