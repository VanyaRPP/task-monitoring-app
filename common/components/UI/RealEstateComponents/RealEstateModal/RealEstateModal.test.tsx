import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import RealEstateModal from './index'
import userEvent from '@testing-library/user-event'
import { Form, Input } from 'antd'

const editRealEstateMock = jest.fn().mockResolvedValue({ data: {} })
const addRealEstateMock = jest.fn().mockResolvedValue({ data: {} })

jest.mock('@common/api/realestateApi/realestate.api', () => ({
  useAddRealEstateMutation: () => [addRealEstateMock, { isLoading: false }],
  useEditRealEstateMutation: () => [editRealEstateMock, { isLoading: false }],
}))

jest.mock('@common/api/customServicesApi/customServices.api', () => ({
  useGetCustomServicesQuery: () => ({ data: { data: [] } }),
  useGetCustomServicesByDomainQuery: () => ({ data: { data: [] } }),
}))

jest.mock('../../ModalWindow', () => ({
  __esModule: true,
  default: ({ children, onCancel, onOk }: any) => (
    <div>
      {children}
      <button onClick={onCancel}>Відміна</button>
      <button onClick={onOk}>Зберегти</button>
    </div>
  ),
}))

let capturedForm: any = null
let registerFormFields = false
jest.mock('./RealEstateForm', () => ({
  __esModule: true,
  default: ({ form }: any) => {
    capturedForm = form
    if (!registerFormFields) return <div data-testid="real-estate-form" />
    return (
      <Form form={form}>
        {['domain', 'street', 'companyName', 'description', 'totalArea'].map(
          (name) => (
            <Form.Item key={name} name={name}>
              <Input />
            </Form.Item>
          )
        )}
      </Form>
    )
  },
}))

const companyA = {
  _id: 'a1',
  domain: { _id: 'd1' },
  street: { _id: 'streetA' },
  companyName: 'Компанія А',
} as any

const companyB = {
  _id: 'b1',
  domain: { _id: 'd1' },
  street: { _id: 'streetB' },
  companyName: 'Компанія Б',
} as any

const companyC = {
  _id: 'c1',
  domain: { _id: 'd1' },
  street: { _id: 'streetA' },
  companyName: 'Компанія А',
  description: 'опис',
  totalArea: 42,
} as any

const renderEdit = (currentRealEstate = companyC) =>
  render(
    <RealEstateModal
      chosenRealEstate={null}
      closeModal={jest.fn()}
      currentRealEstate={currentRealEstate}
      editable
    />
  )

const save = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }))
  await waitFor(() => expect(editRealEstateMock).toHaveBeenCalled())
  return editRealEstateMock.mock.lastCall[0]
}

