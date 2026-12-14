import React from 'react'
import { Button, Space, Grid, Tooltip } from 'antd'
import PaymentDateRangeFilter from '@components/UI/PaymentDateRangeFilter'
import StreetsSelector from '@components/StreetsSelector'
import {
  CompanyFilterTags,
  DomainFilterTags,
} from '@components/UI/Reusable/FilterTags'
import { AppRoutes } from '@utils/constants'
import { getDateRangeHistoryScope } from '@utils/dateRangeHistory'
import { useRouter } from 'next/router'
import { ColumnSelect } from '@components/UI/PaymentCardHeader'
import styles from './styles.module.scss'
import { CalendarOutlined, SelectOutlined } from '@ant-design/icons'

const { useBreakpoint } = Grid

const PaymentCardLabel = ({
  enablePaymentsButton,
  onColumnsSelect,
  onDateRangeChange,
  showDateRangeFilter,
  dateHistoryScope,
  setFilters,
  streets,
  filters,
  domainFilter,
  realEstatesFilter,
  isAdmin,
  allowedServices,
  disabledBuiltInTypes,
  customServices,
  groupByMonth,
  onGroupByMonthChange,
}: any) => {
  const router = useRouter()
  const { pathname } = router
  const screens = useBreakpoint()
  const isMobile = screens.xs

  const dateRangeFilter = (
    <PaymentDateRangeFilter
      className={styles.select}
      value={filters}
      onChange={onDateRangeChange}
      historyScope={dateHistoryScope ?? getDateRangeHistoryScope(filters)}
    />
  )

  const groupByMonthButton = onGroupByMonthChange && (
    <Tooltip title="Згрупувати рахунки за колонкою «За місяць», новіші місяці зверху">
      <Button
        icon={<CalendarOutlined />}
        type={groupByMonth ? 'primary' : 'default'}
        aria-pressed={Boolean(groupByMonth)}
        onClick={() => onGroupByMonthChange(!groupByMonth)}
      >
        За місяцем
      </Button>
    </Tooltip>
  )

  return (
    <Space
      wrap
      size="small"
      direction={isMobile ? 'vertical' : 'horizontal'}
      className={styles.container}
    >
      <Button
        className={styles.paymentButton}
        type="link"
        onClick={() => {
          if (enablePaymentsButton) {
            router.push(AppRoutes.PAYMENT)
          }
        }}
      >
        {isAdmin ? 'Платежі' : 'Мої платежі'}
        <SelectOutlined />
      </Button>

      {pathname === AppRoutes.PAYMENT && (
        <Space
          size="middle"
          direction={isMobile ? 'vertical' : 'horizontal'}
          className={styles.section}
        >
          <div className={styles.selectors}>
            <ColumnSelect
              className={styles.select}
              onSelect={onColumnsSelect}
              allowedServices={allowedServices}
              disabledBuiltInTypes={disabledBuiltInTypes}
              customServices={customServices}
            />
            {dateRangeFilter}
            {groupByMonthButton}
            <StreetsSelector
              className={styles.select}
              setFilters={setFilters}
              streets={streets}
              filters={filters}
            />
          </div>
          <Space
            direction="vertical"
            size={4}
            align="start"
            className={styles.tags}
          >
            <DomainFilterTags
              collection={domainFilter}
              filters={filters}
              setFilters={setFilters}
            />
            <CompanyFilterTags
              collection={realEstatesFilter}
              filters={filters}
              setFilters={setFilters}
            />
          </Space>
        </Space>
      )}

      {pathname !== AppRoutes.PAYMENT &&
        (showDateRangeFilter || groupByMonthButton) && (
          <div className={styles.selectors}>
            {showDateRangeFilter && dateRangeFilter}
            {groupByMonthButton}
          </div>
        )}
    </Space>
  )
}

export default PaymentCardLabel
