// A player's own downtime page: only their character
export default defineDowntimeHandler((d, event) => d.view(getRouterParam(event, 'id'), getRouterParam(event, 'token')))
