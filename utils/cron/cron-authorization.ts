import { NextApiRequest } from 'next'

export const isAuthorizedCronRequest = (req: NextApiRequest): boolean => {
  const secret = process.env.CRON_SECRET

  if (!secret) return false

  return req.headers.authorization === `Bearer ${secret}`
}
