// The Road Checks, apart from the other travel rules so the players' page loads only this.

export type RoadCheckId = 'scout' | 'pace' | 'forage' | 'trace'
export interface RoadCheck {
  id: RoadCheckId
  name: string
  roll: string
  /** Crossed off once it's been tried, until the next walk. */
  once: boolean
  pass: string
  fail: string
}

export const ROAD_CHECKS: RoadCheck[] = [
  { id: 'scout', name: 'Scout Ahead', roll: 'Investigation or Perception', once: true, pass: 'the rest of the walk gets easier', fail: 'the party is split and may run into trouble' },
  { id: 'pace', name: 'Manage Pace', roll: 'Athletics', once: true, pass: '1 less Exhaustion', fail: 'nothing changes' },
  { id: 'forage', name: 'Forage / Hunt', roll: 'Survival', once: false, pass: '1 less Exhaustion', fail: 'the hunters may run into trouble away from the party' },
  { id: 'trace', name: 'Leave no Trace', roll: 'Stealth', once: false, pass: 'your roll is how well you\'re hidden from anyone following', fail: 'a new roll replaces the old one, even if it\'s worse' },
]

export const HOPE_MAX = 500
