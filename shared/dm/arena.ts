// The arena tracker's rules. Source: content/c/mechanics/combat.md "Arena Fights", with the gaps filled by README "Arena tracker".

export const ATTITUDES = ['Indifferent', 'Hostile', 'Friendly'] as const
/** How the crowd feels about one fighter. */
export type Attitude = typeof ATTITUDES[number]

export interface Fighter {
  id: number
  name: string
  attitude: Attitude
}

export interface Arena {
  fighters: Fighter[]
  /** Who has the Favor of the Crowd. Only one fighter can. */
  favor: number | null
}

export type Spend = 'stabilize' | 'bonus' | 'advantage' | 'excite'

export type ArenaAction =
  | { type: 'critical' | 'drop' | 'fumble' | 'fail' | 'perform' | 'remove', fighter: number }
  | { type: 'sway', fighter: number, to: Attitude }
  | { type: 'spend', fighter: number, on: Spend }

export const NAME_MAX = 60

/** DC of a fighter's own Performance check to gain Favor. */
export const PERFORM_DC: Record<Attitude, number> = { Friendly: 10, Hostile: 15, Indifferent: 20 }

/** What a party member outside the fight can turn each Attitude into, and the DC. */
export const SWAY: Record<Attitude, { to: Attitude, dc: number }[]> = {
  Indifferent: [{ to: 'Friendly', dc: 20 }, { to: 'Hostile', dc: 15 }],
  Hostile: [{ to: 'Friendly', dc: 10 }],
  Friendly: [],
}

/** What spending Favor to Excite the Crowd turns each Attitude into. */
export const EXCITE: Record<Attitude, Attitude | null> = { Indifferent: 'Hostile', Hostile: 'Friendly', Friendly: null }

const SPENT: Record<Exclude<Spend, 'excite'>, string> = {
  stabilize: 'to fight on. They drop to 1 hit point and stay on their feet.',
  bonus: 'on their critical hit. They make one melee weapon attack as a Bonus Action.',
  advantage: 'for advantage on one melee weapon attack.',
}

/** What happened in the fight, applied. An action the rules don't allow changes nothing and has no result. */
export function act(arena: Arena, action: ArenaAction): { arena: Arena, result: string } {
  const nothing = { arena, result: '' }
  const fighter = arena.fighters.find(f => f.id === action.fighter)
  if (!fighter) return nothing
  const { id, name } = fighter
  const had = arena.favor === id
  const lost = had ? null : arena.favor
  const setAttitude = (attitude: Attitude) => arena.fighters.map(f => f.id === id ? { ...f, attitude } : f)

  const gain = (how: string) => {
    const from = arena.fighters.find(f => f.id === arena.favor)
    const favor = had ? 'They still have Favor.' : from ? `They take Favor from ${from.name}.` : 'They gain Favor.'
    return { arena: { ...arena, favor: id }, result: `${name} ${how}. ${favor}` }
  }

  switch (action.type) {
    case 'critical': return gain('scored a critical hit')
    case 'drop': return gain('dropped a foe')
    case 'perform': return gain('won over the crowd')
    case 'fail':
      return { arena: { ...arena, favor: lost }, result: `The Performance check for ${name} failed.${had ? ' They lose Favor.' : ''}` }
    case 'fumble':
      return { arena: { fighters: setAttitude('Indifferent'), favor: lost }, result: `${name} fumbled.${had ? ' They lose Favor.' : ''} The crowd is Indifferent to them.` }
    case 'sway':
      if (!SWAY[fighter.attitude].some(s => s.to === action.to)) return nothing
      return { arena: { ...arena, fighters: setAttitude(action.to) }, result: `The crowd is now ${action.to} to ${name}.` }
    case 'remove':
      return { arena: { fighters: arena.fighters.filter(f => f.id !== id), favor: lost }, result: `${name} is out of the fight.` }
    case 'spend': {
      if (!had) return nothing
      if (action.on !== 'excite') return { arena: { ...arena, favor: null }, result: `${name} spent Favor ${SPENT[action.on]}` }
      const to = EXCITE[fighter.attitude]
      return to ? { arena: { fighters: setAttitude(to), favor: null }, result: `${name} spent Favor to excite the crowd. It is now ${to} to them.` } : nothing
    }
  }
}