describe('RealEstateModal — стан форми редагування', () => {
  afterEach(() => {
    jest.clearAllMocks()
    capturedForm = null
  })

  it('відкриття форми редагування компанії відображає актуальні дані', () => {
    render(
      <RealEstateModal
        chosenRealEstate={null}
        closeModal={jest.fn()}
        currentRealEstate={companyA}
        editable
      />
    )

    expect(capturedForm.getFieldValue('street')).toBe('streetA')
    expect(capturedForm.getFieldValue('companyName')).toBe('Компанія А')
  })

  it('повторне відкриття/перемикання на іншу компанію не переносить застарілу адресу з попереднього редагування', () => {
    const { rerender } = render(
      <RealEstateModal
        chosenRealEstate={null}
        closeModal={jest.fn()}
        currentRealEstate={companyA}
        editable
      />
    )
    expect(capturedForm.getFieldValue('street')).toBe('streetA')

    // Компанія редагування змінилась (наприклад, клік "Редагувати" по іншому
    // рядку) без розмонтування самої модалки.
    rerender(
      <RealEstateModal
        chosenRealEstate={null}
        closeModal={jest.fn()}
        currentRealEstate={companyB}
        editable
      />
    )

    expect(capturedForm.getFieldValue('street')).toBe('streetB')
    expect(capturedForm.getFieldValue('companyName')).toBe('Компанія Б')
  })

  it('значення полів із попереднього редагування не переносяться в наступне відкриття (скидання при закритті)', () => {
    const closeModal = jest.fn()
    render(
      <RealEstateModal
        chosenRealEstate={null}
        closeModal={closeModal}
        currentRealEstate={companyA}
        editable
      />
    )
    expect(capturedForm.getFieldValue('street')).toBe('streetA')

    fireEvent.click(screen.getByText('Відміна'))

    expect(capturedForm.getFieldValue('street')).toBeUndefined()
    expect(capturedForm.getFieldValue('companyName')).toBeUndefined()
    expect(closeModal).toHaveBeenCalledTimes(1)
  })

  it('домен ("Домен") скидається після закриття форми', () => {
    render(
      <RealEstateModal
        chosenRealEstate={null}
        closeModal={jest.fn()}
        currentRealEstate={companyA}
        editable
      />
    )
    expect(capturedForm.getFieldValue('domain')).toBe('d1')

    fireEvent.click(screen.getByText('Відміна'))

    expect(capturedForm.getFieldValue('domain')).toBeUndefined()
  })

  it('після повторного відкриття для тієї ж компанії відображається її актуальний домен, а не порожнє/чуже значення', () => {
    const { rerender } = render(
      <RealEstateModal
        chosenRealEstate={null}
        closeModal={jest.fn()}
        currentRealEstate={companyA}
        editable
      />
    )
    expect(capturedForm.getFieldValue('domain')).toBe('d1')

    fireEvent.click(screen.getByText('Відміна'))
    expect(capturedForm.getFieldValue('domain')).toBeUndefined()

    // Модалка розмонтовується і монтується заново — типова поведінка при
    // повторному відкритті через умовний рендер у Header.tsx.
    rerender(<></>)
    rerender(
      <RealEstateModal
        chosenRealEstate={null}
        closeModal={jest.fn()}
        currentRealEstate={companyA}
        editable
      />
    )

    expect(capturedForm.getFieldValue('domain')).toBe('d1')
  })
})

const setFormValues = (values: Record<string, any>) =>
  act(() => {
    capturedForm.setFieldsValue(values)
  })

describe('RealEstateModal — Company Street', () => {
  beforeEach(() => {
    registerFormFields = true
  })

  afterEach(() => {
    jest.clearAllMocks()
    capturedForm = null
    registerFormFields = false
  })

  it('After the street is cleaned, the company is left without a street (street: null)', async () => {
    renderEdit()
    expect(capturedForm.getFieldValue('street')).toBe('streetA')

    setFormValues({ street: undefined })
    const payload = await save()

    expect(payload.street).toBeNull()
  })

  it('After cleaning the street, other company data remains unchanged', async () => {
    renderEdit()

    setFormValues({ street: undefined })
    const payload = await save()

    expect(payload).toMatchObject({
      _id: 'c1',
      domain: 'd1',
      companyName: 'Компанія А',
      description: 'опис',
    })
  })

  it(' saves the updated street', async () => {
    renderEdit()

    setFormValues({ street: 'streetB' })
    const payload = await save()

    expect(payload.street).toBe('streetB')
  })

  it(" adds a street to a company that doesn't have one", async () => {
    renderEdit({ ...companyC, street: null })

    setFormValues({ street: 'streetB' })
    const payload = await save()

    expect(payload.street).toBe('streetB')
  })

  it('After reopening a company without a street, the street field is empty', () => {
    renderEdit({ ...companyC, street: null })

    expect(capturedForm.getFieldValue('street')).toBeUndefined()
    expect(capturedForm.getFieldValue('companyName')).toBe('Компанія А')
  })

  it('creates a company without a street', async () => {
    render(
      <RealEstateModal
        chosenRealEstate={{ domain: 'd1' }}
        closeModal={jest.fn()}
        editable
      />
    )
    setFormValues({ companyName: 'Нова', street: undefined })

    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }))
    await waitFor(() => expect(addRealEstateMock).toHaveBeenCalled())

    expect(addRealEstateMock.mock.lastCall[0]).toMatchObject({
      domain: 'd1',
      companyName: 'Нова',
      street: null,
    })
  })
})
