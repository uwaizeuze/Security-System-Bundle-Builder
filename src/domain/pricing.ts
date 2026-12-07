import { DEFAULT_VARIANT, products, reviewOrder, type Product } from './catalogue'
import { getVariantQuantity, type Selections } from './selection'

export interface LineItem {
  product: Product
  variantId: string
  variantName?: string
  image: string
  quantity: number
  price: number
  compareAt: number
  lineTotal: number
  originalLineTotal: number
}

export function getSelectedLineItems(selections: Selections): LineItem[] {
  const lines: LineItem[] = []
  for (const product of products) {
    for (const variant of product.variants ?? [undefined]) {
      const variantId = variant?.id ?? DEFAULT_VARIANT
      const quantity = getVariantQuantity(selections, product.id, variantId)
      if (!quantity) continue
      const price = variant?.price ?? product.price
      const compareAt = variant?.compareAt ?? product.compareAt ?? price
      lines.push({
        product,
        variantId,
        variantName: variant?.name,
        image: variant?.image ?? product.image,
        quantity,
        price,
        compareAt,
        lineTotal: price * quantity,
        originalLineTotal: compareAt * quantity,
      })
    }
  }
  return lines
}

export function getGroupedReviewItems(selections: Selections) {
  const lines = getSelectedLineItems(selections)
  return reviewOrder
    .map((id) => ({ id, items: lines.filter((line) => line.product.stepId === id) }))
    .filter((group) => group.items.length > 0)
}

export function getTotals(selections: Selections) {
  let subtotal = 0,
    compareAtTotal = 0,
    recurring = 0,
    recurringCompareAt = 0,
    quantity = 0
  let shipsHardware = false
  for (const line of getSelectedLineItems(selections)) {
    quantity += line.quantity
    if (line.product.interval) {
      recurring += line.lineTotal
      recurringCompareAt += line.originalLineTotal
    } else {
      shipsHardware = true
      subtotal += line.lineTotal
      compareAtTotal += line.originalLineTotal
    }
  }
  const shipping = 0
  const shippingCompareAt = shipsHardware ? 599 : 0
  const total = subtotal + shipping + recurring
  const originalTotal = compareAtTotal + shippingCompareAt + recurringCompareAt
  return {
    subtotal,
    compareAtTotal,
    shipping,
    shippingCompareAt,
    total,
    originalTotal,
    savings: Math.max(0, originalTotal - total),
    recurring,
    recurringCompareAt,
    quantity,
  }
}

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export const formatMoney = (cents: number) => currency.format(cents / 100)
