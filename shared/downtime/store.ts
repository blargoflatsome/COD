// Where downtimes are kept. The DM writes the downtime itself; every action is its own key in the
// character's log, so two saves at the same moment can't overwrite each other. Logs outlive the
// downtime, since training and strikes carry over.
import type { DowntimeSummary } from '../characters/links'
import type { RosterStorage, SavedCharacter } from '../characters/roster'
import type { Dice } from '../tavern/dice'
import { answerRequest, daysLeft, daysUsed, finishAction, forPlayer, goldOf, MAX_DAYS, projects, strikes, takeAction, undoBlocked, type ActionInput, type AnswerInput, type Downtime, type Entry, type Progress } from './actions'
import { DowntimeError } from './rules'
import type { Sheet } from '../dndbeyond/sheet'

export interface DowntimeInput { title?: unknown, place?: unknown, campaign?: unknown, days?: unknown, gamblingIsCrime?: unknown, open?: unknown }

/** One character's side of a downtime. */
export interface PlayerSide { left: number, entries: Entry[], projects: Progress[], strikes: { place: string, count: number }[] }
export interface PlayerView extends PlayerSide {
  title: string
  place: string
  days: number
  open: boolean
  gamblingIsCrime: boolean
  name: string
  /** What they can spend. Below 0 is a debt. */
  gold: number
  sheet: Sheet | null
}
export interface DmView extends Omit<Downtime, 'players'> {
  players: (PlayerSide & { token: string, characterId: string, name: string, needsSheet: boolean })[]
}

const idOk = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{1,40}$/.test(v)
const line = (v: unknown) => typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, 60) : ''
const byTime = (a: Entry, b: Entry) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id)

interface Tools {
  storage: RosterStorage
  characters: () => Promise<SavedCharacter[]>
  newId: () => string
  dice: Dice
  now: () => string
}

