import { expect } from '@jest/globals'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import InvoiceTour from '@components/AddPaymentModal/InvoiceTour'

// First step title of the tour — used to detect whether the tour is open.
const FIRST_STEP = 'Надавач послуг'

// Mimics the "?" button of AddPaymentModal: every click bumps startSignal.
const TourWithButton = () => {
  const [signal, setSignal] = useState(0)
  return (
    <>
      <button onClick={() => setSignal((n) => n + 1)}>?</button>
      <InvoiceTour startSignal={signal} />
    </>
  )
}

describe('<InvoiceTour />', () => {
  beforeEach(() => {
    localStorage.clear()
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('does not appear on the first render', () => {
    render(<InvoiceTour />)

    expect(screen.queryByText(FIRST_STEP)).not.toBeInTheDocument()
  })

  it('does not start on its own even after a delay', () => {
    render(<InvoiceTour />)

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

    expect(await screen.findByText(FIRST_STEP)).toBeInTheDocument()
  })
})
