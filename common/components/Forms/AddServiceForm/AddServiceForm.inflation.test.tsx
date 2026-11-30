import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Form, FormInstance } from 'antd'
import AddServiceForm from './index'
import type { IService } from '@common/api/serviceApi/service.api.types'

const REFERENCE = 100.4

let mockCatalog: { fieldName: string; name: string; _id: string }[] = []

jest.mock('@common/api/customServicesApi/customServices.api', () => ({
  useGetCustomServicesByDomainQuery: () => ({
    data: { data: [{ groupName: 'Основні', services: mockCatalog }] },
  }),
}))
jest.mock('@common/api/inflationIndexApi/inflationIndex.api', () => ({
  useGetInflationIndexesQuery: () => ({
    data: [{ year: 2026, month: 9, value: 100.4 }],
  }),
}))
jest.mock('@common/api/userApi/user.api', () => ({
  useGetCurrentUserQuery: () => ({ data: { roles: ['DomainAdmin'] } }),
}))
jest.mock('@modules/hooks/useService', () => ({
  usePreviousMonthService: () => ({ previousMonth: undefined }),
}))
jest.mock('@components/UI/Reusable/DomainsSelect', () => () => null)
jest.mock('@components/UI/Reusable/AddressesSelect', () => () => null)
jest.mock('@components/Losses/LossesCollapse', () => ({
  LossesCollapse: () => null,
}))

const SEPTEMBER = '2026-09-01T12:00:00.000Z'

const rent = { _id: 'rent', label: 'Оренда', fieldName: 'rentPrice', price: 25 }
const inflationRow = (price: number) => ({
  _id: 'infl',
  label: 'Інфляція',
  fieldName: 'inflicionPrice',
  price,
})

const service = (over: Record<string, unknown>): IService =>
  ({
    _id: 'svc',
    domain: { _id: 'd1' },
    street: { _id: 's1' },
    date: SEPTEMBER,
    ...over,
  }) as unknown as IService

function renderForm(props: {
  currentService?: IService
  draft?: Partial<IService>
}) {
  let instance: FormInstance
  const Wrapper = () => {
    const [form] = Form.useForm()
    instance = form
    return (
      <AddServiceForm
        form={form}
        edit={!!props.currentService}
        currentService={props.currentService}
        draft={props.draft}
        setIsValueChanged={jest.fn()}
      />
    )
  }
  render(<Wrapper />)
  return () => instance
}

const indexInput = () =>
  screen.getByLabelText('Індекс інфляції') as HTMLInputElement
const rowInput = () => screen.getByLabelText('Інфляція') as HTMLInputElement
const isMarked = (input: HTMLElement) =>
  !!input.closest('.ant-input-number')?.className.includes('overriddenInput')

const retype = async (input: HTMLElement, value: string) => {
  await userEvent.clear(input)
  await userEvent.type(input, value)
}

beforeEach(() => {
  mockCatalog = []
})

describe('AddServiceForm: «Індекс інфляції» field', () => {
  it('is editable for a service whose domain has no «Інфляція» service', async () => {
    renderForm({
      currentService: service({
        inflicionPrice: 101.1,
        customServices: [rent],
      }),
    })

    await waitFor(() => expect(indexInput().value).toBe('101.1'))
    expect(screen.queryByLabelText('Інфляція')).not.toBeInTheDocument()
  })

  it('is not marked while the service uses the reference value', async () => {
    renderForm({
      currentService: service({
        inflicionPrice: REFERENCE,
        customServices: [rent],
      }),
    })

    await waitFor(() => expect(indexInput().value).toBe(String(REFERENCE)))
    expect(isMarked(indexInput())).toBe(false)
    expect(screen.queryByText(/Індекс змінено вручну/)).not.toBeInTheDocument()
  })

  it('marks an overridden index and restores the reference on reset', async () => {
    renderForm({
      currentService: service({ inflicionPrice: 130, customServices: [rent] }),
    })

    await waitFor(() => expect(isMarked(indexInput())).toBe(true))
    expect(screen.getByText(/Індекс змінено вручну/)).toHaveTextContent(
      `Значення довідника: ${REFERENCE}`
    )

    await userEvent.click(
      screen.getByRole('button', { name: 'Повернути значення довідника' })
    )

    await waitFor(() => expect(indexInput().value).toBe(String(REFERENCE)))
    expect(isMarked(indexInput())).toBe(false)
  })

  it('marks the value as it is typed and unmarks it when the reference is typed back', async () => {
    renderForm({
      currentService: service({
        inflicionPrice: REFERENCE,
        customServices: [rent],
      }),
    })
    await waitFor(() => expect(indexInput().value).toBe(String(REFERENCE)))

    await retype(indexInput(), '102')
    await waitFor(() => expect(isMarked(indexInput())).toBe(true))

    await retype(indexInput(), String(REFERENCE))
    await waitFor(() => expect(isMarked(indexInput())).toBe(false))
  })

  it('copies an edited index into the «Інфляція» row', async () => {
    const getForm = renderForm({
      currentService: service({
        inflicionPrice: REFERENCE,
        customServices: [rent, inflationRow(REFERENCE)],
      }),
    })
    await waitFor(() => expect(rowInput().value).toBe(String(REFERENCE)))

    await retype(indexInput(), '103.5')

    await waitFor(() => expect(rowInput().value).toBe('103.5'))
    expect(getForm().getFieldValue('inflicionPrice')).toBe(103.5)
  })

  it('copies an edited «Інфляція» row into the index', async () => {
    renderForm({
      currentService: service({
        inflicionPrice: REFERENCE,
        customServices: [rent, inflationRow(REFERENCE)],
      }),
    })
    await waitFor(() => expect(rowInput().value).toBe(String(REFERENCE)))

    await retype(rowInput(), '99.5')

    await waitFor(() => expect(indexInput().value).toBe('99.5'))
    expect(isMarked(indexInput())).toBe(true)
  })

  it('prefills a new service with the reference value', async () => {
    mockCatalog = [{ _id: 'rent', name: 'Оренда', fieldName: 'rentPrice' }]
    renderForm({ draft: { date: SEPTEMBER as unknown as Date } })

    await waitFor(() => expect(indexInput().value).toBe(String(REFERENCE)))
    expect(isMarked(indexInput())).toBe(false)
  })
})
