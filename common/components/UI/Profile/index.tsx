'use client'

import { LoginOutlined, LogoutOutlined, UserOutlined } from '@ant-design/icons'
import { useGetMyCompaniesQuery } from '@common/api/realestateApi/realestate.api'
import { useGetCurrentUserQuery } from '@common/api/userApi/user.api'
import { RolesSelector } from '@components/UI/RolesSelector'
import { Tags } from '@components/UI/Tags'
import { TelegramConnect } from '@components/UI/TelegramConnect'
import { TruncatedText } from '@components/UI/TruncatedText'
import { AppRoutes, Roles } from '@utils/constants'
import { isDev } from '@utils/env'
import { useGetDomainFiltersQuery } from '@common/api/filterApi/filter.api'

import {
  Avatar,
  Button,
  Divider,
  Flex,
  Space,
  Tag,
  theme,
  Typography,
} from 'antd'
import { signIn, signOut, useSession } from 'next-auth/react'
import Image from 'next/image'
import Link from 'next/link'
import { useMemo } from 'react'
import styles from './style.module.scss'

export const Profile: React.FC = () => {
  const { data: session } = useSession()
  const { data: user } = useGetCurrentUserQuery()

  const { data: domains } = useGetDomainFiltersQuery({})
  const { data: myCompanies } = useGetMyCompaniesQuery()

  const isDomainAdmin = useMemo(() => {
    return user?.roles?.includes(Roles.DOMAIN_ADMIN)
  }, [user])
  const isGlobalAdmin = useMemo(() => {
    return user?.roles?.includes(Roles.GLOBAL_ADMIN)
  }, [user])

  const { token } = theme.useToken()

  return (
    <div className={styles.Profile}>
      <div
        className={styles.Background}
        style={{ backgroundColor: token.colorPrimaryBg }}
      />
      {!!session?.user && (
        <Flex justify="center" className={styles.AvatarWrapper}>
          <Avatar
            size={100}
            icon={<UserOutlined />}
            className={styles.Avatar}
            src={
              session.user.image ? (
                <Image
                  src={session.user.image}
                  width={100}
                  height={100}
                  alt="user"
                />
              ) : null
            }
          />
        </Flex>
      )}

      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        {!!session?.user && (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Flex
              justify="center"
              align="center"
              gap={8}
              wrap
              style={{ minWidth: 0, width: '100%' }}
            >
              <TruncatedText
                text={session?.user?.name}
                maxWidth={220}
                style={{
                  fontSize: '1.25rem',
                  fontWeight: 600,
                  flex: '0 1 auto',
                }}
              />

              {isDev ? (
                <RolesSelector style={{ minWidth: 100 }} />
              ) : (
                <Tags
                  wrap
                  align="center"
                  justify="center"
                  items={user?.roles}
                  size={1}
                />
              )}
            </Flex>

            <Divider style={{ margin: 0 }} />

            <Flex justify="center">
              <Typography.Text type="secondary">
                {session?.user?.email}
              </Typography.Text>
            </Flex>

            <Divider style={{ margin: 0 }} />

            {isDomainAdmin && (
              <Space direction="vertical" style={{ width: '100%' }}>
                <Tags
                  title={
                    <Typography.Text strong style={{ fontSize: '0.9rem' }}>
                      Надавачі послуг:
                    </Typography.Text>
                  }
                  wrap
                  align="center"
                  items={domains?.domainsFilter.map(
                    ({ text }) => text as string
                  )}
                  render={(domain, index) => (
                    <Tag
                      key={index}
                      bordered={false}
                      color="purple"
                      style={{ margin: 0 }}
                    >
                      <TruncatedText text={domain} maxWidth={160} />
                    </Tag>
                  )}
                />
              </Space>
            )}
            {!isGlobalAdmin && (
              <Space direction="vertical" style={{ width: '100%' }}>
                <Tags
                  title={
                    <Typography.Text strong style={{ fontSize: '0.9rem' }}>
                      Компанії:
                    </Typography.Text>
                  }
                  wrap
                  align="center"
                  items={myCompanies?.data?.map(
                    ({ companyName }) => companyName
                  )}
                />
              </Space>
            )}
          </Space>
        )}

        <Space direction="vertical" style={{ width: '100%' }}>
          {!!session?.user && (
            <Link href={AppRoutes.PROFILE}>
              <Button block icon={<UserOutlined />}>
                Профіль
              </Button>
            </Link>
          )}
          {!!session?.user && <TelegramConnect />}
          <Button
            type="primary"
            block
            icon={session?.user ? <LogoutOutlined /> : <LoginOutlined />}
            onClick={() => (session?.user ? signOut() : signIn())}
          >
            {session?.user ? 'Вийти' : 'Увійти'}
          </Button>
        </Space>
      </Space>
    </div>
  )
}
