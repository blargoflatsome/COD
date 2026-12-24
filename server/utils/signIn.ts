/** The DM page to go to after signing in. Anything that isn't one goes to the Tavern's DM page. */
export const afterSignIn = (to: unknown) => typeof to === 'string' && /^\/(tavern\/)?dm(\/[\w-]+)*\/?$/.test(to) ? to : '/tavern/dm'
