// Party Finder (the /schedule pages): date helpers, links and the events list kept on this device.

export type DayState = 'free' | 'maybe'
export interface SchedulePerson {
  name: string
  token: string
  isHost: boolean
  days: Record<string, DayState>
  note: string
  savedAt: string | null
}
export interface HostData {
  id: string
  title: string
  months: string[]
  ntfyTopic: string
  createdAt: string
  lastChangeAt: string | null
  people: SchedulePerson[]
}
export interface SavedEvent { id: string, hostKey: string, title: string, createdAt: string }

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const pad = (n: number) => String(n).padStart(2, '0')
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const thisMonth = () => ymd(new Date()).slice(0, 7)
export const todayStr = () => ymd(new Date())

export function parseDate(s: string) {
  const [y, m, d] = s.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d)
}

export function niceDate(s: string, long = false) {
  return parseDate(s).toLocaleDateString(undefined, long
    ? { weekday: 'long', month: 'long', day: 'numeric' }
    : { weekday: 'short', month: 'short', day: 'numeric' })
}

export function datesIn(ym: string) {
  const [y, m] = ym.split('-').map(Number) as [number, number]
  const n = new Date(y, m, 0).getDate()
  return Array.from({ length: n }, (_, i) => `${ym}-${pad(i + 1)}`)
}

export function timeAgo(iso: string | null) {
  if (!iso) return ''
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function randomTopic() {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  return 'cod-party-' + Array.from(bytes, b => (b % 36).toString(36)).join('')
}

export const playerLink = (id: string, token: string) => `${location.origin}/schedule/p/${id}/${token}`
export const hostLink = (id: string, key: string) => `${location.origin}/schedule/host/${id}/${key}`

// The server's error message, or a fallback
export function errorText(e: unknown) {
  const err = e as { data?: { statusMessage?: string, message?: string }, statusMessage?: string }
  return err?.data?.statusMessage || err?.data?.message || err?.statusMessage || 'Something went wrong.'
}

// Small wrapper so a blocked or private-mode localStorage never breaks the page
export const local = {
  get<T>(key: string, fallback: T): T {
    try {
      const v = localStorage.getItem(key)
      return v ? JSON.parse(v) as T : fallback
    }
    catch { return fallback }
  },
  set(key: string, value: unknown) {
    try { localStorage.setItem(key, JSON.stringify(value)) }
    catch { /* storage unavailable */ }
  },
}

export function useScheduleActions() {
  const toast = useToast()
  const say = (title: string, color: 'success' | 'error' | 'neutral' = 'neutral') => toast.add({ title, color, duration: 2500 })

  async function copy(text: string, message = 'Link copied') {
    try {
      await navigator.clipboard.writeText(text)
      say(message, 'success')
    }
    catch {
      window.prompt('Copy this link:', text)
    }
  }

  // Opens the phone's share sheet (Messages, Discord, etc.), or copies on desktop
  async function share(url: string, title: string) {
    if (navigator.share) {
      try {
        await navigator.share({ title, text: title, url })
        return
      }
      catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    await copy(url)
  }

  return { say, copy, share }
}
