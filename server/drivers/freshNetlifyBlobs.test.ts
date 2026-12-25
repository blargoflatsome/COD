import { afterEach, expect, it, vi } from 'vitest'
import freshNetlifyBlobs from './freshNetlifyBlobs'

const context = (token: string) => vi.stubEnv('NETLIFY_BLOBS_CONTEXT', btoa(JSON.stringify({ siteID: 'site', token, edgeURL: 'https://edge.test', uncachedEdgeURL: 'https://edge.test' })))
afterEach(() => vi.unstubAllEnvs())

it('uses the token Netlify gave this request, not the first one', () => {
  context('old')
  const driver = freshNetlifyBlobs({ name: 'dm-screen', consistency: 'strong' })
  const token = () => (driver.getInstance!() as { client: { token: string } }).client.token
  expect(token()).toBe('old')
  context('new')
  expect(token()).toBe('new')
})
