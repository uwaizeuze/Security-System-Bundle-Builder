import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_VARIANT,
  getQuantityLimit,
  isStepId,
  isVariantId,
  products,
  productsById,
  reviewOrder,
  steps,
  validateCatalogue,
  type Product,
} from './catalogue'
import {
  STORAGE_KEY,
  getInitialConfiguration,
  readConfiguration,
  validateConfiguration,
  writeConfiguration,
} from './persistence'
import { formatMoney, getGroupedReviewItems, getSelectedLineItems, getTotals } from './pricing'
import {
  activeVariantId,
  getProductQuantity,
  getStepSelectedCount,
  getVariantQuantity,
  syncIncludedProducts,
  withQuantity,
} from './selection'
import { useBundleStore } from './store'

describe('catalogue and pricing', () => {
  it('validates the catalogue and keeps expected step and review ordering', () => {
    expect(steps.map((s) => s.id)).toEqual(['cameras', 'plan', 'sensors', 'accessories'])
    expect(reviewOrder).toEqual(['cameras', 'sensors', 'accessories', 'plan'])
    expect(isStepId('cameras')).toBe(true)
    expect(isStepId('unknown')).toBe(false)
    expect(products.length).toBe(9)
    expect(isVariantId(productsById.get('cam-v4')!, 'white')).toBe(true)
    expect(isVariantId(productsById.get('cam-v4')!, DEFAULT_VARIANT)).toBe(false)
    expect(isVariantId(productsById.get('duo-cam-doorbell')!, DEFAULT_VARIANT)).toBe(true)
  })

  it('rejects malformed catalogue definitions', () => {
    const base: Product = {
      id: 'test-cam',
      stepId: 'cameras',
      name: 'Test Cam',
      description: 'Desc',
      details: 'Details',
      image: '/a.webp',
      price: 1000,
    }
    expect(() => validateCatalogue([])).toThrow()
    expect(() => validateCatalogue([base, base])).toThrow()
    expect(() => validateCatalogue([{ ...base, id: 'Bad_ID' }])).toThrow()
    expect(() => validateCatalogue([{ ...base, price: -1 }])).toThrow()
    expect(() => validateCatalogue([{ ...base, price: 2000, compareAt: 1000 }])).toThrow()
    expect(() => validateCatalogue([{ ...base, maxQuantity: 0 }])).toThrow()
    expect(() => validateCatalogue([{ ...base, order: -1 }])).toThrow()
    expect(() => validateCatalogue([{ ...base, interval: 'year' as unknown as 'month' }])).toThrow()
    expect(() => validateCatalogue([{ ...base, includedWith: 'missing' }])).toThrow()
    expect(() =>
      validateCatalogue([
        {
          ...base,
          variants: [
            { id: 'white', name: 'White', image: '/w.webp' },
            { id: 'white', name: 'White 2', image: '/w2.webp' },
          ],
        },
      ]),
    ).toThrow()
    expect(() =>
      validateCatalogue([
        {
          ...base,
          variants: [{ id: DEFAULT_VARIANT, name: 'Default', image: '/d.webp' }],
        },
      ]),
    ).toThrow()
  })

  it('calculates the initial seeded bundle totals accurately in integer cents', () => {
    const initial = getInitialConfiguration()
    const totals = getTotals(initial.selections)

    expect(totals.subtotal).toBe(17790)
    expect(totals.compareAtTotal).toBe(24582)
    expect(totals.recurring).toBe(999)
    expect(totals.recurringCompareAt).toBe(1299)
    expect(totals.shipping).toBe(0)
    expect(totals.shippingCompareAt).toBe(599)
    expect(totals.total).toBe(18789)
    expect(totals.originalTotal).toBe(26480)
    expect(totals.savings).toBe(7691)
    expect(totals.quantity).toBe(9)

    expect(formatMoney(totals.total)).toBe('$187.89')
    expect(formatMoney(totals.originalTotal)).toBe('$264.80')
    expect(formatMoney(totals.savings)).toBe('$76.91')
    expect(formatMoney(0)).toBe('$0.00')
  })

  it('avoids floating-point drift on multi-unit line items and handles empty or plan-only carts', () => {
    const twoCams = { 'cam-v4': { white: 2 } }
    const [line] = getSelectedLineItems(twoCams)
    expect(line.lineTotal).toBe(5596)
    expect(formatMoney(line.lineTotal)).toBe('$55.96')

    const emptyTotals = getTotals({})
    expect(emptyTotals).toEqual({
      subtotal: 0,
      compareAtTotal: 0,
      shipping: 0,
      shippingCompareAt: 0,
      total: 0,
      originalTotal: 0,
      savings: 0,
      recurring: 0,
      recurringCompareAt: 0,
      quantity: 0,
    })

    const planOnlyTotals = getTotals({ 'cam-unlimited': { default: 1 } })
    expect(planOnlyTotals.shippingCompareAt).toBe(0)
    expect(planOnlyTotals.total).toBe(999)
    expect(planOnlyTotals.recurring).toBe(999)
    expect(planOnlyTotals.savings).toBe(300)
  })

  it('groups selected review items in review category order and omits empty groups', () => {
    const grouped = getGroupedReviewItems({
      'cam-v4': { white: 2, black: 3 },
      'cam-unlimited': { default: 1 },
    })
    expect(grouped.map((g) => g.id)).toEqual(['cameras', 'plan'])
    expect(grouped[0].items).toHaveLength(2)
    expect(grouped[0].items.map((i) => i.variantId)).toEqual(['white', 'black'])
  })
})

