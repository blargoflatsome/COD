// The DM's GitHub login. Only usernames in NUXT_TAVERN_ADMINS get a session;
// players never log in (they join with a room code).
const COOKIE = 'after-sign-in'

const signIn = defineOAuthGitHubEventHandler({
  async onSuccess(event, { user }) {
    const to = afterSignIn(getCookie(event, COOKIE))
    deleteCookie(event, COOKIE, { path: '/auth' })
    if (!isAdmin(event, user.login)) return sendRedirect(event, '/tavern?login=denied')
    await setUserSession(event, { user: { login: user.login, name: user.name || user.login } })
    return sendRedirect(event, to)
  },
  onError(event, error) {
    console.error('GitHub login failed', error)
    return sendRedirect(event, '/tavern?login=failed')
  },
})

// `?to=` is remembered in a cookie while GitHub has the browser
export default defineEventHandler((event) => {
  const { to } = getQuery(event)
  if (to) setCookie(event, COOKIE, afterSignIn(to), { path: '/auth', httpOnly: true, sameSite: 'lax', secure: !import.meta.dev, maxAge: 600 })
  return signIn(event)
})
