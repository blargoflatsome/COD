import { describe, expect, it } from 'vitest'
import { filterRules, findRules, type MarkdownNode } from './findRules'

const page: MarkdownNode[] = [
  ['h2', { id: 'attacks' }, 'Attacks'],
  ['div', {},
    ['rule-card', { 'id': 'taunt-hb', 'name': 'Taunt', 'cost': 'attack', ':hb': 'true', 'roll': 'Intimidation', 'result': 'Attacks you' }, ['p', {}, 'On its ', ['strong', {}, 'next turn']]],
    ['rule-card', { id: 'swap', name: 'Swap Places', cost: 'attack', dc: '8 + Str Mod', result: 'Swap' }],
  ],
  ['rule-card', { id: 'dodge', name: 'Dodge', cost: 'action', result: 'Harder to hit' }],
]
const rules = findRules(page)
const names = (search: string, cost: 'attack' | 'action' | null = null) => filterRules(rules, search, cost).map(r => r.name)

describe('findRules', () => {
  it('finds cards at any depth, in page order', () => {
    expect(rules.map(r => r.id)).toEqual(['taunt-hb', 'swap', 'dodge'])
  })
  it('reads the homebrew mark', () => {
    expect(rules.map(r => r.hb)).toEqual([true, false, false])
  })
  it('shows the DC when a card names no roll', () => {
    expect(rules.map(r => r.roll)).toEqual(['Intimidation', 'DC: 8 + Str Mod', ''])
  })
})

describe('filterRules', () => {
  it('returns everything when nothing is typed', () => {
    expect(names('  ')).toHaveLength(3)
  })
  it('matches words inside the full rule, in any case and order', () => {
    expect(names('TURN taunt')).toEqual(['Taunt'])
  })
  it('combines the search with the cost', () => {
    expect(names('', 'action')).toEqual(['Dodge'])
    expect(names('taunt', 'action')).toEqual([])
  })
})
