import { configureStore } from '@reduxjs/toolkit'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import dayjs from 'dayjs'
import { Provider } from 'react-redux'
import { serviceApi } from '@common/api/serviceApi/service.api'
import { buildMonthServicePlaceholder } from '@common/components/Forms/AddPaymentForm/month-service-placeholder'
import AddPaymentModal, { IPaymentContext } from './index'

/*
 * AddPaymentModal.handleOk must hand the preview the month the user picked.
 * The service API runs through a real RTK Query store, because the bug it
 * guards against comes from the hook keeping the previously selected service.
 */

let mockContext: IPaymentContext
let mockPreview: any

jest.mock('../Forms/AddPaymentForm', () => ({
  __esModule: true,
  default: function MockAddPaymentForm() {
    const { Form, Input } = jest.requireActual('antd')
    mockContext = jest.requireActual('./index').usePaymentContext()

    return (
      <>
        {['domain', 'street', 'company', 'monthService', 'operation'].map(
          (name) => (
            <Form.Item key={name} name={name}>
              <Input />
            </Form.Item>
          )
        )}
      </>
    )
  },
}))

jest.mock('../Forms/GroupedReceiptForm', () => ({
  __esModule: true,
  default: ({ currPayment }) => {
    mockPreview = currPayment
    return null
  },
}))

jest.mock('@common/components/Forms/AddPaymentForm/PriceList', () => () => null)
jest.mock('../Forms/ReceiptForm', () => () => null)
jest.mock('../Forms/PaymentReceiptForm', () => () => null)
jest.mock('./InvoiceTemplateTab', () => () => null)
jest.mock('./InvoiceTour', () => () => null)

jest.mock('@components/UI/ModalWindow', () => ({
  __esModule: true,
  default: ({ children, onOk }) => (
    <div>
      <button onClick={onOk}>preview</button>
      {children}
    </div>
  ),
}))

const mockMutation = () => [jest.fn(), { isLoading: false }]

jest.mock('@common/api/customServicesApi/customServices.api', () => ({
  useGetCustomServicesByDomainQuery: () => ({}),
  useCreateCustomServiceMutation: () => mockMutation(),
}))
jest.mock('@common/api/domainApi/domain.api', () => ({
  useAddDomainMutation: () => mockMutation(),
  useGetDomainByPkQuery: () => ({}),
  useGetDomainTypeTemplatesQuery: () => ({}),
}))
jest.mock('@common/api/realestateApi/realestate.api', () => ({
  useAddRealEstateMutation: () => mockMutation(),
  useGetAllRealEstateQuery: () => ({}),
}))
jest.mock('@common/api/paymentApi/payment.api', () => ({
  useAddPaymentMutation: () => mockMutation(),
  useEditPaymentMutation: () => mockMutation(),
  useGetAllPaymentsQuery: () => ({}),
}))
jest.mock('@common/api/changelogApi/changelog.api', () => ({
  useGetPaymentChangeLogsQuery: () => ({}),
  useDeletePaymentChangeLogMutation: () => mockMutation(),
}))
jest.mock('@common/api/streetApi/street.api', () => ({
  useAddStreetMutation: () => mockMutation(),
}))

const AUGUST = { _id: 'august', date: '2026-08-01T12:00:00.000Z' }
const SEPTEMBER = { _id: 'september', date: '2026-09-01T12:00:00.000Z' }
const SEPTEMBER_PLACEHOLDER = buildMonthServicePlaceholder(dayjs('2026-09-15'))

let services: Array<typeof AUGUST>
// Lets a test hold back the response for one service.
let delayed: { serviceId: string; response: Promise<void> } | null
let failingServiceId: string | null

const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

