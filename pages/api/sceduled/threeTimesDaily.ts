/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
import Notification, { INotification } from '@modules/models/Notification'
import dayjs from 'dayjs'
import type { NextApiRequest, NextApiResponse } from 'next'
import start from '../api.config'
import { isAuthorizedCronRequest } from '@utils/cron/cron-authorization'

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  try {
    if (!isAuthorizedCronRequest(req)) {
      return res.status(401).json({
        success: false,
      })
    }

    await start()

    const notifications = await Notification.find({})

    await Promise.all(
      notifications.map(async (notification: INotification) => {
        const dateOfCreating = dayjs(notification.timestamp)
        const currentDay = dayjs(new Date())
        if (dateOfCreating.add(2, 'days').isBefore(currentDay)) {
          await Notification.findOneAndDelete({ _id: notification._id })
        }
      })
    )

    return res.status(201).json({
      success: true,
      data: 'Two days old notifications were deleted.',
    })
  } catch (err) {
    console.error('Cron threeTimesDaily failed', err)
    return res.status(500).json({
      success: false,
    })
  }
}
