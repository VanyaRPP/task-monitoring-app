import { useGetDomainsQuery } from '@common/api/domainApi/domain.api'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DebtCalculationContext, IDebtCalculationContext } from './'
import DebtCalculationHeader from './Header'

jest.mock('@common/api/domainApi/domain.api', () => ({
  useGetDomainsQuery: jest.fn(),
}))
// Not under test here.
jest.mock('./CreatePayments', () => () => null)
jest.mock('./PrintPreview', () => () => null)
jest.mock('./BuildingTariffs', () => () => null)
jest.mock('./useExportExcel', () => ({
  useExportExcel: () => ({ exportExcel: jest.fn(), isExporting: false }),
}))
// The modal has its own tests; here only what it is given and reports back.
jest.mock(
  'next/dynamic',
  () => () =>
    function CompanyModalStub({ chosenRealEstate, onCreated }) {
      return (
        <button
          type="button"
          onClick={() => onCreated({ _id: 'c-new', street: undefined })}
        >
          save company of {chosenRealEstate.domain}
        </button>
      )
    }
)

const setCompanyId = jest.fn()

const renderHeader = (domainId?: string): void => {
  const value = {
    domainId,
    setDomainId: jest.fn(),
    allowedDomainIds: ['d-1'],
    companies: [],
    setCompanyId,
    annualRatePercent: 3,
    inflationMethod: 'monthly',
    excludedPeriods: [],
    setExcludedPeriods: jest.fn(),
  } as unknown as IDebtCalculationContext

  render(
    <DebtCalculationContext.Provider value={value}>
      <DebtCalculationHeader />
    </DebtCalculationContext.Provider>
  )
}

describe('adding a company from the debt calculation', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(useGetDomainsQuery).mockReturnValue({
      data: [{ _id: 'd-1', name: 'ОСББ' }],
    } as unknown as ReturnType<typeof useGetDomainsQuery>)
  })

  it('opens the company form for the domain and selects what was saved', async () => {
    renderHeader('d-1')

    await userEvent.click(screen.getByRole('combobox', { name: 'Компанія' }))
    await userEvent.click(
      screen.getByRole('button', { name: /Додати компанію/ })
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'save company of d-1' })
    )

    expect(setCompanyId).toHaveBeenCalledWith('c-new')
  })

  it('cannot be reached until a domain is chosen', () => {
    renderHeader()

    expect(screen.getByRole('combobox', { name: 'Компанія' })).toBeDisabled()
    expect(
      screen.queryByRole('button', { name: /Додати компанію/ })
    ).not.toBeInTheDocument()
  })
})