export function createDowntimes({ storage, characters, newId, dice, now }: Tools) {
  const logKey = (e: Pick<Entry, 'characterId' | 'id'>) => `downtime-log:${e.characterId}:${e.id}`
  const save = (d: Downtime) => storage.setItem(`downtime:${d.id}`, d)

  async function all<T>(base: string): Promise<T[]> {
    const keys = await storage.getKeys(base)
    return (await Promise.all(keys.map(k => storage.getItem(k) as Promise<T | null>))).filter(v => v !== null)
  }
  const logOf = async (characterId: string) => (await all<Entry>(`downtime-log:${characterId}`)).sort(byTime)

  async function find(id: unknown): Promise<Downtime> {
    const d = idOk(id) ? await storage.getItem(`downtime:${id}`) as Downtime | null : null
    if (!d) throw new DowntimeError('That downtime isn\'t there any more.', 404)
    return d
  }

  /** The downtime with the DM's changes checked, and links for anyone new in the campaign. */
  async function clean(d: Downtime, input: DowntimeInput): Promise<Downtime> {
    const next = { ...d }
    if (input.title !== undefined) next.title = line(input.title)
    if (input.place !== undefined) next.place = line(input.place)
    if (input.days !== undefined) next.days = Number(input.days)
    if (input.gamblingIsCrime !== undefined) next.gamblingIsCrime = input.gamblingIsCrime === true
    if (input.open !== undefined) next.open = input.open === true
    if (!next.title) throw new DowntimeError('Give this downtime a title.')
    if (!next.place) throw new DowntimeError('Say where they are.')
    if (!Number.isInteger(next.days) || next.days < 1 || next.days > MAX_DAYS) throw new DowntimeError(`Time is 1 to ${MAX_DAYS} days.`)
    const party = (await characters()).filter(c => c.campaign === next.campaign)
    next.players = [...d.players, ...party.filter(c => !d.players.some(p => p.characterId === c.character.id)).map(c => ({ token: newId(), characterId: c.character.id }))]
    if (!next.players.length) throw new DowntimeError('Nobody is in that campaign yet. Add them on the Characters page.')
    return next
  }

  const side = (d: Downtime, log: Entry[]): PlayerSide => ({
    left: daysLeft(d, log),
    entries: log.filter(e => e.downtimeId === d.id).reverse(),
    projects: projects(log).filter(p => !p.finished),
    strikes: strikes(log),
  })

  /** Every downtime with everyone's actions, newest first. For the DM. */
  async function list(): Promise<DmView[]> {
    const [downtimes, saved, entries] = await Promise.all([all<Downtime>('downtime'), characters(), all<Entry>('downtime-log')])
    entries.sort(byTime)
    return downtimes.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(d => ({
      ...d,
      players: d.players.flatMap((p) => {
        const c = saved.find(c => c.character.id === p.characterId)
        return c ? [{ ...p, ...side(d, entries.filter(e => e.characterId === p.characterId)), name: c.character.name, needsSheet: !c.sheet?.attacks }] : []
      }),
    }))
  }

  async function open(input: DowntimeInput) {
    const campaign = idOk(input.campaign) ? input.campaign : ''
    if (!campaign) throw new DowntimeError('Pick a campaign.')
    const d = await clean({ id: newId(), title: '', place: '', campaign, days: 0, gamblingIsCrime: false, open: true, createdAt: now(), players: [] }, input)
    await save(d)
    return d
  }
  const edit = async (id: unknown, input: DowntimeInput) => save(await clean(await find(id), input))

  /** Only one nobody has used, because training and strikes are counted from its actions. */
  async function remove(id: unknown) {
    const d = await find(id)
    if ((await all<Entry>('downtime-log')).some(e => e.downtimeId === d.id)) throw new DowntimeError('Someone has already done something in this one. Close it instead.', 409)
    await storage.removeItem(`downtime:${d.id}`)
  }

  async function findEntry(id: unknown, characterId: unknown, entryId: unknown) {
    const d = await find(id)
    const log = idOk(characterId) ? await logOf(characterId) : []
    const entry = log.find(e => e.id === entryId && e.downtimeId === d.id)
    if (!entry) throw new DowntimeError('That action isn\'t there any more.', 404)
    return { d, log, entry }
  }
  async function answer(id: unknown, characterId: unknown, entryId: unknown, input: AnswerInput) {
    const { d, log, entry } = await findEntry(id, characterId, entryId)
    await storage.setItem(logKey(entry), answerRequest(entry, input, d, log))
  }
  async function undo(id: unknown, characterId: unknown, entryId: unknown) {
    const { log, entry } = await findEntry(id, characterId, entryId)
    const blocked = undoBlocked(entry, log)
    if (blocked) throw new DowntimeError(blocked, 409)
    await storage.removeItem(logKey(entry))
  }
  /** Takes one strike off a character at a place, oldest first. */
  async function removeStrike(characterId: unknown, place: unknown) {
    const log = idOk(characterId) ? await logOf(characterId) : []
    const entry = log.find(e => e.strike && !e.strike.removed && e.strike.place.toLowerCase() === String(place).toLowerCase())
    if (!entry?.strike) throw new DowntimeError('There\'s no strike to remove there.', 404)
    const count = entry.strike.count ?? 1
    await storage.setItem(logKey(entry), { ...entry, strike: count > 1 ? { ...entry.strike, count: count - 1 } : { ...entry.strike, removed: true } })
  }

  // ---- A player's link: only ever their own character ----

  /** A character's token in a downtime, or '' if they aren't in it. */
  async function tokenOf(id: unknown, characterId: string) {
    const d = await find(id).catch(() => null)
    return d?.players.find(p => p.characterId === characterId)?.token ?? ''
  }

  /** The downtimes a character is in, newest first. */
  async function listFor(characterId: string): Promise<DowntimeSummary[]> {
    const [downtimes, log] = await Promise.all([all<Downtime>('downtime'), logOf(characterId)])
    return downtimes.filter(d => d.players.some(p => p.characterId === characterId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(d => ({ id: d.id, title: d.title, place: d.place, open: d.open, days: d.days, left: daysLeft(d, log) }))
  }

  async function player(id: unknown, token: unknown) {
    const d = await find(id).catch(() => null)
    const p = d?.players.find(p => p.token === token)
    const saved = p && (await characters()).find(c => c.character.id === p.characterId)
    if (!d || !saved) throw new DowntimeError('This link isn\'t valid any more. Ask your DM for a new one.', 404)
    return { d, saved, characterId: saved.character.id, log: await logOf(saved.character.id) }
  }
  function needSheet(saved: SavedCharacter) {
    if (!saved.sheet) throw new DowntimeError('Your DM has to add your D&D Beyond sheet first.', 409)
    return saved.sheet
  }

  async function view(id: unknown, token: unknown): Promise<PlayerView> {
    const { d, saved, log } = await player(id, token)
    const mine = side(d, log)
    return {
      ...mine, entries: mine.entries.map(forPlayer),
      title: d.title, place: d.place, days: d.days, open: d.open, gamblingIsCrime: d.gamblingIsCrime, name: saved.character.name, sheet: saved.sheet,
      gold: saved.sheet ? goldOf(saved.sheet, saved.sheetAt, log) : 0,
    }
  }

  async function act(id: unknown, token: unknown, input: ActionInput) {
    const { d, saved, characterId, log } = await player(id, token)
    const sheet = needSheet(saved)
    const entry = takeAction(input, { downtime: d, characterId, sheet, log, gold: goldOf(sheet, saved.sheetAt, log), id: newId(), now: now(), dice })
    await storage.setItem(logKey(entry), entry)
    // Two taps at once both see the same time and gold left, so count again with whatever else was saved. Both may be
    // turned down, but keeping the earlier one could let both through: a save can land after its rival's check.
    const after = await logOf(characterId)
    const noTime = (entry.days || entry.hours) && daysUsed(after, d.id) > d.days
    // Only gambling may end in debt
    const noGold = entry.gp < 0 && entry.action !== 'gamble' && goldOf(sheet, saved.sheetAt, after) < 0
    if (noTime || noGold) {
      await storage.removeItem(logKey(entry))
      throw new DowntimeError('Something else was saved at the same moment, and there isn\'t enough time or gold for both. Check what you have left and try again.', 409)
    }
  }

  async function finish(id: unknown, token: unknown, entryId: unknown, input: ActionInput) {
    const { d, saved, log } = await player(id, token)
    const entry = log.find(e => e.id === entryId && e.downtimeId === d.id)
    if (!entry) throw new DowntimeError('That action isn\'t there any more.', 404)
    await storage.setItem(logKey(entry), { ...finishAction(entry, input, { downtime: d, sheet: needSheet(saved), dice }), paidAt: now() })
  }

  return { list, open, edit, remove, answer, undo, removeStrike, tokenOf, listFor, view, act, finish }
}
