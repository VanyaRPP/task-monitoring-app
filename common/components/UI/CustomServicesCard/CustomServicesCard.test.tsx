import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import '@testing-library/jest-dom'
import { Form } from 'antd'
import CustomServicesCard from './index'
import { Roles } from '@utils/constants'

jest.mock('@common/api/userApi/user.api', () => ({
  useGetCurrentUserQuery: jest.fn(),
}))

jest.mock('@utils/helpers', () => ({
  inputNumberParser: jest.fn((v) => v),
  isAdminCheck: jest.fn(
    (roles?: string[]) =>
      !!roles?.includes('GlobalAdmin') || !!roles?.includes('DomainAdmin')
  ),
}))

jest.mock('antd', () => {
  const actual = jest.requireActual('antd')
  const React = require('react')
  const MockSelect = ({
    options = [],
    value = [],
    onChange,
    placeholder,
    popupRender,
  }: any) =>
    React.createElement(
      'div',
      { 'data-testid': 'mock-select' },
      placeholder &&
        React.createElement(
          'span',
          { 'data-testid': 'placeholder' },
          placeholder
        ),
      popupRender && popupRender(null),
      options.map((o: any) =>
        React.createElement(
          'button',
          {
            key: o.value,
            type: 'button',
            onClick: () => onChange?.([...value, o.value]),
          },
          o.label
        )
      )
    )
  return { ...actual, Select: MockSelect }
})

const mockUseGetCurrentUserQuery = require('@common/api/userApi/user.api')
  .useGetCurrentUserQuery as jest.Mock
// Kept for the tests that need the form to actually react to typing.
const realUseWatch = Form.useWatch
const useWatchSpy = jest.spyOn(Form, 'useWatch')

const ALL_CUSTOM_SERVICES = [
  { _id: '1', label: 'Послуга 1', fieldName: 'service1' },
]

const renderWithForm = (ui: React.ReactElement) => {
  const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [form] = Form.useForm()
    return <Form form={form}>{children}</Form>
  }
  return render(ui, { wrapper: Wrapper })
}

