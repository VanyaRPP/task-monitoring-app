import React from 'react'
import { render, screen } from '@testing-library/react'
import ServicesTable from './Table'
import { useDeleteServiceMutation } from '@common/api/serviceApi/service.api'

jest.mock('@common/api/serviceApi/service.api', () => ({
  useDeleteServiceMutation: jest.fn(),
}))

jest.mock('next/router', () => ({
  useRouter: jest.fn(() => ({ pathname: '/dashboard' })),
}))

jest.mock('antd', () => {
  const React = require('react')
  const actual = jest.requireActual('antd')
  return {
    ...actual,
    Tooltip: ({
      title,
      children,
    }: {
      title: React.ReactNode
      children: React.ReactNode
    }) =>
      React.createElement(
        React.Fragment,
        null,
        React.createElement('span', { 'data-testid': 'tooltip-title' }, title),
        children
      ),
  }
})

const setWidths = (scrollWidth: number, clientWidth: number) => {
  Object.defineProperty(HTMLElement.prototype, 'scrollWidth', {
    configurable: true,
    value: scrollWidth,
  })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    value: clientWidth,
  })
}

const baseProps = {
  setCurrentService: jest.fn(),
  setServiceActions: jest.fn(),
  serviceActions: { edit: false, preview: false },
  isLoading: false,
  isError: false,
  filter: {},
  setFilter: jest.fn(),
  setSelectedServices: jest.fn(),
  customServices: [],
  user: { roles: [] },
  domainsFilter: { domainsFilter: [] },
  streetsFilter: { streetsFilter: [] },
  dateFilters: { yearFilter: [], monthFilter: [] },
}

describe('ServicesTable domain name', () => {
  beforeEach(() => {
    ;(useDeleteServiceMutation as jest.Mock).mockReturnValue([
      jest.fn(),
      { isLoading: false },
    ])
  })

  afterEach(() => {
    delete (HTMLElement.prototype as any).scrollWidth
    delete (HTMLElement.prototype as any).clientWidth
  })

  it('renders a short domain name in full with no tooltip', () => {
    setWidths(50, 50)
    render(
      <ServicesTable
        {...(baseProps as any)}
        services={{
          data: [
            {
              _id: '1',
              domain: { _id: 'd1', name: 'Rozetka' },
              date: '2026-09-01',
            },
          ],
          total: 1,
        }}
      />
    )

    expect(screen.getAllByText('Rozetka').length).toBeGreaterThan(0)
    const tooltipTexts = screen
      .queryAllByTestId('tooltip-title')
      .map((el) => el.textContent)
    expect(tooltipTexts).not.toContain('Rozetka')
  })

  it('truncates a long domain name and exposes it via tooltip', () => {
    setWidths(300, 50)
    const longName =
      'Товариство з обмеженою відповідальністю "Інноваційні рішення для бізнесу"'
    render(
      <ServicesTable
        {...(baseProps as any)}
        services={{
          data: [
            {
              _id: '1',
              domain: { _id: 'd1', name: longName },
              date: '2026-09-01',
            },
          ],
          total: 1,
        }}
      />
    )

    expect(screen.getAllByTestId('tooltip-title')[0]).toHaveTextContent(
      longName
    )
  })
})

describe('ServicesTable overridden inflation index', () => {
  const SEPTEMBER = '2026-09-01T12:00:00.000Z'
  const OCTOBER = '2026-10-01T12:00:00.000Z'
  const reference = { '2026-09': 100.4, '2026-10': 101.2 }

  beforeEach(() => {
    ;(useDeleteServiceMutation as jest.Mock).mockReturnValue([
      jest.fn(),
      { isLoading: false },
    ])
  })

  const service = (_id: string, date: string, inflicionPrice: number) => ({
    _id,
    domain: { _id: 'd1', name: 'ОСББ' },
    street: { _id: `s-${_id}`, address: `вул. ${_id}` },
    date,
    inflicionPrice,
  })

  const renderTable = (data: ReturnType<typeof service>[]) =>
    render(
      <ServicesTable
        {...(baseProps as any)}
        services={{ data, total: data.length }}
        inflationReference={reference}
      />
    )

  const marked = () =>
    Array.from(document.querySelectorAll('[data-overridden="true"]')).map(
      (el) => el.textContent
    )

  it('marks only the service whose index differs from the reference', () => {
    renderTable([
      service('a', SEPTEMBER, 101.9),
      service('b', SEPTEMBER, 100.4),
    ])

    expect(marked()).toEqual(['101.9'])
    expect(screen.getByText('100.4')).not.toHaveAttribute('data-overridden')
  })

  it('compares each service against the reference of its own month', () => {
    renderTable([
      service('sep', SEPTEMBER, 101.2),
      service('oct', OCTOBER, 101.2),
    ])

    expect(marked()).toEqual(['101.2'])
  })

  it('marks nothing when every service uses the reference', () => {
    renderTable([service('a', SEPTEMBER, 100.4), service('b', OCTOBER, 101.2)])

    expect(marked()).toEqual([])
  })

  it('marks the inflation custom-service column too', () => {
    render(
      <ServicesTable
        {...(baseProps as any)}
        customServices={[
          { _id: 'cs', name: 'Індекс', fieldName: 'inflicionPrice' },
        ]}
        services={{
          data: [
            {
              ...service('a', SEPTEMBER, 0),
              customServices: [
                { _id: 'cs', fieldName: 'inflicionPrice', price: 102 },
              ],
            },
          ],
          total: 1,
        }}
        inflationReference={reference}
      />
    )

    expect(marked()).toHaveLength(1)
  })
})
