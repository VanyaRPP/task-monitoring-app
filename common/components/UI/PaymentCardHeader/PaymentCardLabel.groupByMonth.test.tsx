import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRouter } from 'next/router'
import PaymentCardLabel from '@components/UI/PaymentCardHeader/PaymentCardLabel'
import { AppRoutes } from '@utils/constants'

jest.mock('next/router', () => ({ useRouter: jest.fn() }))
jest.mock('@components/UI/PaymentCardHeader', () => ({
  ColumnSelect: () => null,
}))
jest.mock('@components/StreetsSelector', () => {
  const Mock = () => null
  Mock.displayName = 'StreetsSelector'
  return Mock
})
jest.mock('@components/UI/Reusable/FilterTags', () => ({
  CompanyFilterTags: () => null,
  DomainFilterTags: () => null,
}))

const renderLabel = (props: Record<string, any> = {}) =>
  render(
    <PaymentCardLabel
      enablePaymentsButton
      isAdmin
      filters={undefined}
      setFilters={jest.fn()}
      onDateRangeChange={jest.fn()}
      onColumnsSelect={jest.fn()}
      streets={[]}
      domainFilter={[]}
      realEstatesFilter={[]}
      {...props}
    />
  )

const monthButton = () => screen.getByRole('button', { name: /За місяцем/ })

beforeEach(() => {
  ;(useRouter as jest.Mock).mockReturnValue({
    pathname: AppRoutes.PAYMENT,
    push: jest.fn(),
  })
})

describe('PaymentCardLabel — кнопка «За місяцем»', () => {
  it('вимкнена за замовчуванням', () => {
    renderLabel({ groupByMonth: false, onGroupByMonthChange: jest.fn() })

    expect(monthButton()).toHaveAttribute('aria-pressed', 'false')
  })

  it('вмикає групування за місяцем по кліку', async () => {
    const onGroupByMonthChange = jest.fn()
    renderLabel({ groupByMonth: false, onGroupByMonthChange })

    await userEvent.click(monthButton())

    expect(onGroupByMonthChange).toHaveBeenCalledWith(true)
  })

  it('повторний клік вимикає групування', async () => {
    const onGroupByMonthChange = jest.fn()
    renderLabel({ groupByMonth: true, onGroupByMonthChange })

    expect(monthButton()).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(monthButton())

    expect(onGroupByMonthChange).toHaveBeenCalledWith(false)
  })

  it('показується і на сторінці окремого домену', () => {
    ;(useRouter as jest.Mock).mockReturnValue({
      pathname: AppRoutes.SEP_DOMAIN,
      push: jest.fn(),
    })
    renderLabel({
      enablePaymentsButton: false,
      showDateRangeFilter: true,
      onGroupByMonthChange: jest.fn(),
    })

    expect(monthButton()).toBeInTheDocument()
  })

  // Saved grouping applies to the dashboard table too, so it must be possible
  // to switch it off there.
  it('показується і на головній, без фільтра за періодом', () => {
    ;(useRouter as jest.Mock).mockReturnValue({
      pathname: AppRoutes.INDEX,
      push: jest.fn(),
    })
    renderLabel({ groupByMonth: true, onGroupByMonthChange: jest.fn() })

    expect(monthButton()).toHaveAttribute('aria-pressed', 'true')
  })

  it('не показується, якщо перемикання не підключене', () => {
    renderLabel()

    expect(
      screen.queryByRole('button', { name: /За місяцем/ })
    ).not.toBeInTheDocument()
  })
})
