// Read one character's sheet again. One request each, so a full list can't hit Netlify's time limit.
// A sheet that can't be read still answers 200: the character comes back with the reason on it.
export default defineRosterHandler((r, event) => r.refresh(getRouterParam(event, 'id') ?? ''))
