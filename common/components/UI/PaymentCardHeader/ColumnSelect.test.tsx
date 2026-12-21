import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ColumnSelect } from './index'
import { ServiceName } from '@utils/constants'
import { getAvailableColumns } from './serviceFilter'

describe('ColumnSelect', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('uses the default columns if localStorage contains a corrupted value', async () => {
    localStorage.setItem('payments_columns', '{invalid json')

    const onSelect = jest.fn()
    const availableService = Object.keys(ServiceName).find(
      (value) => value !== 'custom'
    )
    expect(availableService).toBeDefined()

    const allowedServices = new Set([availableService as string])
    const expectedColumns = getAvailableColumns(allowedServices, [])

    render(
      <ColumnSelect onSelect={onSelect} allowedServices={allowedServices} />
    )
    await waitFor(() => {
      expect(onSelect).toHaveBeenLastCalledWith(expectedColumns)
    })
  })
})

describe('ColumnSelect — switching between domains', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  const domainA = new Set(['electricityPrice', 'maintenancePrice'])
  const domainB = new Set(['waterPrice'])

  it('does not select unavailable saved columns and preserves the saved selection', async () => {
    localStorage.setItem(
      'payments_columns',
      JSON.stringify(['electricityPrice'])
    )
    const onSelect = jest.fn()

    const { rerender } = render(
      <ColumnSelect onSelect={onSelect} allowedServices={domainA} />
    )
    await waitFor(() => {
      expect(onSelect).toHaveBeenLastCalledWith(['electricityPrice'])
    })

    rerender(<ColumnSelect onSelect={onSelect} allowedServices={domainB} />)
    await waitFor(() => {
      expect(onSelect).toHaveBeenLastCalledWith([])
    })

    rerender(<ColumnSelect onSelect={onSelect} allowedServices={domainA} />)
    await waitFor(() => {
      expect(onSelect).toHaveBeenLastCalledWith(['electricityPrice'])
    })
    expect(localStorage.getItem('payments_columns')).toBe(
      JSON.stringify(['electricityPrice'])
    )
  })

  it('shows only the available saved columns, without overwriting localStorage', async () => {
    const saved = ['electricityPrice', 'waterPrice']
    localStorage.setItem('payments_columns', JSON.stringify(saved))
    const onSelect = jest.fn()

    render(<ColumnSelect onSelect={onSelect} allowedServices={domainA} />)

    await waitFor(() => {
      expect(onSelect).toHaveBeenLastCalledWith(['electricityPrice'])
    })
    expect(localStorage.getItem('payments_columns')).toBe(JSON.stringify(saved))
  })
})

const openOptions = (): HTMLElement[] => {
  const open = Array.from(
    document.querySelectorAll<HTMLElement>('.ant-select-dropdown')
  ).filter((dropdown) => !dropdown.className.includes('hidden'))
  return Array.from(
    open.at(-1)?.querySelectorAll<HTMLElement>('.ant-select-item-option') ?? []
  )
}

const openDropdown = async (): Promise<void> => {
  await userEvent.click(screen.getByRole('combobox'))
}

const toggleOption = async (title: string): Promise<void> => {
  await openDropdown()
  const option = openOptions().find(
    (element) => element.getAttribute('title') === title
  )
  if (!option) throw new Error(`no option «${title}»`)
  await userEvent.click(option)
}

const toggleAll = async (): Promise<void> => {
  await openDropdown()
  await userEvent.click(screen.getByText('Послуги'))
}

const storedColumns = (): string[] =>
  JSON.parse(localStorage.getItem('payments_columns') ?? '[]')

describe('ColumnSelect — user changes the selection', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  const domainA = new Set([
    'electricityPrice',
    'maintenancePrice',
    'cleaningPrice',
  ])
  const domainB = new Set(['waterPrice', 'garbageCollectorPrice'])

  it('keeps columns hidden on this page when the user changes the selection', async () => {
    localStorage.setItem(
      'payments_columns',
      JSON.stringify(['electricityPrice', 'waterPrice'])
    )
    const onSelect = jest.fn()

    const { rerender } = render(
      <ColumnSelect onSelect={onSelect} allowedServices={domainA} />
    )
    await waitFor(() => {
      expect(onSelect).toHaveBeenLastCalledWith(['electricityPrice'])
    })

    await toggleOption('Утримання')

    expect(onSelect).toHaveBeenLastCalledWith([
      'electricityPrice',
      'maintenancePrice',
    ])
    expect(storedColumns()).toEqual(
      expect.arrayContaining([
        'electricityPrice',
        'maintenancePrice',
        'waterPrice',
      ])
    )

    rerender(<ColumnSelect onSelect={onSelect} allowedServices={domainB} />)
    await waitFor(() => {
      expect(onSelect).toHaveBeenLastCalledWith(['waterPrice'])
    })
  })

  it('selects all available columns on other pages after the user selected all', async () => {
    localStorage.setItem(
      'payments_columns',
      JSON.stringify(['electricityPrice'])
    )
    const onSelect = jest.fn()

    const { unmount } = render(
      <ColumnSelect onSelect={onSelect} allowedServices={domainA} />
    )
    await waitFor(() => {
      expect(onSelect).toHaveBeenLastCalledWith(['electricityPrice'])
    })

    await toggleAll()

    expect(onSelect).toHaveBeenLastCalledWith([
      'maintenancePrice',
      'electricityPrice',
      'cleaningPrice',
    ])
    unmount()

    const onSelectB = jest.fn()
    render(<ColumnSelect onSelect={onSelectB} allowedServices={domainB} />)
    await waitFor(() => {
      expect(onSelectB).toHaveBeenLastCalledWith([
        'waterPrice',
        'garbageCollectorPrice',
      ])
    })
  })

  it('falls back to the saved selection once the user deselects a column', async () => {
    localStorage.setItem(
      'payments_columns',
      JSON.stringify(['electricityPrice'])
    )
    const onSelect = jest.fn()

    const { rerender } = render(
      <ColumnSelect onSelect={onSelect} allowedServices={domainA} />
    )
    await waitFor(() => expect(onSelect).toHaveBeenCalled())

    await toggleAll()
    rerender(<ColumnSelect onSelect={onSelect} allowedServices={domainB} />)
    await waitFor(() => {
      expect(onSelect).toHaveBeenLastCalledWith([
        'waterPrice',
        'garbageCollectorPrice',
      ])
    })

    await toggleOption('Водопостачання')

    expect(onSelect).toHaveBeenLastCalledWith(['garbageCollectorPrice'])

    rerender(<ColumnSelect onSelect={onSelect} allowedServices={domainA} />)
    await waitFor(() => {
      expect(onSelect).toHaveBeenLastCalledWith([
        'maintenancePrice',
        'electricityPrice',
        'cleaningPrice',
      ])
    })
  })
})
