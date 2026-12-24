// `npm run dev` only: signs in as the first DM without GitHub, so the DM pages can be tried
// before the GitHub app exists. import.meta.dev is false in builds, so this is a 404 live.
export default defineEventHandler(async (event) => {
  const login = useRuntimeConfig(event).tavernAdmins.split(',')[0]?.trim()
  if (!import.meta.dev || !login) throw createError({ statusCode: 404 })
  await setUserSession(event, { user: { login, name: login } })
  return sendRedirect(event, afterSignIn(getQuery(event).to))
})
