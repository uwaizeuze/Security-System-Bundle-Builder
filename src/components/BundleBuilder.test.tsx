import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../app/App'
import { getInitialConfiguration, useBundleStore } from '../domain'

function resetStore() {
  localStorage.clear()
  useBundleStore.setState(getInitialConfiguration())
}

describe('BundleBuilder and ReviewPanel integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    resetStore()
  })

  it('renders the initial seeded configuration with Step 1 open and accurate counts', () => {
    render(<App />)

    const step1 = screen.getByRole('button', { name: /^step 1 of 4/i })
    const step2 = screen.getByRole('button', { name: /^step 2 of 4/i })
    expect(step1).toHaveAttribute('aria-expanded', 'true')
    expect(step1).toHaveTextContent('2 selected')
    expect(step2).toHaveAttribute('aria-expanded', 'false')

    const camV4 = screen.getByRole('article', { name: 'Wyze Cam v4' })
    const floodlight = screen.getByRole('article', { name: 'Wyze Cam Floodlight v2' })
    const doorbell = screen.getByRole('article', { name: 'Wyze Duo Cam Doorbell' })

    expect(camV4).toHaveAttribute('data-selected', 'true')
    expect(camV4).toHaveTextContent('Save 22%')
    expect(floodlight).toHaveAttribute('data-selected', 'false')

    // Products without discount labels or variants must not render empty placeholders
    expect(within(doorbell).queryByText(/save /i)).not.toBeInTheDocument()
    expect(within(doorbell).queryByRole('group', { name: /variant/i })).not.toBeInTheDocument()
    expect(within(doorbell).queryByRole('radio')).not.toBeInTheDocument()

    const review = screen.getByRole('complementary', { name: 'Your security system' })
    expect(review).toHaveTextContent('$187.89')
    expect(review).toHaveTextContent('$264.80')
    expect(review).toHaveTextContent('$76.91')
  })

  it('follows the mandatory independent variant interaction and bidirectional review sync', async () => {
    const user = userEvent.setup()
    render(<App />)

    const camV4 = screen.getByRole('article', { name: 'Wyze Cam v4' })
    const review = screen.getByRole('complementary', { name: 'Your security system' })
    const step1 = screen.getByRole('button', { name: /^step 1 of 4/i })

    // 1-2: White starts at 1, increase to 2
    expect(within(camV4).getByLabelText('Wyze Cam v4 White quantity')).toHaveTextContent('1')
    await user.click(
      within(camV4).getByRole('button', { name: 'Increase Wyze Cam v4 White quantity' }),
    )
    expect(within(camV4).getByLabelText('Wyze Cam v4 White quantity')).toHaveTextContent('2')

    // 3-4: Switch to Black, verify quantity is 0 and decrement is disabled
    await user.click(within(camV4).getByRole('radio', { name: 'Black' }))
    expect(within(camV4).getByLabelText('Wyze Cam v4 Black quantity')).toHaveTextContent('0')
    expect(
      within(camV4).getByRole('button', { name: 'Decrease Wyze Cam v4 Black quantity' }),
    ).toBeDisabled()

    // 5-6: Increase Black to 3, verify Review shows White x2 and Black x3 and step counts distinct products (2 selected)
    const incBlack = within(camV4).getByRole('button', {
      name: 'Increase Wyze Cam v4 Black quantity',
    })
    await user.click(incBlack)
    await user.click(incBlack)
    await user.click(incBlack)

    expect(within(review).getByLabelText('Wyze Cam v4 White quantity')).toHaveTextContent('2')
    expect(within(review).getByLabelText('Wyze Cam v4 Black quantity')).toHaveTextContent('3')
    expect(step1).toHaveTextContent('2 selected')

    // 7-8: Switch back to White, verify card still shows 2
    await user.click(within(camV4).getByRole('radio', { name: 'White' }))
    expect(within(camV4).getByLabelText('Wyze Cam v4 White quantity')).toHaveTextContent('2')

    // 9-10: Decrease Black from the review panel, switch back to Black and verify synchronized
    await user.click(
      within(review).getByRole('button', { name: 'Decrease Wyze Cam v4 Black quantity' }),
    )
    await user.click(within(camV4).getByRole('radio', { name: 'Black' }))
    expect(within(camV4).getByLabelText('Wyze Cam v4 Black quantity')).toHaveTextContent('2')

    // Decreasing Black to 0 removes only Black review line while keeping White
    const decReviewBlack = within(review).getByRole('button', {
      name: 'Decrease Wyze Cam v4 Black quantity',
    })
    await user.click(decReviewBlack)
    await user.click(decReviewBlack)
    expect(within(review).queryByLabelText('Wyze Cam v4 Black quantity')).not.toBeInTheDocument()
    expect(within(review).getByLabelText('Wyze Cam v4 White quantity')).toHaveTextContent('2')
  })

  it('supports accordion keyboard navigation, Next transitions, and sensor hub inclusion', async () => {
    const user = userEvent.setup()
    render(<App />)

    const step1 = screen.getByRole('button', { name: /^step 1 of 4/i })
    const step2 = screen.getByRole('button', { name: /^step 2 of 4/i })
    const step3 = screen.getByRole('button', { name: /^step 3 of 4/i })
    const step4 = screen.getByRole('button', { name: /^step 4 of 4/i })

    step1.focus()
    await user.keyboard('{ArrowDown}')
    expect(step2).toHaveFocus()
    await user.keyboard('{End}')
    expect(step4).toHaveFocus()
    await user.keyboard('{Home}')
    expect(step1).toHaveFocus()

    // Navigate via Next button to Step 2 (Plan)
    await user.click(screen.getByRole('button', { name: 'Next: Choose your plan' }))
    expect(step2).toHaveAttribute('aria-expanded', 'true')
    const camUnlimited = screen.getByRole('article', { name: 'Cam Unlimited' })
    expect(
      within(camUnlimited).getByRole('button', { name: 'Increase Cam Unlimited quantity' }),
    ).toBeDisabled()

    // Navigate to Step 3 (Sensors) and remove Motion Sensor -> Sense Hub is also removed
    await user.click(screen.getByRole('button', { name: 'Next: Choose your sensors' }))
    expect(step3).toHaveAttribute('aria-expanded', 'true')
    const motionSensor = screen.getByRole('article', { name: 'Wyze Sense Motion Sensor' })
    const decSensor = within(motionSensor).getByRole('button', {
      name: 'Decrease Wyze Sense Motion Sensor quantity',
    })
    await user.click(decSensor)
    await user.click(decSensor)

    const senseHub = screen.getByRole('article', { name: 'Wyze Sense Hub' })
    expect(senseHub).toHaveAttribute('data-selected', 'false')
    expect(senseHub).toHaveTextContent('With sensors')
    expect(step3).not.toHaveTextContent('selected')
  })

  it('opens and closes Learn More and Checkout dialogs with keyboard focus management', async () => {
    const user = userEvent.setup()
    render(<App />)

    const learnMore = screen.getByRole('button', { name: 'Learn more about Wyze Cam v4' })
    await user.click(learnMore)
    const infoDialog = screen.getByRole('dialog', { name: 'Wyze Cam v4' })
    expect(infoDialog).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(learnMore).toHaveFocus()

    const checkout = screen.getByRole('button', { name: /^checkout/i })
    await user.click(checkout)
    const checkoutDialog = screen.getByRole('dialog', { name: 'Your checkout summary' })
    expect(checkoutDialog).toHaveTextContent('$187.89')
    expect(checkoutDialog).toHaveTextContent('$9.99/month')
    expect(checkoutDialog).toHaveTextContent(/frontend prototype/i)

    // Tabbing wraps inside the modal dialog
    const closeBtn = within(checkoutDialog).getByRole('button', { name: 'Close dialog' })
    const backBtn = within(checkoutDialog).getByRole('button', { name: 'Back to my system' })
    await user.tab()
    expect(closeBtn).toHaveFocus()
    await user.tab()
    expect(backBtn).toHaveFocus()
    await user.tab()
    expect(closeBtn).toHaveFocus()
    await user.tab({ shift: true })
    expect(backBtn).toHaveFocus()

    await user.click(backBtn)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(checkout).toHaveFocus()

    // Guarantee stamp uses valid img role with descriptive label
    expect(screen.getByRole('img', { name: /100% satisfaction guarantee/i })).toBeInTheDocument()
  })

  it('shows save success feedback and handles storage errors without fake success', async () => {
    const user = userEvent.setup()
    render(<App />)

    const saveButton = screen.getByRole('button', { name: /save my system for later/i })
    await user.click(saveButton)
    const status = screen.getByText(/saved on this device/i)
    expect(status).toHaveAttribute('role', 'status')

    // Subsequent edit clears stale saved feedback
    const camV4 = screen.getByRole('article', { name: 'Wyze Cam v4' })
    await user.click(
      within(camV4).getByRole('button', { name: 'Increase Wyze Cam v4 White quantity' }),
    )
    expect(status).toHaveTextContent('')

    // Storage failure shows error message instead of success
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    })
    await user.click(saveButton)
    expect(status).toHaveTextContent(/unable to save/i)
    expect(status).toHaveClass('save-feedback-error')
  })

  it('disables checkout and hides shipping row when all items are removed', async () => {
    useBundleStore.setState({
      ...getInitialConfiguration(),
      selections: {},
    })
    render(<App />)

    const review = screen.getByRole('complementary', { name: 'Your security system' })
    expect(review).toHaveTextContent(/your system is empty/i)
    expect(within(review).queryByText('Fast Shipping')).not.toBeInTheDocument()
    expect(within(review).getByRole('button', { name: /^checkout/i })).toBeDisabled()
  })
})
