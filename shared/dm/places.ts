// The places every campaign's Shadow Walk tracker shares. A step is saved as what it changed, not as the whole list,
// so saving or undoing it in one campaign leaves what another campaign did alone.
import { routeKey, sameName, type Place, type Plan, type TravelState } from './travel'

/** One place before and after a step. Null if it wasn't there. */
export interface PlaceChange { before: Place | null, after: Place | null }

/** What a step did to the places. */
export function changesBetween(before: Place[], after: Place[]): PlaceChange[] {
  const now = new Map(after.map(p => [p.id, p]))
  const old = new Set(before.map(p => p.id))
  return [
    ...before.flatMap(p => now.get(p.id) === p ? [] : [{ before: p, after: now.get(p.id) ?? null }]),
    ...after.flatMap(p => old.has(p.id) ? [] : [{ before: null, after: p }]),
  ]
}

/** The same changes, taken back. */
export const reversed = (changes: PlaceChange[]): PlaceChange[] => changes.map(({ before, after }) => ({ before: after, after: before }))

/** Adds and takes away visitors, leaving the other campaigns' alone. */
const visitors = (now: string[], before: string[], after: string[]) =>
  [...new Set([...now.filter(id => after.includes(id) || !before.includes(id)), ...after.filter(id => !before.includes(id))])]

/** Makes the changes to the list as it is now. Places in `keep` are never taken off it. */
export function applyChanges(places: Place[], changes: PlaceChange[], keep: Set<string>): Place[] {
  return changes.reduce((list, { before, after }) => {
    const now = list.find(p => p.id === (after ?? before)?.id)
    const swap = (next: Place) => list.map(p => p === now ? next : p)
    if (!now) return before || !after || list.some(p => sameName(p.name, after.name)) ? list : [...list, after]
    const visited = visitors(now.visited, before?.visited ?? [], after?.visited ?? [])
    // Another campaign went there since, so only this campaign's visits go
    if (!after) return keep.has(now.id) || visited.length ? swap({ ...now, visited }) : list.filter(p => p !== now)
    if (!before) return swap({ ...now, visited })
    const renamed = before.name !== after.name && !list.some(p => p !== now && sameName(p.name, after.name))
    return swap({
      ...now,
      name: renamed ? after.name : now.name,
      tier: before.tier !== after.tier ? after.tier : now.tier,
      kind: before.kind !== after.kind ? after.kind : now.kind,
      visited,
    })
  }, places)
}

/** Adds a campaign's own places to the shared ones. Those with the same name become one, and `ids` says which. */
export function mergePlaces(shared: Place[], own: Place[]): { places: Place[], ids: Map<string, string> } {
  const ids = new Map<string, string>()
  const places = own.reduce((list, p) => {
    const same = list.find(x => x.id === p.id || sameName(x.name, p.name))
    ids.set(p.id, same?.id ?? p.id)
    if (!same) return [...list, p]
    return list.map(x => x === same ? { ...x, tier: x.tier ?? p.tier, visited: [...new Set([...x.visited, ...p.visited])] } : x)
  }, shared)
  return { places, ids }
}

/** Points a campaign's plan, walk, trips and anchored routes at the merged places. */
export function pointTo(state: TravelState, ids: Map<string, string>): TravelState {
  const id = (old: string) => ids.get(old) ?? old
  const plan = (p: Plan): Plan => ({ ...p, from: id(p.from), to: id(p.to) })
  return {
    ...state,
    plan: plan(state.plan),
    walk: state.walk && { ...state.walk, plan: plan(state.walk.plan) },
    trips: state.trips.map(t => ({ ...t, plan: plan(t.plan), end: t.end && id(t.end) })),
    anchors: state.anchors.map((key) => {
      const [a = '', b = '', ...method] = key.split('|')
      return routeKey(id(a), id(b), method.join('|'))
    }),
  }
}
