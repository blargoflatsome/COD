import type { PlayerTravel } from '#shared/dm/travelStore'

/** Where a player's party has got to. */
export function travelHeading({ stage, destination }: Pick<PlayerTravel, 'stage' | 'destination'>) {
  if (stage === 'planning') return destination ? `Next: ${destination}` : 'The next location'
  if (stage === 'threshold') return 'You\'ve reached a Threshold'
  if (stage === 'camp') return 'You\'ve ended the walk'
  if (stage === 'arrived') return 'The walk is over'
  return destination ? `You're on the road to ${destination}` : 'You\'re on the road'
}
