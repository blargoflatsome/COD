import { cryptoDice, type Dice } from '../tavern/dice'

/** One of `items`, each as likely as the others. Undefined if there are none. */
export const pick = <T>(items: T[], dice: Dice = cryptoDice): T | undefined => items.length ? items[dice(items.length) - 1] : undefined
