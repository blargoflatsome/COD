import { readSheet, type Sheet } from '../shared/dndbeyond/sheet'

/** A made-up D&D Beyond sheet: 14 in everything (+2), and a level 5 Bard unless `more` says otherwise. */
export const testSheet = (id: number, name: string, more: object = {}): Sheet => readSheet({
  id,
  name,
  stats: [1, 2, 3, 4, 5, 6].map(i => ({ id: i, value: 14 })),
  classes: [{ level: 5, definition: { name: 'Bard' } }],
  modifiers: {},
  ...more,
})
