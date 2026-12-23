// Drinking contest cheats (Tavern Games spec "Cheats").
// To add a cheat, add one entry here: the skills it uses, the passive score it's checked against,
// and what it does. The phones and the game room pick it up from this list.
import { SKILL_LABELS, type Passive, type Skill } from './character'
import type { Dice } from './dice'
import { DRINKS, MAX_FAKE_STAGE, STAGES, type DrinkingState, type Seat } from './drinking'
import type { Phase } from './table'
import type { BoardSeat } from './views'

export interface CheatInput { skill: Skill, stage?: number }

export interface CheatDef {
  id: string
  label: string
  description: string
  /** The player picks one when there's more than one. */
  skills: Skill[]
  /** Everyone else at the table catches it if their passive score beats the check. */
  against: Passive
  perRound?: number
  /** The player picks which stage everyone else sees. */
  pickStage?: boolean
  /** The player picks another character at the table. */
  target?: boolean
  /** Only during a round, before the target has drunk. */
  duringRound?: boolean
  /** Works only if nobody catches it; otherwise it works either way. */
  unseen?: boolean
  /** Can be used after vomiting (spec "Out": social actions only). */
  whileOut?: boolean
  /** Why it can't be used now, if it can't. */
  check?: (input: CheatInput, state: DrinkingState, seat: Seat, target: Seat | undefined) => string | null
  /** Applies the effect and returns what the cheater's phone says. */
  effect: (seat: Seat, input: CheatInput, dice: Dice, target: Seat | undefined) => string
  /** What the cheater's phone says when an `unseen` cheat is caught and fails. */
  failed?: string
  /** Finishes "You caught Tami …". */
  caught: (target: Seat | undefined) => string
}

const POUR_SPOTS = ['a potted plant', 'a nearby boot', 'a Bag of Holding']

export const CHEATS: CheatDef[] = [
  {
    id: 'pour',
    label: 'Pour some out',
    description: 'Pour half the mug into a potted plant, a nearby boot, or a Bag of Holding. Advantage on your next Con save.',
    skills: ['sleight'],
    against: 'passivePerception',
    perRound: 1,
    effect: (seat, _input, dice) => {
      seat.advantageNext = true
      return `You pour half your mug into ${POUR_SPOTS[dice(POUR_SPOTS.length) - 1]}. Advantage on your next Con save.`
    },
    caught: () => 'pouring some of their drink away',
  },
  {
    id: 'water',
    label: 'Water it down',
    description: 'Your next drink counts as the drink one step weaker on the list.',
    skills: ['sleight'],
    against: 'passivePerception',
    perRound: 1,
    check: (_input, state) => state.drink === DRINKS[0].id ? 'Ale can\'t get any weaker.' : null,
    effect: (seat) => {
      seat.mug.watered = true
      return 'You top your mug up with water. Your next drink is one step weaker.'
    },
    caught: () => 'watering down their drink',
  },
  {
    id: 'spike',
    label: 'Spike a rival\'s mug',
    description: 'Slip something stronger into someone\'s mug. Disadvantage on their next Con save.',
    skills: ['sleight'],
    against: 'passivePerception',
    perRound: 1,
    target: true,
    effect: (_seat, _input, _dice, target) => {
      target!.mug.spiked = true
      return `You spike ${target!.character.name}'s mug. Disadvantage on their next Con save.`
    },
    caught: target => `spiking ${target?.character.name ?? 'someone'}'s mug`,
  },
  {
    id: 'swap',
    label: 'Swap mugs',
    description: 'Think your drink was spiked? Swap mugs with someone. Anything done to either mug goes with it.',
    skills: ['sleight'],
    against: 'passivePerception',
    perRound: 1,
    target: true,
    effect: (seat, _input, _dice, target) => {
      const mine = seat.mug
      seat.mug = target!.mug
      target!.mug = mine
      return `You swap mugs with ${target!.character.name}.`
    },
    caught: target => `swapping mugs with ${target?.character.name ?? 'someone'}`,
  },
  {
    id: 'distract',
    label: 'Distract the table',
    description: 'Make a scene so someone else gets out of drinking this round. Only works if nobody sees through it.',
    skills: ['performance'],
    against: 'passiveInsight',
    perRound: 1,
    target: true,
    duringRound: true,
    unseen: true,
    whileOut: true,
    check: (_input, _state, _seat, target) => target?.drank ? `${target.character.name} has already drunk this round.` : null,
    effect: (_seat, _input, _dice, target) => {
      target!.drank = true
      target!.distracted = true
      return `Nobody noticed. ${target!.character.name} doesn't drink this round.`
    },
    failed: 'Someone saw through it. Everyone drinks as normal.',
    caught: target => `making a scene to get ${target?.character.name ?? 'someone'} out of drinking`,
  },
  {
    id: 'fake',
    label: 'Look more or less drunk',
    description: 'Your avatar shows the stage you pick. Each time you reach a new stage, try again or drop the lie.',
    skills: ['deception', 'performance'],
    against: 'passiveInsight',
    pickStage: true,
    check: ({ stage }) => stage !== undefined && Number.isInteger(stage) && stage >= 0 && stage <= MAX_FAKE_STAGE ? null : 'Pick how drunk you want to look.',
    effect: (seat, { stage }) => {
      seat.lie = stage!
      seat.lieSlipped = false
      return `Everyone else now sees you as: ${STAGES[stage!]!.look.toLowerCase()}.`
    },
    caught: () => 'faking how drunk they look',
  },
]

/** Why a phone greys out a cheat's button now, or null. The room checks again when it's tried. */
export function cheatBlocked(c: CheatDef, phase: Phase, out: boolean, used: number, targets: number) {
  if (phase === 'over') return 'The game is over'
  if (out && !c.whileOut) return 'Out: social moves only'
  if (c.duringRound && phase !== 'round') return 'Only during a round'
  if (c.perRound && used >= c.perRound) return 'Used this round'
  if (c.target && !targets) return 'Nobody to pick'
  return null
}

/** Who the cheater can pick: anyone else still drinking, and for round-only cheats, not yet drunk. */
export const cheatTargets = (c: CheatDef, board: BoardSeat[], cheater: string) => board
  .filter(s => s.id !== cheater && !s.out && !(c.duringRound && s.drank))
  .map(s => ({ label: s.name, value: s.id }))

/** A cheat's skills and limit, to fit one line on a phone. */
export const cheatShort = (c: CheatDef) => `${c.skills.map(s => SKILL_LABELS[s]).join(' or ')}${c.perRound ? ', once a round' : ''}`

/** Skill check against which passive score, for a cheat's small print. */
export const cheatNote = (c: CheatDef) =>
  `${c.skills.map(s => SKILL_LABELS[s]).join(' or ')} against ${c.against === 'passivePerception' ? 'Passive Perception' : 'Passive Insight'}${c.perRound ? ', once a round' : ''}.`
