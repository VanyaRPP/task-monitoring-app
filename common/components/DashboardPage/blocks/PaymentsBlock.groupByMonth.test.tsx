import { render } from '@testing-library/react'
import { useDispatch, useSelector } from 'react-redux'
import { useRouter } from 'next/router'
import PaymentsBlock from './payments'
import { useGetAllPaymentsQuery } from '@common/api/paymentApi/payment.api'
import { useGetDebtorsQuery } from '@common/api/debtorsApi/debtors.api'
import { useGetCurrentUserQuery } from '@common/api/userApi/user.api'
import {
  restoreGroupByMonth,
  setGroupByMonth,
} from '@modules/store/paymentsSlice'
import { PAYMENTS_GROUP_BY_MONTH_STORAGE_KEY } from '@utils/paymentsGroupByMonth'

jest.mock('next/router', () => ({ useRouter: jest.fn() }))

jest.mock('react-redux', () => ({
  ...jest.requireActual('react-redux'),
  useDispatch: jest.fn(),
  useSelector: jest.fn(),
}))

jest.mock('@common/api/paymentApi/payment.api', () => ({
  paymentApi: { util: { invalidateTags: jest.fn() } },
  useGetAllPaymentsQuery: jest.fn(),
  useDeletePaymentMutation: jest.fn(() => [jest.fn(), { isLoading: false }]),
  useDeleteMultiplePaymentsMutation: jest.fn(() => [jest.fn()]),
  useMarkPaymentsPaidMutation: jest.fn(() => [jest.fn()]),
  useDuplicatePaymentsMutation: jest.fn(() => [jest.fn()]),
  useSendPaymentEmailMutation: jest.fn(() => [jest.fn()]),
  useUpdatePaymentStatusMutation: jest.fn(() => [jest.fn()]),
}))

jest.mock('@common/api/debtorsApi/debtors.api', () => ({
  debtorsApi: {
    util: { invalidateTags: jest.fn(), updateQueryData: jest.fn() },
  },
  useGetDebtorsQuery: jest.fn(),
}))

jest.mock('@common/api/userApi/user.api', () => ({
  useGetCurrentUserQuery: jest.fn(),
}))

jest.mock('@common/api/filterApi/filter.api', () => ({
  useGetDomainFiltersQuery: jest.fn(() => ({ data: undefined })),
  useGetRealEstateFiltersQuery: jest.fn(() => ({ data: undefined })),
  useGetAddressFiltersQuery: jest.fn(() => ({ data: undefined })),
  useGetDateFiltersQuery: jest.fn(() => ({ data: undefined })),
}))

const captured: { table?: any } = {}

jest.mock('@components/UI/TableCard', () => {
  const Mock = ({ title, children }: any) => (
    <div>
      {title}
      {children}
    </div>
  )
  Mock.displayName = 'TableCard'
  return Mock
})
jest.mock('@components/Tables/Payment/Header', () => {
  const Mock = () => null
  Mock.displayName = 'PaymentsHeader'
  return Mock
})
jest.mock('@components/Tables/Payment/Table', () => {
  const Mock = (props: any) => {
    captured.table = props
    return null
  }
  Mock.displayName = 'PaymentsTable'
  return Mock
})
jest.mock('@components/UI/ModalDelete', () => {
  const Mock = () => null
  Mock.displayName = 'ModalDelete'
  return Mock
})

global.BroadcastChannel = jest.fn().mockImplementation(() => ({
  close: jest.fn(),
  onmessage: null,
})) as any

let dispatch: jest.Mock

const renderBlock = (groupByMonth = false) => {
  ;(useSelector as unknown as jest.Mock).mockImplementation((selector: any) =>
    selector({
      payments: {
        filters: undefined,
        domainsFilter: [],
        companiesFilter: [],
        streetsFilter: [],
        selectedPayments: [],
        paymentsDeleteItems: [],
        selectedColumns: [],
        debtorCompanies: [],
        currentPage: 1,
        pageSize: 10,
        groupByMonth,
      },
    })
  )
  return render(<PaymentsBlock />)
}

const dispatchedOfType = (type: string) =>
  dispatch.mock.calls.map(([action]) => action).filter((a) => a?.type === type)

beforeEach(() => {
  jest.clearAllMocks()
  window.localStorage.clear()
  dispatch = jest.fn()
  ;(useDispatch as unknown as jest.Mock).mockReturnValue(dispatch)
  ;(useRouter as jest.Mock).mockReturnValue({
    pathname: '/payment',
    query: {},
    isReady: true,
    replace: jest.fn(),
  })
  ;(useGetCurrentUserQuery as jest.Mock).mockReturnValue({
    data: { roles: ['GlobalAdmin'] },
  })
  ;(useGetDebtorsQuery as jest.Mock).mockReturnValue({ refetch: jest.fn() })
  ;(useGetAllPaymentsQuery as jest.Mock).mockReturnValue({ data: undefined })
})

describe('PaymentsBlock — збереження групування «За місяць»', () => {
  it('відновлює увімкнене групування після перезавантаження сторінки', () => {
    window.localStorage.setItem(PAYMENTS_GROUP_BY_MONTH_STORAGE_KEY, 'true')

    renderBlock()

    expect(dispatchedOfType(restoreGroupByMonth.type)).toEqual([
      restoreGroupByMonth(true),
    ])
  })

  it('без збереженого вибору групування лишається вимкненим', () => {
    renderBlock()

    expect(dispatchedOfType(restoreGroupByMonth.type)).toEqual([
      restoreGroupByMonth(false),
    ])
  })

  it('не завантажує таблицю, поки збережений вибір не відновлено', () => {
    renderBlock()

    const [firstOptions] = (useGetAllPaymentsQuery as jest.Mock).mock.calls.map(
      ([, options]) => options
    )
    expect(firstOptions.skip).toBe(true)
    expect((useGetAllPaymentsQuery as jest.Mock).mock.lastCall[1].skip).toBe(
      false
    )
  })

  it('передає стан групування в запит', () => {
    renderBlock(true)

    expect(
      (useGetAllPaymentsQuery as jest.Mock).mock.lastCall[0].groupByMonth
    ).toBe(true)
  })

  it('клік по заголовку запам’ятовує вибір і вмикає групування', () => {
    renderBlock()

    captured.table.onGroupByMonthChange(true)

    expect(
      window.localStorage.getItem(PAYMENTS_GROUP_BY_MONTH_STORAGE_KEY)
    ).toBe('true')
    expect(dispatch).toHaveBeenCalledWith(setGroupByMonth(true))
  })

  it('вимкнення теж запам’ятовується', () => {
    window.localStorage.setItem(PAYMENTS_GROUP_BY_MONTH_STORAGE_KEY, 'true')
    renderBlock(true)

    captured.table.onGroupByMonthChange(false)

    expect(
      window.localStorage.getItem(PAYMENTS_GROUP_BY_MONTH_STORAGE_KEY)
    ).toBe('false')
    expect(dispatch).toHaveBeenCalledWith(setGroupByMonth(false))
  })
})
