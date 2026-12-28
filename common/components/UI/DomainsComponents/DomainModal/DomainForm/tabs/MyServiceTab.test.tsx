import { render, screen } from '@testing-library/react'
import { Form } from 'antd'
import MyServicesTab from './MyServicesTab'

jest.mock('@components/UI/Reusable/ServicesSelect', () => () => null)

jest.mock('../DomainsServices', () => () => null)

jest.mock('../DomainAreaCalc', () => ({
  __esModule: true,
  default: () => <div data-testid="area-calculation-card" />,
}))

const Harness = ({
  shouldShowAreaCalculation,
}: {
  shouldShowAreaCalculation: boolean
}) => {
  const [form] = Form.useForm()

  return (
    <Form form={form}>
      <MyServicesTab
        form={form}
        editable={true}
        setIsValueChanged={() => undefined}
        shouldShowAreaCalculation={shouldShowAreaCalculation}
      />
    </Form>
  )
}

describe('MyServicesTab', () => {
  it('renders AreaCalculationCard when shouldShowAreaCalculation is true', () => {
    render(<Harness shouldShowAreaCalculation={true} />)

    expect(screen.getByTestId('area-calculation-card')).toBeInTheDocument()
  })

  it('does not render AreaCalculationCard when shouldShowAreaCalculation is false', () => {
    render(<Harness shouldShowAreaCalculation={false} />)

    expect(
      screen.queryByTestId('area-calculation-card')
    ).not.toBeInTheDocument()
  })

  it('updates AreaCalculationCard visibility when shouldShowAreaCalculation changes', () => {
    const { rerender } = render(<Harness shouldShowAreaCalculation={false} />)
    expect(
      screen.queryByTestId('area-calculation-card')
    ).not.toBeInTheDocument()

    rerender(<Harness shouldShowAreaCalculation={true} />)
    expect(screen.getByTestId('area-calculation-card')).toBeInTheDocument()

    rerender(<Harness shouldShowAreaCalculation={false} />)
    expect(
      screen.queryByTestId('area-calculation-card')
    ).not.toBeInTheDocument()
  })
})
