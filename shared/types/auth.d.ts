// The DM's login session (nuxt-auth-utils, GitHub)
declare module '#auth-utils' {
  interface User {
    login: string
    name: string
  }
}

export {}
