import { isInflationOverridden } from '@utils/inflation-index/service-override'
import { Button, Space, Tooltip } from 'antd'
import { ReactNode } from 'react'
import s from './style.module.scss'

export const overriddenInputClassName = s.overriddenInput

export const overrideHint = (reference: number): string =>
  `Індекс змінено вручну для цієї послуги. Значення довідника: ${reference}`

interface IOverrideHintProps {
  reference: number
  onReset?: () => void
}

export const InflationOverrideHint: React.FC<IOverrideHintProps> = ({
  reference,
  onReset,
}) => (
  <Space size={4} wrap>
    <span>{overrideHint(reference)}</span>
    {onReset && (
      <Button type="link" size="small" style={{ padding: 0 }} onClick={onReset}>
        Повернути значення довідника
      </Button>
    )}
  </Space>
)

interface Props {
  value?: number | null
  reference?: number | null
  children?: ReactNode
}

const InflationIndexValue: React.FC<Props> = ({
  value,
  reference,
  children,
}) => {
  const content = children ?? value ?? '-'
  if (!isInflationOverridden(value, reference)) return <>{content}</>

  return (
    <Tooltip title={overrideHint(reference)}>
      <span className={s.overridden} data-overridden="true">
        {content}
      </span>
    </Tooltip>
  )
}

export default InflationIndexValue
