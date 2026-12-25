/** Tiers for a select. 0 is none, since a select can't have an empty value. */
export const TIERS = [{ value: 0, label: 'Not set' }, ...[1, 2, 3, 4].map(value => ({ value, label: `Tier ${value}` }))]
