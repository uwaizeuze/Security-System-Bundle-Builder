import { DEFAULT_VARIANT, isVariantId, products, type Product, type StepId } from './catalogue'

export type Selections = Record<string, Record<string, number>>
export type ActiveVariants = Record<string, string>

export interface Configuration {
  selections: Selections
  activeVariants: ActiveVariants
  expandedStepId: StepId | null
}

export function activeVariantId(product: Product, activeVariants: ActiveVariants) {
  const id = activeVariants[product.id]
  return id && isVariantId(product, id) ? id : (product.variants?.[0]?.id ?? DEFAULT_VARIANT)
}

export function getVariantQuantity(selections: Selections, productId: string, variantId: string) {
  return selections[productId]?.[variantId] ?? 0
}

export function getProductQuantity(selections: Selections, productId: string) {
  return Object.values(selections[productId] ?? {}).reduce((sum, n) => sum + n, 0)
}

export function getStepSelectedCount(selections: Selections, stepId: StepId) {
  return products.filter((p) => p.stepId === stepId && getProductQuantity(selections, p.id) > 0)
    .length
}

export function withQuantity(
  selections: Selections,
  productId: string,
  variantId: string,
  quantity: number,
) {
  if (getVariantQuantity(selections, productId, variantId) === quantity) return selections
  const next = { ...selections }
  const variants = { ...next[productId] }
  if (quantity > 0) variants[variantId] = quantity
  else delete variants[variantId]
  if (Object.keys(variants).length) next[productId] = variants
  else delete next[productId]
  return next
}

export function syncIncludedProducts(selections: Selections) {
  let result = selections
  for (const product of products) {
    if (product.includedWith) {
      const present = getProductQuantity(result, product.includedWith) > 0
      result = withQuantity(result, product.id, DEFAULT_VARIANT, present ? 1 : 0)
    }
  }
  return result
}
