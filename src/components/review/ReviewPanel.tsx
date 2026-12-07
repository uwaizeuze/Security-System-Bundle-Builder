import { useId, useState } from 'react'
import { Check, Truck } from 'lucide-react'
import {
  formatMoney,
  getSelectedLineItems,
  getTotals,
  reviewCategories,
  useBundleStore,
} from '../../domain'
import { QuantityStepper } from '../ui/QuantityStepper'
import { Dialog } from '../ui/Dialog'

type ReviewItem = ReturnType<typeof getSelectedLineItems>[number]

function Guarantee() {
  return (
    <div className="guarantee">
      <div
        className="guarantee-stamp"
        role="img"
        aria-label="100% satisfaction guarantee, 30-day returns"
      >
        <div aria-hidden="true">
          <span>30-DAY RETURNS</span>
          <strong>100%</strong>
          <b>
            satisfaction
            <br />
            guarantee
          </b>
          <span>★ ★ ★</span>
        </div>
      </div>
      <div className="guarantee-copy">
        <strong>30-day hassle-free returns</strong>
        <p>If you’re not totally in love with the product, we will refund you 100%.</p>
      </div>
    </div>
  )
}

function ReviewLine({ line }: { line: ReviewItem }) {
  const interval = line.product.interval === 'month' ? '/mo' : ''
  return (
    <li className="review-row" data-testid={`review-${line.product.id}-${line.variantId}`}>
      <span className="review-photo">
        <img src={line.image} alt="" width="44" height="44" />
      </span>
      <div className="review-name">
        <span>{line.product.name}</span>
        {line.variantName && <small>{line.variantName}</small>}
      </div>
      <QuantityStepper product={line.product} variantId={line.variantId} compact />
      <div className="review-price">
        {line.originalLineTotal > line.lineTotal && (
          <s>
            {formatMoney(line.originalLineTotal)}
            {interval}
          </s>
        )}
        <strong>{line.lineTotal === 0 ? 'FREE' : formatMoney(line.lineTotal) + interval}</strong>
      </div>
    </li>
  )
}

function CheckoutSummary({ lines, onClose }: { lines: ReviewItem[]; onClose: () => void }) {
  const selections = useBundleStore((s) => s.selections)
  const totals = getTotals(selections)
  const shipsHardware = lines.some((line) => !line.product.interval)
  return (
    <Dialog title="Your checkout summary" onClose={onClose}>
      <p className="checkout-intro">
        Review your configured security system. This frontend prototype does not place an order or
        charge you.
      </p>
      <ul className="checkout-items">
        {lines.map((line) => (
          <li key={line.product.id + '/' + line.variantId}>
            <img src={line.image} alt="" width="36" height="36" />
            <span>
              {line.product.name}
              {line.variantName && <small>{line.variantName}</small>}
            </span>
            <span>×{line.quantity}</span>
            <strong>
              {line.lineTotal === 0 ? 'FREE' : formatMoney(line.lineTotal)}
              {line.product.interval && '/mo'}
            </strong>
          </li>
        ))}
      </ul>
      {shipsHardware && (
        <div className="checkout-shipping">
          <span>Shipping</span>
          <strong>FREE</strong>
        </div>
      )}
      <div className="checkout-total">
        <strong>Due today</strong>
        <strong>{formatMoney(totals.total)}</strong>
      </div>
      {totals.recurring > 0 && (
        <p className="checkout-note">
          Includes your first month. Your plan renews at {formatMoney(totals.recurring)}/month.
        </p>
      )}
      <button className="primary-action" onClick={onClose}>
        Back to my system
      </button>
    </Dialog>
  )
}

