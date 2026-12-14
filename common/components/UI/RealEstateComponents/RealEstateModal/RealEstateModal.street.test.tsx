import { FormInstance } from 'antd'
import { render } from '@testing-library/react'
import { useEffect } from 'react'
import RealEstateModal from './index'

jest.mock('@common/api/realestateApi/realestate.api', () => ({
  useAddRealEstateMutation: () => [jest.fn(), { isLoading: false }],
  useEditRealEstateMutation: () => [jest.fn(), { isLoading: false }],
}))

jest.mock('@common/api/customServicesApi/customServices.api', () => ({
  useGetCustomServicesQuery: () => ({ data: { data: [] } }),
  useGetCustomServicesByDomainQuery: () => ({ data: { data: [] } }),
}))

jest.mock('../../ModalWindow', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

let capturedForm: FormInstance
// The address select picks a domain's only street by itself, and can do it
// before the modal fills the form: a child's effects run first.
jest.mock('./RealEstateForm', () => ({
  __esModule: true,
  default: function FormStub({ form }: { form: FormInstance }) {
    capturedForm = form
    useEffect(() => {
      form.setFieldValue('street', 'only-street')
    }, [form])
    return null
  },
}))

describe('RealEstateModal address of a new company', () => {
  it('keeps the address already picked when filling the form', () => {
    render(
      <RealEstateModal
        chosenRealEstate={{ domain: 'd1' }}
        closeModal={jest.fn()}
        editable
      />
    )

    expect(capturedForm.getFieldValue('street')).toBe('only-street')
  })
})
