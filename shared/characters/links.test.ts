import { describe, expect, it } from 'vitest'
import { fakeVersionedStorage } from '../../tests/fakeStorage'
import { cleanCode, createPlayerLinks } from './links'

it.each([
  ['K7MQ-R4TX', 'K7MQ-R4TX'], [' k7mq r4tx ', 'K7MQ-R4TX'], ['k7mqr4tx', 'K7MQ-R4TX'], ['https://example.com/p/K7MQ-R4TX', 'K7MQ-R4TX'],
  ['K7MQ-R4T0', ''], ['K7MQ-R4T', ''], ['aB3dE6gH9jK2mN5p', ''], [undefined, ''],
])('the code in %j is %j', (typed, code) => expect(cleanCode(typed)).toBe(code))

describe('codes', () => {
  const start = (...next: string[]) => createPlayerLinks({ storage: fakeVersionedStorage(), newCode: () => next.shift()! })

  it('stay the same, and are never shared', async () => {
    const links = start('AAAA-AAAA', 'AAAA-AAAA', 'BBBB-BBBB')
    expect(await links.codesFor(['ava'])).toEqual({ ava: 'AAAA-AAAA' })
    expect(await links.codesFor(['ava', 'ben'])).toEqual({ ava: 'AAAA-AAAA', ben: 'BBBB-BBBB' })
    expect(await links.characterOf('bbbbbbbb')).toBe('ben')
  })
  it('stop working when the DM makes a new one', async () => {
    const links = start('AAAA-AAAA', 'BBBB-BBBB')
    await links.codesFor(['ava'])
    await links.renew('ava')
    expect(await Promise.all(['AAAA-AAAA', 'BBBB-BBBB'].map(links.characterOf))).toEqual(['', 'ava'])
  })
})
