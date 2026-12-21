// The DM's GitHub login for Tavern Games. Only usernames in NUXT_TAVERN_ADMINS get a session;
// players never log in (they join with a room code).
export default defineOAuthGitHubEventHandler({
  async onSuccess(event, { user }) {
    if (!isAdmin(event, user.login)) return sendRedirect(event, '/tavern?login=denied')
    await setUserSession(event, { user: { login: user.login, name: user.name || user.login } })
    return sendRedirect(event, '/tavern/dm')
  },
  onError(event, error) {
    console.error('GitHub login failed', error)
    return sendRedirect(event, '/tavern?login=failed')
  },
})
