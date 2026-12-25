// Saves only if nobody else saved since the read. unstorage can't do that, so this uses Netlify Blobs directly.
import type { Store } from '@netlify/blobs'
import type { VersionedStorage } from '#shared/dm/undoStore'

/** One of the storages in nuxt.config.ts. In dev it's files on one computer, which can't check. */
export function versionedStorage(name: string): VersionedStorage {
  const blobs = useStorage().getMount(name).driver.getInstance?.() as Store | undefined
  if (blobs) return blobStorage(blobs)
  const files = useStorage(name)
  return {
    read: async key => ({ value: await files.getItem(key) }),
    write: async (key, value) => {
      await files.setItem(key, value)
      return true
    },
  }
}

/** Netlify Blobs as versioned storage. */
export const blobStorage = (blobs: Pick<Store, 'getWithMetadata' | 'setJSON'>): VersionedStorage => {
  const read = async (key: string) => {
    const saved = await blobs.getWithMetadata(key, { type: 'json' })
    // An empty tag: it's there but came without one, so it can only be saved over unchecked
    return saved ? { value: saved.data, tag: saved.etag ?? '' } : { value: null }
  }
  return {
    read,
    write: async (key, value, tag) => {
      const { modified, etag } = await blobs.setJSON(key, value, tag === undefined ? { onlyIfNew: true } : { onlyIfMatch: tag })
      // A server error also comes back as `modified`, only with no etag (@netlify/blobs 10.7), so look
      if (modified && !etag && JSON.stringify((await read(key)).value) !== JSON.stringify(value)) throw new Error(`Couldn't save ${key}`)
      return modified
    },
  }
}