export function ReviewPanel() {
  const selections = useBundleStore((s) => s.selections)
  const saveConfiguration = useBundleStore((s) => s.saveConfiguration)
  const [saveStatus, setSaveStatus] = useState<{
    state: typeof selections
    ok: boolean
    message: string
  } | null>(null)
  const [checkingOut, setCheckingOut] = useState(false)
  const heading = useId()
  const lines = getSelectedLineItems(selections)
  const totals = getTotals(selections)
  const shipsHardware = lines.some((line) => !line.product.interval)
  const activeVariants = useBundleStore((s) => s.activeVariants)
  const expandedStepId = useBundleStore((s) => s.expandedStepId)
  const [savedUi, setSavedUi] = useState({ activeVariants, expandedStepId })

  function save() {
    const saved = saveConfiguration()
    setSaveStatus({
      state: selections,
      ok: saved,
      message: saved
        ? 'Your system has been saved on this device.'
        : 'Unable to save on this device. Check your browser storage settings and try again.',
    })
    setSavedUi({ activeVariants, expandedStepId })
  }
  const hasCurrentFeedback =
    saveStatus?.state === selections &&
    savedUi.activeVariants === activeVariants &&
    savedUi.expandedStepId === expandedStepId
  const currentMessage = hasCurrentFeedback ? saveStatus?.message : ''
  return (
    <aside id="review" className="review-panel" aria-labelledby={heading} tabIndex={-1}>
      <div className="review-detail">
        <p className="section-eyebrow">Review</p>
        <h2 id={heading}>Your security system</h2>
        <p className="review-intro">
          Review your personalized protection system designed to keep what matters most safe.
        </p>
        {!lines.length && (
          <p className="empty-review">Your system is empty. Choose a product to get started.</p>
        )}
        {reviewCategories.map((category) => {
          const items = lines.filter((line) => line.product.stepId === category.id)
          return (
            items.length > 0 && (
              <section className="review-group" key={category.id} aria-label={category.title}>
                <h3>{category.title}</h3>
                <ul>
                  {items.map((line) => (
                    <ReviewLine key={line.product.id + '/' + line.variantId} line={line} />
                  ))}
                </ul>
              </section>
            )
          )
        })}
        {shipsHardware && (
          <div className="shipping-row">
            <span className="review-photo shipping-icon">
              <Truck size={25} strokeWidth={1.65} aria-hidden="true" />
            </span>
            <span>Fast Shipping</span>
            <div className="review-price">
              {totals.shippingCompareAt > 0 && <s>{formatMoney(totals.shippingCompareAt)}</s>}
              <strong>{totals.shipping ? formatMoney(totals.shipping) : 'FREE'}</strong>
            </div>
          </div>
        )}
      </div>
      <div className="review-bottom">
        <div className="offer-and-total">
          <Guarantee />
          <div className="amount-block">
            {totals.total > 0 && (
              <span className="financing">
                as low as {formatMoney(Math.ceil(totals.total / 12))}/mo
              </span>
            )}
            <div className="due-today">
              <span className="due-label">Due today</span>
              <span className="amounts">
                {totals.originalTotal > totals.total && <s>{formatMoney(totals.originalTotal)}</s>}
                <strong>{formatMoney(totals.total)}</strong>
              </span>
            </div>
          </div>
        </div>
        <p className="bundle-savings" aria-live="polite">
          {totals.savings > 0 && (
            <>
              <Check aria-hidden="true" size={14} /> You’re saving {formatMoney(totals.savings)} on
              your security bundle!
            </>
          )}
        </p>
        <button
          className="primary-action"
          onClick={() => setCheckingOut(true)}
          disabled={!lines.length}
        >
          Checkout
        </button>
        <button className="save-action" onClick={save}>
          Save my system for later
        </button>
        <p
          className={
            hasCurrentFeedback && !saveStatus?.ok
              ? 'save-feedback save-feedback-error'
              : 'save-feedback'
          }
          role="status"
        >
          {currentMessage}
        </p>
      </div>
      {checkingOut && <CheckoutSummary lines={lines} onClose={() => setCheckingOut(false)} />}
    </aside>
  )
}
