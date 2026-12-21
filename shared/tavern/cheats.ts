// Drinking contest cheats (Tavern Games spec "Cheats").
// To add a cheat, add one entry here: the skills it uses, the passive score it's checked against,
// and what it does. The phones and the game room pick it up from this list.
import type { Passive, Skill } from './character'
import type { Dice } from './dice'
import { MAX_FAKE_STAGE, STAGES, type Seat } from './drinking'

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
  /** Why it can't be used with this input, if it can't. */
  check?: (input: CheatInput) => string | null
  /** Applies the effect and returns what the cheater's phone says. Works whether or not anyone catches it. */
  effect: (seat: Seat, input: CheatInput, dice: Dice) => string
  /** Finishes "You caught Tami …". */
  caught: string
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
    caught: 'pouring some of their drink away',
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
    caught: 'faking how drunk they look',
  },
]
