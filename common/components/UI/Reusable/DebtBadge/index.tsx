import React from 'react'
import { Badge, Tooltip } from 'antd'
import type { IDebtorInflation } from '@common/api/debtorsApi/debtors.api.types'
import {
  formatDebtAmount,
  formatSignedDebt,
  getDebtorTooltipColor,
  getDebtSide,
} from '@utils/helpers'
import s from './style.module.scss'

const INFLATION_METHOD_LABEL = {
  balance: 'за залишком',
  monthly: 'помісячно',
} as const

export interface DebtBadgeProps {
  companyName: string
  totalDebt: number
  inflation?: IDebtorInflation | null
  /** Якщо передано, бадж малюється над children у правому верхньому куті (сторінка компанії). Інакше малюється самостійний бадж. */
  children?: React.ReactNode
}

const DebtBadge: React.FC<DebtBadgeProps> = ({
  companyName,
  totalDebt,
  inflation,
  children,
}) => {
  const side = getDebtSide(totalDebt)

  if (!side) return <>{children ?? null}</>

  const isCompanyDebtor = side === 'company'

  const tooltipContent = (
    <div>
      <p>
        <b>{isCompanyDebtor ? 'Компанія боржник' : 'Переплата компанії'}</b>
      </p>
      <p>Назва компанії: {companyName}</p>
      <p>
        {isCompanyDebtor ? 'Сума боргу' : 'Сума переплати'}:{' '}
        {formatDebtAmount(totalDebt)}
      </p>
      {isCompanyDebtor && inflation && (
        <p>
          Інфляційні втрати: {formatDebtAmount(inflation.loss)}
          <br />
          <small>
            {inflation.from} – {inflation.to},{' '}
            {INFLATION_METHOD_LABEL[inflation.method]}
          </small>
        </p>
      )}
    </div>
  )

  const badge = (
    <Badge
      count={formatSignedDebt(totalDebt)}
      title=""
      color={getDebtorTooltipColor({ totalDebt })}
      overflowCount={Infinity}
      style={{ cursor: 'pointer' }}
      size="small"
    />
  )

  return (
    <Tooltip title={tooltipContent} placement="top">
      {children ? (
        <div className={s.cell}>
          <div className={s.badge}>{badge}</div>
          {children}
        </div>
      ) : (
        badge
      )}
    </Tooltip>
  )
}

export default DebtBadge
