// A player's own travel page: only their character
export default definePlayerTravelHandler((t, token) => t.playerView(token))
