import Notification from '@modules/models/Notification'
import Task from '@modules/models/Task'
import daily from '@pages/api/sceduled/daily'
import hourly from '@pages/api/sceduled/hourly'
import threeTimesDaily from '@pages/api/sceduled/threeTimesDaily'
import { TaskStatuses } from '@utils/constants'
import { setupTestEnvironment } from '@utils/setupTestEnvironment'
import dayjs from 'dayjs'
import mongoose from 'mongoose'
import type { NextApiHandler } from 'next'

jest.mock('@pages/api/api.config', () => ({
  __esModule: true,
  default: jest.fn(),
}))

setupTestEnvironment()

const SECRET = 'test-cron-secret'
const originalSecret = process.env.CRON_SECRET
const userId = new mongoose.Types.ObjectId().toString()

const daysAgo = (days: number) => dayjs().subtract(days, 'day').toDate()

const run = async (
  handler: NextApiHandler,
  authorization: string | undefined = `Bearer ${SECRET}`,
  onResponse?: () => void
) => {
  const res: any = {}
  res.status = jest.fn(() => res)
  res.json = jest.fn(() => {
    onResponse?.()
    return res
  })
  await handler({ method: 'GET', headers: { authorization } } as any, res)
  return res
}

const createTask = (name: string, deadline: Date, status?: TaskStatuses) =>
  Task.create({
    name,
    address: { name: 'address', geoCode: { lat: 0, lng: 0 } },
    deadline: deadline.toISOString(),
    ...(status && { status }),
  } as any)

const createNotification = (text: string, timestamp: Date) =>
  Notification.create({ userId, text, timestamp })

const trackWrites = (
  model: any,
  method: 'findOneAndUpdate' | 'findOneAndDelete'
) => {
  const original = model[method].bind(model)
  const writes = { finished: 0 }
  jest.spyOn(model, method).mockImplementation((async (...args: any[]) => {
    await new Promise((resolve) => setTimeout(resolve, 50))
    const result = await original(...args)
    writes.finished += 1
    return result
  }) as any)
  return writes
}

beforeEach(() => {
  process.env.CRON_SECRET = SECRET
})

afterEach(() => {
  jest.restoreAllMocks()
})

afterAll(() => {
  if (originalSecret === undefined) delete process.env.CRON_SECRET
  else process.env.CRON_SECRET = originalSecret
})

describe.each([
  ['daily', daily],
  ['hourly', hourly],
])('GET /api/sceduled/%s', (_name, handler) => {
  it.each(['', 'Bearer wrong'])(
    'returns 401 and changes nothing for authorization %p',
    async (authorization) => {
      await createTask('overdue', daysAgo(1))

      const res = await run(handler, authorization)

      expect(res.status).toHaveBeenCalledWith(401)
      expect((await Task.findOne({ name: 'overdue' })).status).toBe(
        TaskStatuses.PENDING
      )
    }
  )

  it('expires and archives overdue tasks only', async () => {
    await createTask('future', daysAgo(-1))
    await createTask('overdue', daysAgo(1))
    await createTask('long overdue', daysAgo(5))
    await createTask('in work', daysAgo(5), TaskStatuses.IN_WORK)

    const res = await run(handler)

    expect(res.status).toHaveBeenCalledWith(201)
    const tasks = await Task.find({})
    expect(
      Object.fromEntries(tasks.map(({ name, status }) => [name, status]))
    ).toEqual({
      future: TaskStatuses.PENDING,
      overdue: TaskStatuses.EXPIRED,
      'long overdue': TaskStatuses.ARCHIVED,
      'in work': TaskStatuses.IN_WORK,
    })
  })

  it('responds only after the writes are finished', async () => {
    await createTask('first', daysAgo(1))
    await createTask('second', daysAgo(1))
    const writes = trackWrites(Task, 'findOneAndUpdate')
    let finishedAtResponse = -1

    await run(handler, undefined, () => {
      finishedAtResponse = writes.finished
    })

    expect(finishedAtResponse).toBe(2)
  })

  it('returns 500 with a body when the database fails', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation()
    jest.spyOn(Task, 'find').mockRejectedValue(new Error('db down'))

    const res = await run(handler)

    expect(res.status).toHaveBeenCalledWith(500)
    expect(res.json).toHaveBeenCalledWith({ success: false })
    expect(error).toHaveBeenCalled()
  })
})

describe('GET /api/sceduled/threeTimesDaily', () => {
  it.each(['', 'Bearer wrong'])(
    'returns 401 and deletes nothing for authorization %p',
    async (authorization) => {
      await createNotification('old', daysAgo(3))

      const res = await run(threeTimesDaily, authorization)

      expect(res.status).toHaveBeenCalledWith(401)
      expect(await Notification.countDocuments()).toBe(1)
    }
  )

  it('deletes only notifications older than two days', async () => {
    await createNotification('new', daysAgo(0))
    await createNotification('one day', daysAgo(1))
    await createNotification('three days', daysAgo(3))

    const res = await run(threeTimesDaily)

    expect(res.status).toHaveBeenCalledWith(201)
    const left = await Notification.find({})
    expect(left.map(({ text }) => text).sort()).toEqual(['new', 'one day'])
  })

  it('responds only after the deletions are finished', async () => {
    await createNotification('first', daysAgo(3))
    await createNotification('second', daysAgo(3))
    const writes = trackWrites(Notification, 'findOneAndDelete')
    let finishedAtResponse = -1

    await run(threeTimesDaily, undefined, () => {
      finishedAtResponse = writes.finished
    })

    expect(finishedAtResponse).toBe(2)
  })

  it('returns 500 with a body when the database fails', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation()
    jest.spyOn(Notification, 'find').mockRejectedValue(new Error('db down'))

    const res = await run(threeTimesDaily)

    expect(res.status).toHaveBeenCalledWith(500)
    expect(res.json).toHaveBeenCalledWith({ success: false })
    expect(error).toHaveBeenCalled()
  })
})

describe('Notification default timestamp', () => {
  it('is taken at creation, not at module load', async () => {
    const before = Date.now()

    const notification = await Notification.create({ userId, text: 'text' })

    expect(notification.timestamp.getTime()).toBeGreaterThanOrEqual(before)
  })
})
