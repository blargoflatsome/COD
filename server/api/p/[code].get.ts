// A player's own page, from their short code: only their character
export default defineToolHandler(event => playerHome(getRouterParam(event, 'code')))
