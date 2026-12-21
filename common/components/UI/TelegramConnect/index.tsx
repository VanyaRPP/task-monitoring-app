'use client'

import { CheckCircleFilled, SendOutlined } from '@ant-design/icons'
import { useGetCurrentUserQuery } from '@common/api/userApi/user.api'
import { Button } from 'antd'

// TODO: уточнити URL у бекенду
const TELEGRAM_CONNECT_URL = '/api/telegram/connect'
const TELEGRAM_COLOR = '#229ED9'

export const TelegramConnect: React.FC = () => {
  const { data: user } = useGetCurrentUserQuery()

  if (!user) return null

  // TODO: уточнити назву поля у бекенду
  const isConnected = true

  return (
    <Button
      block
      disabled={isConnected}
      icon={
        <SendOutlined
          style={{ color: TELEGRAM_COLOR, opacity: isConnected ? 0.5 : 1 }}
        />
      }
      style={isConnected ? undefined : { borderColor: TELEGRAM_COLOR }}
      onClick={() => window.location.assign(TELEGRAM_CONNECT_URL)}
    >
      {isConnected ? 'Telegram підключено' : 'Підключити Telegram'}
      {isConnected && <CheckCircleFilled style={{ color: '#52c41a' }} />}
    </Button>
  )
}
