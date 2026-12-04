// Party Finder: shared server logic for the scheduler.
// No accounts. Access is by secret links:
//   host page   /schedule/host/<eventId>/<hostKey>
//   player page /schedule/p/<eventId>/<playerToken>
import type { H3Event } from 'h3'

export type DayState = 'free' | 'maybe'
export interface Person { name: string, token: string, isHost?: boolean }
export interface ScheduleEvent {
  id: string
  hostKey: string
  title: string
  months: string[]
  ntfyTopic: string
  createdAt: string
  people: Person[]
}
export interface ScheduleResponse { days: Record<string, DayState>, note: string, savedAt: string }

const store = () => useStorage('partyfinder')
const metaKey = (id: string) => `ev:${id}:meta`
const respPrefix = (id: string) => `ev:${id}:resp`
const respKey = (id: string, token: string) => `${respPrefix(id)}:${token}`

// Random, unguessable id (URL-safe), from the Web Crypto API
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
export const newId = (bytes = 12) => Array.from(crypto.getRandomValues(new Uint8Array(Math.ceil(bytes * 4 / 3))), b => ALPHABET[b & 63]).join('')
export const cleanName = (s: unknown) => String(s ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)
export const cleanTopic = (s: unknown) => String(s ?? '').trim().replace(/[^\w-]/g, '').slice(0, 64)

// The two months an event covers, as "YYYY-MM", starting with the month it was made in.
export function monthsFrom(ym: string) {
  const [y, m] = ym.split('-').map(Number) as [number, number]
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
  return [ym, next]
}

export function cleanDays(days: unknown, months: string[]) {
  const out: Record<string, DayState> = {}
  if (!days || typeof days !== 'object') return out
  for (const [date, val] of Object.entries(days as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (val !== 'free' && val !== 'maybe')) continue
    if (!months.includes(date.slice(0, 7))) continue
    out[date] = val
  }
  return out
}

export async function saveEvent(ev: ScheduleEvent) {
  await store().setItem(metaKey(ev.id), ev)
}

export async function getEvent(id: string | undefined) {
  if (!id || !/^[\w-]{6,40}$/.test(id)) return null
  return await store().getItem<ScheduleEvent>(metaKey(id))
}

export async function getResponses(id: string) {
  const s = store()
  const keys = await s.getKeys(respPrefix(id))
  const out: Record<string, ScheduleResponse> = {}
  for (const k of keys) {
    const r = await s.getItem<ScheduleResponse>(k)
    if (r) out[k.split(':').pop()!] = r
  }
  return out
}

export const getResponse = (id: string, token: string) => store().getItem<ScheduleResponse>(respKey(id, token))
export const saveResponse = (id: string, token: string, r: ScheduleResponse) => store().setItem(respKey(id, token), r)
export const deleteResponse = (id: string, token: string) => store().removeItem(respKey(id, token))

export async function deleteEvent(id: string) {
  const s = store()
  for (const k of await s.getKeys(`ev:${id}`)) await s.removeItem(k)
}

// Load an event for its host, or stop with a 404.
export async function requireHost(event: H3Event) {
  const ev = await getEvent(getRouterParam(event, 'id'))
  if (!ev || ev.hostKey !== getRouterParam(event, 'key'))
    throw createError({ statusCode: 404, statusMessage: 'Event not found.' })
  return ev
}

// Load an event and the person a player link belongs to, or stop with a 404.
export async function requirePlayer(event: H3Event) {
  const ev = await getEvent(getRouterParam(event, 'id'))
  const person = ev?.people.find(p => p.token === getRouterParam(event, 'token'))
  if (!ev || !person)
    throw createError({ statusCode: 404, statusMessage: 'This link isn\'t valid anymore. Ask your DM for a new one.' })
  return { ev, person }
}

// Everything the host page needs: the event plus each person's answers.
export async function hostView(ev: ScheduleEvent) {
  const responses = await getResponses(ev.id)
  const lastChangeAt = ev.people
    .filter(p => !p.isHost)
    .map(p => responses[p.token]?.savedAt)
    .filter(Boolean)
    .sort()
    .pop() ?? null
  return {
    id: ev.id,
    title: ev.title,
    months: ev.months,
    ntfyTopic: ev.ntfyTopic,
    createdAt: ev.createdAt,
    lastChangeAt,
    people: ev.people.map(p => ({
      name: p.name,
      token: p.token,
      isHost: !!p.isHost,
      days: responses[p.token]?.days ?? {},
      note: responses[p.token]?.note ?? '',
      savedAt: responses[p.token]?.savedAt ?? null,
    })),
  }
}

// Phone alert through the free ntfy app (https://ntfy.sh). Never includes links.
export async function notify(topic: string, title: string, message: string) {
  if (!topic) return
  try {
    // JSON publishing, so names with accents or emoji survive (headers can't carry them)
    await $fetch('https://ntfy.sh/', {
      method: 'POST',
      body: { topic, title, message, tags: ['game_die'] },
    })
  }
  catch (e) {
    console.error('ntfy alert failed', e)
  }
}
