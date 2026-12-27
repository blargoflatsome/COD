/** A markdown node as Nuxt Content stores it: text, or `[tag, props, ...children]` */
export type MarkdownNode = string | [string, Record<string, unknown>, ...MarkdownNode[]]

export const RULE_GROUPS = [
  { cost: 'attack', label: 'Attack Action Options', filter: 'Attack' },
  { cost: 'action', label: 'Full Actions', filter: 'Full Action' },
  { cost: 'misc', label: 'Misc Combat Rules', filter: 'Misc' },
] as const

export type RuleCost = typeof RULE_GROUPS[number]['cost']

export interface Rule {
  id: string
  name: string
  cost: RuleCost
  hb: boolean
  roll: string
  result: string
  /** Everything on the card in lower case, so a search also finds words in the full rule */
  text: string
}

const nodeText = (node: MarkdownNode): string =>
  typeof node === 'string' ? node : (node.slice(2) as MarkdownNode[]).map(nodeText).join(' ')

/** The roll as shown in the quick reference: a card with no named roll shows its DC */
export const rollLabel = (roll?: string, dc?: string) => roll || (dc ? `DC: ${dc}` : '')

/** Reads every `rule-card` on a page, in page order, so the quick reference never needs its own copy */
export function findRules(nodes: MarkdownNode[]): Rule[] {
  return nodes.flatMap((node) => {
    if (typeof node === 'string') return []
    const [tag, props, ...children] = node
    if (tag !== 'rule-card') return findRules(children)

    const prop = (key: string) => String(props[key] ?? '')
    const rule = {
      id: prop('id'),
      name: prop('name'),
      cost: prop('cost') as RuleCost,
      // Markdown stores a bare `hb` attribute as ':hb': 'true'
      hb: prop(':hb') === 'true',
      roll: rollLabel(prop('roll'), prop('dc')),
      result: prop('result'),
    }
    return [{ ...rule, text: [rule.name, rule.roll, rule.result, nodeText(node)].join(' ').toLowerCase() }]
  })
}

/** The rules matching the typed words (all of them, in any order) and the chosen cost */
export function filterRules(rules: Rule[], search: string, cost: RuleCost | null): Rule[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  return rules.filter(rule => (!cost || rule.cost === cost) && words.every(word => rule.text.includes(word)))
}