describe('CustomServicesCard', () => {
  const setFieldValueMock = jest.fn()
  const defaultMockUser = { data: { roles: [Roles.DOMAIN_ADMIN] } }

  beforeEach(() => {
    mockUseGetCurrentUserQuery.mockReturnValue(defaultMockUser)
    useWatchSpy.mockReturnValue([])
    setFieldValueMock.mockClear()
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  test('renders add button when not disabled and not service form', () => {
    renderWithForm(
      <CustomServicesCard
        form={{ setFieldValue: setFieldValueMock }}
        allCustomServices={ALL_CUSTOM_SERVICES}
        disabled={false}
        isServiceForm={false}
      />
    )

    expect(screen.getByText('Індивідуальні послуги')).toBeInTheDocument()
  })

  test('auto-populates all services with null price on init', () => {
    renderWithForm(
      <CustomServicesCard
        form={{ setFieldValue: setFieldValueMock }}
        allCustomServices={ALL_CUSTOM_SERVICES}
        disabled={false}
        skipAutoPopulate={false}
      />
    )

    expect(setFieldValueMock).toHaveBeenCalledWith('customServices', [
      {
        _id: '1',
        label: 'Послуга 1',
        fieldName: 'service1',
        price: null,
      },
    ])
  })

  test('clears all services when "Скасувати вибір" is clicked', () => {
    useWatchSpy.mockReturnValue([
      { _id: '1', label: 'Послуга 1', fieldName: 'service1', price: 100 },
    ])

    renderWithForm(
      <CustomServicesCard
        form={{ setFieldValue: setFieldValueMock }}
        allCustomServices={ALL_CUSTOM_SERVICES}
        disabled={false}
      />
    )

    fireEvent.click(screen.getByText('Скасувати вибір'))

    expect(setFieldValueMock).toHaveBeenCalledWith('customServices', [])
  })

  test('adds custom service from dropdown with null price', () => {
    renderWithForm(
      <CustomServicesCard
        form={{ setFieldValue: setFieldValueMock }}
        allCustomServices={ALL_CUSTOM_SERVICES}
        disabled={false}
        isServiceForm={false}
      />
    )

    fireEvent.click(screen.getByText('Послуга 1'))

    expect(setFieldValueMock).toHaveBeenCalledWith('customServices', [
      {
        _id: '1',
        label: 'Послуга 1',
        fieldName: 'service1',
        price: null,
      },
    ])
  })

  test('marks allServices=true when every service is selected', () => {
    renderWithForm(
      <CustomServicesCard
        form={{ setFieldValue: setFieldValueMock }}
        allCustomServices={ALL_CUSTOM_SERVICES}
        disabled={false}
        isServiceForm={false}
      />
    )

    // auto-populate selects all → the company opted into "all services"
    expect(setFieldValueMock).toHaveBeenCalledWith('allServices', true)
  })

  test('marks allServices=false when the selection is cleared', () => {
    useWatchSpy.mockReturnValue([
      { _id: '1', label: 'Послуга 1', fieldName: 'service1', price: 100 },
    ])

    renderWithForm(
      <CustomServicesCard
        form={{ setFieldValue: setFieldValueMock }}
        allCustomServices={ALL_CUSTOM_SERVICES}
        disabled={false}
        isServiceForm={false}
      />
    )

    fireEvent.click(screen.getByText('Скасувати вибір'))

    expect(setFieldValueMock).toHaveBeenCalledWith('allServices', false)
  })

  test('does not touch allServices in a service form', () => {
    renderWithForm(
      <CustomServicesCard
        form={{ setFieldValue: setFieldValueMock }}
        allCustomServices={ALL_CUSTOM_SERVICES}
        disabled={false}
        isServiceForm={true}
      />
    )

    const touchedAllServices = setFieldValueMock.mock.calls.some(
      ([field]) => field === 'allServices'
    )
    expect(touchedAllServices).toBe(false)
  })

  test('toggles split note bar next to service name without affecting price input', () => {
    const Wrapper: React.FC = () => {
      const [form] = Form.useForm()
      return (
        <Form
          form={form}
          initialValues={{
            customServices: [
              {
                _id: '1',
                label: 'Послуга 1',
                fieldName: 'service1',
                price: 10,
              },
            ],
          }}
        >
          <CustomServicesCard
            form={form}
            allCustomServices={ALL_CUSTOM_SERVICES}
            disabled={false}
            isServiceForm={false}
            skipAutoPopulate={true}
          />
        </Form>
      )
    }

    useWatchSpy.mockReturnValue([
      { _id: '1', label: 'Послуга 1', fieldName: 'service1', price: 10 },
    ])

    render(<Wrapper />)

    expect(screen.getByTestId('toggle-note-Послуга 1')).toBeInTheDocument()
    expect(screen.queryByTestId('note-group-Послуга 1')).not.toBeInTheDocument()
    expect(screen.getByPlaceholderText('Введіть значення')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('toggle-note-Послуга 1'))
    expect(screen.getByTestId('note-group-Послуга 1')).toBeInTheDocument()
    expect(screen.getByTestId('note-Послуга 1')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Введіть значення')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('collapse-note-Послуга 1'))
    expect(screen.queryByTestId('note-group-Послуга 1')).not.toBeInTheDocument()
    expect(screen.getByTestId('toggle-note-Послуга 1')).toBeInTheDocument()
  })

  test('auto-opens split note bar when service already has a saved note', () => {
    const Wrapper: React.FC = () => {
      const [form] = Form.useForm()
      return (
        <Form
          form={form}
          initialValues={{
            customServices: [
              {
                _id: '1',
                label: 'Послуга 1',
                fieldName: 'service1',
                price: 10,
                note: 'Важлива умова',
              },
            ],
          }}
        >
          <CustomServicesCard
            form={form}
            allCustomServices={ALL_CUSTOM_SERVICES}
            disabled={false}
            isServiceForm={false}
            skipAutoPopulate={true}
          />
        </Form>
      )
    }

    useWatchSpy.mockReturnValue([
      {
        _id: '1',
        label: 'Послуга 1',
        fieldName: 'service1',
        price: 10,
        note: 'Важлива умова',
      },
    ])

    render(<Wrapper />)

    expect(screen.getByTestId('note-group-Послуга 1')).toBeInTheDocument()
    expect(screen.getByTestId('note-Послуга 1')).toHaveValue('Важлива умова')
  })

  test('does not show note controls in service form mode', () => {
    const Wrapper: React.FC = () => {
      const [form] = Form.useForm()
      return (
        <Form
          form={form}
          initialValues={{
            customServices: [
              {
                _id: '1',
                label: 'Послуга 1',
                fieldName: 'service1',
                price: 10,
              },
            ],
          }}
        >
          <CustomServicesCard
            form={form}
            allCustomServices={ALL_CUSTOM_SERVICES}
            disabled={false}
            isServiceForm={true}
            skipAutoPopulate={true}
          />
        </Form>
      )
    }

    useWatchSpy.mockReturnValue([
      { _id: '1', label: 'Послуга 1', fieldName: 'service1', price: 10 },
    ])

    render(<Wrapper />)

    expect(
      screen.queryByTestId('toggle-note-Послуга 1')
    ).not.toBeInTheDocument()
    expect(screen.queryByTestId('note-group-Послуга 1')).not.toBeInTheDocument()
  })

  test('renders icon-only note button with "Додати примітку" tooltip when empty', async () => {
    const Wrapper: React.FC = () => {
      const [form] = Form.useForm()
      return (
        <Form
          form={form}
          initialValues={{
            customServices: [
              {
                _id: '1',
                label: 'Послуга 1',
                fieldName: 'service1',
                price: 10,
              },
            ],
          }}
        >
          <CustomServicesCard
            form={form}
            allCustomServices={ALL_CUSTOM_SERVICES}
            disabled={false}
            isServiceForm={false}
            skipAutoPopulate={true}
          />
        </Form>
      )
    }

    useWatchSpy.mockReturnValue([
      { _id: '1', label: 'Послуга 1', fieldName: 'service1', price: 10 },
    ])

    render(<Wrapper />)

    const toggleBtn = screen.getByTestId('toggle-note-Послуга 1')
    expect(toggleBtn).toHaveTextContent('')
    fireEvent.mouseEnter(toggleBtn)
    expect(await screen.findByText('Додати примітку')).toBeInTheDocument()
  })

  test('shows saved note text in tooltip when hovering collapsed note icon', async () => {
    const Wrapper: React.FC = () => {
      const [form] = Form.useForm()
      return (
        <Form
          form={form}
          initialValues={{
            customServices: [
              {
                _id: '1',
                label: 'Послуга 1',
                fieldName: 'service1',
                price: 10,
                note: 'Рядок 1\nРядок 2',
              },
            ],
          }}
        >
          <CustomServicesCard
            form={form}
            allCustomServices={ALL_CUSTOM_SERVICES}
            disabled={false}
            isServiceForm={false}
            skipAutoPopulate={true}
          />
        </Form>
      )
    }

    useWatchSpy.mockReturnValue([
      {
        _id: '1',
        label: 'Послуга 1',
        fieldName: 'service1',
        price: 10,
        note: 'Рядок 1\nРядок 2',
      },
    ])

    render(<Wrapper />)

    fireEvent.click(screen.getByTestId('collapse-note-Послуга 1'))
    const toggleBtn = screen.getByTestId('toggle-note-Послуга 1')
    expect(toggleBtn).toHaveTextContent('')
    fireEvent.mouseEnter(toggleBtn)

    const tooltipContent = await screen.findByTestId('note-tooltip-content')
    expect(tooltipContent.textContent).toBe('Рядок 1\nРядок 2')
  })
})

const REFERENCE = 100.8

const rows = (inflation: number | null) => [
  { _id: 'rent', label: 'Оренда', fieldName: 'rentPrice', price: 25 },
  {
    _id: 'infl',
    label: 'Індекс інфляції',
    fieldName: 'inflicionPrice',
    price: inflation,
  },
]

const renderCard = (
  inflation: number | null,
  reference: number | null = REFERENCE
) => {
  const Wrapper = () => {
    const [form] = Form.useForm()
    return (
      <Form form={form} initialValues={{ customServices: rows(inflation) }}>
        <CustomServicesCard
          form={form}
          isServiceForm
          inflationReference={reference}
        />
      </Form>
    )
  }
  return render(<Wrapper />)
}

const inflationInput = () =>
  screen.getByLabelText('Індекс інфляції') as HTMLInputElement
const isMarked = () =>
  !!inflationInput()
    .closest('.ant-input-number')
    ?.className.includes('overriddenInput')
const hint = () => screen.queryByText(/Індекс змінено вручну/)

describe('CustomServicesCard: overridden inflation index', () => {
  beforeEach(() => {
    mockUseGetCurrentUserQuery.mockReturnValue({
      data: { roles: [Roles.DOMAIN_ADMIN] },
    })
    useWatchSpy.mockImplementation(realUseWatch)
  })

  it('does not mark an index equal to the reference', () => {
    renderCard(REFERENCE)

    expect(isMarked()).toBe(false)
    expect(hint()).not.toBeInTheDocument()
  })

  it('marks an index that differs from the reference and names the reference', () => {
    renderCard(101.5)

    expect(isMarked()).toBe(true)
    expect(hint()).toHaveTextContent(`Значення довідника: ${REFERENCE}`)
  })

  it('does not mark an empty index, which is still to be filled', () => {
    renderCard(null)

    expect(isMarked()).toBe(false)
  })

  it('does not mark anything when the month has no reference value', () => {
    renderCard(101.5, null)

    expect(isMarked()).toBe(false)
  })

  it('marks the value as soon as it is edited away from the reference', async () => {
    renderCard(REFERENCE)

    await userEvent.clear(inflationInput())
    await userEvent.type(inflationInput(), '102')

    await waitFor(() => expect(isMarked()).toBe(true))
  })

  it('drops the mark once the reference value is typed back', async () => {
    renderCard(101.5)

    await userEvent.clear(inflationInput())
    await userEvent.type(inflationInput(), String(REFERENCE))

    await waitFor(() => expect(isMarked()).toBe(false))
    expect(hint()).not.toBeInTheDocument()
  })

  it('restores the reference value with the reset button', async () => {
    renderCard(101.5)

    await userEvent.click(
      screen.getByRole('button', { name: 'Повернути значення довідника' })
    )

    await waitFor(() => expect(inflationInput().value).toBe(String(REFERENCE)))
    expect(isMarked()).toBe(false)
  })

  it('never marks other services', () => {
    renderCard(101.5)

    const rent = screen.getByLabelText('Оренда')
    expect(rent.closest('.ant-input-number')?.className).not.toContain(
      'overriddenInput'
    )
  })
})
