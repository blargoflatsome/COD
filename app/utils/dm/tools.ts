export interface DmTool {
  name: string
  about: string
  icon: string
  /** A page on this site, or a full address for a tool that lives somewhere else. */
  to: string
}

/** Everything on the DM Screen, in order. Add a tool here and it gets its card. */
export const DM_TOOLS: DmTool[] = [
  {
    name: 'Characters',
    about: 'Your players\' characters by campaign, with their numbers from D&D Beyond.',
    icon: 'i-lucide-users',
    to: '/dm/characters',
  },
  {
    name: 'Downtimes',
    about: 'Time between sessions: give it out, send the links and answer what players ask.',
    icon: 'i-lucide-hourglass',
    to: '/dm/downtimes',
  },
  {
    name: 'Drug tracker',
    about: 'Doses, timers, saves to call for, addiction and Exhaustion.',
    icon: 'i-lucide-pill',
    to: '/dm/drugs',
  },
  {
    name: 'Fire tracker',
    about: 'What\'s burning, how big it is and whether it spreads each round.',
    icon: 'i-lucide-flame',
    to: '/dm/fire',
  },
  {
    name: 'Arena tracker',
    about: 'Who has the Favor of the Crowd, how the crowd feels about each fighter and the DCs.',
    icon: 'i-lucide-swords',
    to: '/dm/arena',
  },
  {
    name: 'Shadow Walk tracker',
    about: 'Run a trip Shift by Shift with your players\' hopes, and keep where they\'ve been.',
    icon: 'i-lucide-footprints',
    to: '/dm/travel',
  },
  {
    name: 'Random lists',
    about: 'Make your own lists, then pull a random item with the buttons below.',
    icon: 'i-lucide-list',
    to: '/dm/lists',
  },
  {
    name: 'Loot generator',
    about: 'Roll loot to match who had it, from D&D 5.5 equipment and your own items.',
    icon: 'i-lucide-gem',
    to: '/dm/loot',
  },
  {
    name: 'Spell Scroll generator',
    about: 'Pick a spell level and school, and get a random D&D 5.5 Spell Scroll.',
    icon: 'i-lucide-scroll-text',
    to: '/dm/scrolls',
  },
  {
    name: 'Grid Explorer',
    about: 'Travel and hunting maps. Runs on your laptop, so start it there first.',
    icon: 'i-lucide-map',
    to: 'http://127.0.0.1:3210',
  },
]
