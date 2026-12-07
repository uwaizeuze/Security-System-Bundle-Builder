import catalogue from '../data/products.json'
import stepsData from '../data/steps.json'

export type StepId = 'cameras' | 'plan' | 'sensors' | 'accessories'

export interface StepDefinition {
  id: StepId
  title: string
  reviewTitle: string
  order: number
  reviewOrder: number
}

const VALID_STEP_IDS = new Set<string>(['cameras', 'plan', 'sensors', 'accessories'])

function validateSteps(raw: StepDefinition[]): StepDefinition[] {
  const ids = new Set(raw.map((step) => step.id))
  if (raw.length !== 4 || ids.size !== 4) {
    throw new Error('Steps configuration must define four unique steps.')
  }
  for (const step of raw) {
    if (!VALID_STEP_IDS.has(step.id) || !step.title || !step.reviewTitle) {
      throw new Error('A step definition is missing required metadata.')
    }
  }
  return [...raw].sort((a, b) => a.order - b.order)
}

const validatedSteps = validateSteps(stepsData as StepDefinition[])

export const steps: { id: StepId; title: string }[] = validatedSteps.map(({ id, title }) => ({
  id,
  title,
}))

export const reviewCategories: { id: StepId; title: string }[] = [...validatedSteps]
  .sort((a, b) => a.reviewOrder - b.reviewOrder)
  .map(({ id, reviewTitle }) => ({ id, title: reviewTitle }))

export const reviewOrder: StepId[] = reviewCategories.map((category) => category.id)

export interface Variant {
  id: string
  name: string
  image: string
  color?: string
  price?: number
  compareAt?: number
}

export interface Product {
  id: string
  stepId: StepId
  category?: string
  order?: number
  name: string
  description: string
  details: string
  image: string
  price: number
  compareAt?: number
  discountLabel?: string
  variants?: Variant[]
  maxQuantity?: number
  interval?: 'month'
  includedWith?: string
}

export const DEFAULT_VARIANT = 'default'
export const isStepId = (id: unknown): id is StepId => steps.some((step) => step.id === id)

function validatePrices(price: number, compareAt = price) {
  if (![price, compareAt].every((n) => Number.isSafeInteger(n) && n >= 0) || compareAt < price) {
    throw new Error(
      'Catalogue prices must be nonnegative integer cents and compare-at prices must cover the active price.',
    )
  }
}

export function validateCatalogue(items: Product[]) {
  const validId = (id: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)
  const ids = new Set(items.map((product) => product.id))
  if (!items.length || ids.size !== items.length) throw new Error('Product IDs must be unique.')
  for (const product of items) {
    if (
      !validId(product.id) ||
      !isStepId(product.stepId) ||
      !product.name ||
      !product.image ||
      !product.description ||
      !product.details
    ) {
      throw new Error('A catalogue product is missing required information.')
    }
    validatePrices(product.price, product.compareAt)
    if (
      product.maxQuantity !== undefined &&
      (!Number.isSafeInteger(product.maxQuantity) || product.maxQuantity < 1)
    ) {
      throw new Error('Invalid quantity limit.')
    }
    if (
      product.order !== undefined &&
      (!Number.isSafeInteger(product.order) || product.order < 0)
    ) {
      throw new Error('Invalid product display order.')
    }
    if (product.interval !== undefined && product.interval !== 'month') {
      throw new Error('Unknown billing interval.')
    }
    if (
      product.includedWith &&
      !items.some((item) => item.id === product.includedWith && !item.includedWith)
    ) {
      throw new Error('Included products must reference an independent product.')
    }
    if (product.variants) {
      const variants = product.variants
      if (!variants.length || new Set(variants.map((v) => v.id)).size !== variants.length) {
        throw new Error('Variant IDs must be unique within each product.')
      }
      for (const variant of variants) {
        if (
          !validId(variant.id) ||
          variant.id === DEFAULT_VARIANT ||
          !variant.image ||
          !variant.name
        ) {
          throw new Error('Invalid variant.')
        }
        validatePrices(variant.price ?? product.price, variant.compareAt ?? product.compareAt)
      }
    }
  }
  return items
    .map((product, index) => ({ product, index }))
    .sort((a, b) => (a.product.order ?? a.index) - (b.product.order ?? b.index))
    .map(({ product }) => product)
}

export const products = validateCatalogue(catalogue as Product[])
export const productsById = new Map(products.map((p) => [p.id, p]))

export const isVariantId = (p: Product, id: string) =>
  p.variants ? p.variants.some((v) => v.id === id) : id === DEFAULT_VARIANT

// Bound externally supplied quantities so even the most expensive possible cart
// stays within safe-integer arithmetic. Merchant-defined limits take precedence.
const catalogueValue = products.reduce(
  (sum, p) =>
    sum +
    (p.variants ?? [{} as Variant]).reduce(
      (value, v) => value + Math.max(1, v.compareAt ?? p.compareAt ?? v.price ?? p.price),
      0,
    ),
  0,
)
const arithmeticLimit = Math.floor((Number.MAX_SAFE_INTEGER - 599) / catalogueValue)
export const getQuantityLimit = (p: Product) =>
  Math.min(p.maxQuantity ?? arithmeticLimit, arithmeticLimit)
