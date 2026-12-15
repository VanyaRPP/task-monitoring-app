import type { NextApiRequest } from 'next'
import { isAuthorizedCronRequest } from './cron-authorization'

const originalSecret = process.env.CRON_SECRET

const request = (authorization?: string) =>
  ({ headers: { authorization } }) as NextApiRequest

beforeEach(() => {
  process.env.CRON_SECRET = 'test-cron-secret'
})

afterAll(() => {
  if (originalSecret === undefined) delete process.env.CRON_SECRET
  else process.env.CRON_SECRET = originalSecret
})

describe('isAuthorizedCronRequest', () => {
  it('accepts the configured bearer secret', () => {
    expect(isAuthorizedCronRequest(request('Bearer test-cron-secret'))).toBe(
      true
    )
  })

  it.each([undefined, '', 'Bearer ', 'Bearer wrong', 'test-cron-secret'])(
    'rejects authorization header %p',
    (authorization) => {
      expect(isAuthorizedCronRequest(request(authorization))).toBe(false)
    }
  )

  it.each([undefined, ''])('rejects everything when secret is %p', (secret) => {
    if (secret === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = secret

    expect(isAuthorizedCronRequest(request('Bearer undefined'))).toBe(false)
    expect(isAuthorizedCronRequest(request('Bearer '))).toBe(false)
  })
})
