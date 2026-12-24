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
    name: 'Drug tracker',
    about: 'Doses, timers, saves to call for, addiction and Exhaustion.',
    icon: 'i-lucide-pill',
    to: '/dm/drugs',
  },
  {
    name: 'Grid Explorer',
    about: 'Travel and hunting maps. Runs on your laptop, so start it there first.',
    icon: 'i-lucide-map',
    to: 'http://127.0.0.1:3210',
  },
]
