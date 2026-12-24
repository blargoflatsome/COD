/** Where the DM signs in. Both come back to the page they were on. */
export function useSignInLinks() {
  const back = `?to=${encodeURIComponent(useRoute().path)}`
  return { github: `/auth/github${back}`, dev: import.meta.dev ? `/auth/dev${back}` : null }
}