describe('selection helpers', () => {
  it('tracks independent variants and counts distinct products per step', () => {
    let selections = withQuantity({}, 'cam-v4', 'white', 2)
    selections = withQuantity(selections, 'cam-v4', 'black', 3)
    expect(getVariantQuantity(selections, 'cam-v4', 'white')).toBe(2)
    expect(getVariantQuantity(selections, 'cam-v4', 'black')).toBe(3)
    expect(getVariantQuantity(selections, 'cam-v4', 'gray')).toBe(0)
    expect(getProductQuantity(selections, 'cam-v4')).toBe(5)
    expect(getStepSelectedCount(selections, 'cameras')).toBe(1)

    selections = withQuantity(selections, 'cam-pan-v3', 'white', 1)
    expect(getStepSelectedCount(selections, 'cameras')).toBe(2)

    const unchanged = withQuantity(selections, 'cam-v4', 'white', 2)
    expect(unchanged).toBe(selections)

    const cleared = withQuantity(selections, 'cam-v4', 'black', 0)
    expect(getVariantQuantity(cleared, 'cam-v4', 'black')).toBe(0)
    expect(getVariantQuantity(cleared, 'cam-v4', 'white')).toBe(2)
  })

  it('synchronizes included sense-hub with motion-sensor selection', () => {
    const withSensor = syncIncludedProducts({ 'motion-sensor': { default: 2 } })
    expect(getVariantQuantity(withSensor, 'sense-hub', DEFAULT_VARIANT)).toBe(1)

    const withoutSensor = syncIncludedProducts({ 'sense-hub': { default: 1 } })
    expect(getVariantQuantity(withoutSensor, 'sense-hub', DEFAULT_VARIANT)).toBe(0)
  })

  it('resolves fallback active variant safely', () => {
    const camV4 = productsById.get('cam-v4')!
    const doorbell = productsById.get('duo-cam-doorbell')!
    expect(activeVariantId(camV4, {})).toBe('white')
    expect(activeVariantId(camV4, { 'cam-v4': 'invalid' })).toBe('white')
    expect(activeVariantId(camV4, { 'cam-v4': 'black' })).toBe('black')
    expect(activeVariantId(doorbell, {})).toBe(DEFAULT_VARIANT)
  })
})

describe('persistence and validation', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('round-trips a valid configuration and ignores removed catalogue products', () => {
    const config = getInitialConfiguration()
    expect(writeConfiguration(config)).toBe(true)
    expect(readConfiguration()).toEqual(config)

    const withRemoved = validateConfiguration({
      expandedStepId: 'sensors',
      activeVariants: { 'cam-v4': 'black', 'removed-cam': 'white' },
      selections: {
        'cam-v4': { black: 2 },
        'removed-cam': { white: 3 },
        'motion-sensor': { default: 1 },
      },
    })
    expect(withRemoved).toEqual({
      expandedStepId: 'sensors',
      activeVariants: { 'cam-v4': 'black' },
      selections: {
        'cam-v4': { black: 2 },
        'motion-sensor': { default: 1 },
        'sense-hub': { default: 1 },
      },
    })
  })

  it('rejects corrupted storage, unsupported versions, and invalid quantities', () => {
    expect(readConfiguration()).toBeNull()

    localStorage.setItem(STORAGE_KEY, '{"version":')
    expect(readConfiguration()).toBeNull()

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 2, configuration: getInitialConfiguration() }),
    )
    expect(readConfiguration()).toBeNull()

    expect(validateConfiguration(null)).toBeNull()
    expect(
      validateConfiguration({
        expandedStepId: 'invalid-step',
        activeVariants: {},
        selections: {},
      }),
    ).toBeNull()
    expect(
      validateConfiguration({
        expandedStepId: 'cameras',
        activeVariants: { 'cam-v4': 'purple' },
        selections: {},
      }),
    ).toBeNull()
    expect(
      validateConfiguration({
        expandedStepId: 'cameras',
        activeVariants: {},
        selections: { 'cam-v4': { white: -1 } },
      }),
    ).toBeNull()
    expect(
      validateConfiguration({
        expandedStepId: 'cameras',
        activeVariants: {},
        selections: { 'cam-v4': { white: 1.5 } },
      }),
    ).toBeNull()
    expect(
      validateConfiguration({
        expandedStepId: 'cameras',
        activeVariants: {},
        selections: { 'cam-unlimited': { default: 2 } },
      }),
    ).toBeNull()
  })

  it('fails gracefully when browser storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    expect(readConfiguration()).toBeNull()

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    })
    expect(writeConfiguration(getInitialConfiguration())).toBe(false)
  })
})

