import { beforeEach, expect, it, vi } from 'vitest'
import { fakeVersionedStorage } from '../../tests/fakeStorage'
import { changeOwner, rememberDays, rosterPerson, type Owner, type ScheduleEvent } from './schedule'

const key = 'an-owner-key-for-tests'
let storage = fakeVersionedStorage()
const saved = async () => (await storage.read(`owner:${key}`)).value as Owner

beforeEach(() => {
  storage = fakeVersionedStorage()
  // Nitro fills these in on the site
  vi.stubGlobal('versionedStorage', () => storage)
  vi.stubGlobal('createError', (e: { statusMessage: string }) => new Error(e.statusMessage))
})

it('keeps everyone\'s days, and a new event, when they save at the same moment', async () => {
  const names = ['Alex', 'Sam', 'Kit', 'Jo', 'Max']
  const people = (await changeOwner(key, o => names.map(name => ({ name, token: name, rosterId: rosterPerson(o, name).id }))))!
  const ev: ScheduleEvent = { id: 'event-1', hostKey: 'h', title: 'Game', months: ['2026-12'], ntfyTopic: '', createdAt: '', people, ownerKey: key }
  await Promise.all([
    ...people.map(p => rememberDays(ev, p, { days: { '2026-12-05': 'free' }, note: p.name, savedAt: 'now' })),
    changeOwner(key, (o) => { o.events.push({ id: 'event-2', hostKey: 'h', title: 'Next game', createdAt: '' }) }),
  ])
  const o = await saved()
  expect(o.people.map(p => [p.note, p.days])).toEqual(names.map(name => [name, { '2026-12-05': 'free' }]))
  expect(o.events.map(e => e.id)).toEqual(['event-2'])
})

it('says so when it can\'t save, instead of losing it quietly', async () => {
  vi.stubGlobal('versionedStorage', () => ({ ...storage, write: async () => false }))
  await expect(changeOwner(key, () => {})).rejects.toThrow('Try again')
})

it('a wrong key changes nothing', async () => {
  const change = vi.fn()
  expect(await changeOwner('short', change)).toBeNull()
  expect(await changeOwner(undefined, change)).toBeNull()
  expect(change).not.toHaveBeenCalled()
})
