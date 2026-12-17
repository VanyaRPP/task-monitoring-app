import { expect } from '@jest/globals'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

jest.mock('react-redux', () => ({
  useSelector: jest.fn((selector) =>
    selector({ sidebar: { collapsed: false, forcedOpenKeys: [] } })
  ),
  useDispatch: () => jest.fn(),
}))

jest.mock('@utils/helpers', () => ({
  isAdminCheck: () => false,
}))

import DashboardTour from '@components/DashboardPage/DashboardTour'

// First step title of the tour — used to detect whether the tour is open.
const FIRST_STEP = 'Платежі'

// Mimics the floating "?" button of the dashboard page.
const TourWithButton = () => {
  const [showTour, setShowTour] = useState(false)
  return (
    <>
      <button onClick={() => setShowTour(true)}>?</button>
      <DashboardTour
        isVisible={showTour}
        onClose={() => setShowTour(false)}
        isManualStart={true}
        userRoles={[]}
      />
    </>
  )
}

describe('<DashboardTour />', () => {
  beforeEach(() => {
    localStorage.clear()
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('does not appear on the first render', () => {
    render(<DashboardTour userRoles={[]} />)

    expect(screen.queryByText(FIRST_STEP)).not.toBeInTheDocument()
  })

  it('does not start on its own even after a delay', () => {
    render(<DashboardTour userRoles={[]} />)

    act(() => {
      jest.advanceTimersByTime(5000)
    })

    expect(screen.queryByText(FIRST_STEP)).not.toBeInTheDocument()
    expect(localStorage.length).toBe(0)
  })

  it('appears after the button is clicked', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
    render(<TourWithButton />)

    expect(screen.queryByText(FIRST_STEP)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '?' }))

    act(() => {
      jest.advanceTimersByTime(500)
    })

    expect(await screen.findByText(FIRST_STEP)).toBeInTheDocument()
  })
})