describe('zustand store actions', () => {
  beforeEach(() => {
    localStorage.clear()
    useBundleStore.setState(getInitialConfiguration())
  })

  it('maintains independent variant quantities and clamps invalid updates', () => {
    const store = useBundleStore.getState()
    store.setActiveVariant('cam-v4', 'black')
    expect(useBundleStore.getState().activeVariants['cam-v4']).toBe('black')
    expect(getVariantQuantity(useBundleStore.getState().selections, 'cam-v4', 'black')).toBe(0)

    store.incrementQuantity('cam-v4', 'black')
    store.incrementQuantity('cam-v4', 'black')
    store.incrementQuantity('cam-v4', 'black')
    expect(getVariantQuantity(useBundleStore.getState().selections, 'cam-v4', 'black')).toBe(3)
    expect(getVariantQuantity(useBundleStore.getState().selections, 'cam-v4', 'white')).toBe(1)

    store.setQuantity('cam-v4', 'white', -5)
    expect(getVariantQuantity(useBundleStore.getState().selections, 'cam-v4', 'white')).toBe(0)

    // Cannot directly mutate included product or exceed maxQuantity
    store.setQuantity('sense-hub', DEFAULT_VARIANT, 0)
    expect(
      getVariantQuantity(useBundleStore.getState().selections, 'sense-hub', DEFAULT_VARIANT),
    ).toBe(1)

    store.setQuantity('cam-unlimited', DEFAULT_VARIANT, 5)
    expect(
      getVariantQuantity(useBundleStore.getState().selections, 'cam-unlimited', DEFAULT_VARIANT),
    ).toBe(getQuantityLimit(productsById.get('cam-unlimited')!))

    // Ignores NaN / non-integer
    store.setQuantity('cam-v4', 'black', Number.NaN)
    expect(getVariantQuantity(useBundleStore.getState().selections, 'cam-v4', 'black')).toBe(3)

    store.removeSelection('cam-v4', 'black')
    expect(getVariantQuantity(useBundleStore.getState().selections, 'cam-v4', 'black')).toBe(0)
  })

  it('navigates steps and restores only explicitly saved configuration', () => {
    const store = useBundleStore.getState()
    store.goToNextStep()
    expect(useBundleStore.getState().expandedStepId).toBe('plan')
    store.goToNextStep()
    expect(useBundleStore.getState().expandedStepId).toBe('sensors')
    store.goToNextStep()
    expect(useBundleStore.getState().expandedStepId).toBe('accessories')
    store.goToNextStep()
    expect(useBundleStore.getState().expandedStepId).toBeNull()

    store.setExpandedStep('plan')
    store.setQuantity('cam-v4', 'black', 2)
    expect(store.saveConfiguration()).toBe(true)

    // Unsaved edits
    store.setExpandedStep('cameras')
    store.setQuantity('cam-v4', 'black', 5)
    expect(store.restoreConfiguration()).toBe(true)
    expect(useBundleStore.getState().expandedStepId).toBe('plan')
    expect(getVariantQuantity(useBundleStore.getState().selections, 'cam-v4', 'black')).toBe(2)

    // Empty storage falls back to initial configuration
    localStorage.clear()
    expect(store.restoreConfiguration()).toBe(false)
    expect(useBundleStore.getState().expandedStepId).toBe('cameras')
  })
})