const fakeServiceApi = async (request: Request): Promise<Response> => {
  if (request.method === 'POST') {
    services.push(SEPTEMBER)
    return respond({ success: true, data: SEPTEMBER })
  }

  const params = new URL(request.url, 'http://localhost').searchParams
  const serviceId = params.get('serviceId')
  const month = params.get('month')

  if (delayed && serviceId === delayed.serviceId) await delayed.response
  if (serviceId && serviceId === failingServiceId) return respond({}, 500)

  const found = services.filter((service) => {
    if (serviceId) return service._id === serviceId
    if (month) return new Date(service.date).getUTCMonth() + 1 === +month
    return true
  })

  return respond({ success: true, data: found.slice(0, 1) })
}

const originalFetch = global.fetch

beforeEach(() => {
  mockPreview = undefined
  delayed = null
  failingServiceId = null
  services = [AUGUST, SEPTEMBER]
  global.fetch = jest.fn(fakeServiceApi) as unknown as typeof fetch
})

afterAll(() => {
  global.fetch = originalFetch
})

// A duplicated August invoice: opens with August selected and loaded.
const openDuplicate = async () => {
  const store = configureStore({
    reducer: { [serviceApi.reducerPath]: serviceApi.reducer },
    middleware: (getDefault) => getDefault().concat(serviceApi.middleware),
  })

  render(
    <Provider store={store}>
      <AddPaymentModal
        closeModal={jest.fn()}
        paymentActions={{ edit: false, preview: false }}
        paymentData={{
          domain: 'domain',
          street: 'street',
          company: 'company',
          monthService: AUGUST,
          type: 'debit',
          invoice: [],
        }}
      />
    </Provider>
  )

  await waitFor(() => expect(mockContext.service?._id).toBe(AUGUST._id))
}

const setFields = async (values: Record<string, string>) => {
  await act(async () => {
    mockContext.form.setFieldsValue(values)
  })
}

const openPreview = () => userEvent.click(screen.getByText('preview'))

const expectSeptemberPreview = async (id: string) => {
  await waitFor(() => expect(mockPreview?.monthService?._id).toBe(id))
  expect(dayjs(mockPreview.monthService.date).format('YYYY-MM')).toBe('2026-09')
}

describe('AddPaymentModal preview — service month', () => {
  it('passes the date of the picked, already loaded service', async () => {
    await openDuplicate()
    await setFields({ monthService: SEPTEMBER._id })
    await waitFor(() => expect(mockContext.service?._id).toBe(SEPTEMBER._id))

    await openPreview()

    await expectSeptemberPreview(SEPTEMBER._id)
  })

  it('waits for the picked service instead of showing the previous one', async () => {
    let release: () => void
    delayed = {
      serviceId: SEPTEMBER._id,
      response: new Promise<void>((resolve) => (release = resolve)),
    }
    await openDuplicate()
    await setFields({ monthService: SEPTEMBER._id })

    await openPreview()
    expect(mockPreview).toBeUndefined()
    await act(async () => release())

    await expectSeptemberPreview(SEPTEMBER._id)
  })

  it('stays on the form when the picked service cannot be loaded', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    failingServiceId = SEPTEMBER._id
    await openDuplicate()
    await setFields({ monthService: SEPTEMBER._id })

    await openPreview()

    expect(
      await screen.findByText('Не вдалося підготувати місяць послуг')
    ).toBeInTheDocument()
    expect(mockPreview).toBeUndefined()
  })

  it('passes the placeholder month when its service has to be created', async () => {
    services = [AUGUST]
    await openDuplicate()
    await setFields({ monthService: SEPTEMBER_PLACEHOLDER })

    await openPreview()

    await expectSeptemberPreview(SEPTEMBER._id)
  })

  it('keeps the placeholder month for a not yet created provider', async () => {
    await openDuplicate()
    await setFields({ domain: 'new::Provider' })
    await setFields({
      company: 'company',
      monthService: SEPTEMBER_PLACEHOLDER,
    })

    await openPreview()

    await expectSeptemberPreview(SEPTEMBER_PLACEHOLDER)
  })
})
