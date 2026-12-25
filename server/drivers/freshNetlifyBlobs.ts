// Netlify Blobs, connected again for every use. unstorage's own driver keeps its first connection, and the access token
// in it, for as long as the server stays up. Netlify hands out a new token with each request, and an old one stops working.
import type { Driver } from 'unstorage'
import netlifyBlobs from 'unstorage/drivers/netlify-blobs'

type Method = (...args: unknown[]) => unknown

export default (options: Parameters<typeof netlifyBlobs>[0]): Driver => {
  const connect = () => netlifyBlobs(options) as unknown as Record<string, Method>
  return Object.fromEntries(Object.entries(connect()).map(([name, part]) =>
    [name, typeof part === 'function' ? (...args: unknown[]) => connect()[name]!(...args) : part])) as unknown as Driver
}
