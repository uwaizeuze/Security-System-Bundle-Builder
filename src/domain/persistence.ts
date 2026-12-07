import initial from '../data/initial-configuration.json'
import { getQuantityLimit, isStepId, isVariantId, productsById } from './catalogue'
import {
  syncIncludedProducts,
  type ActiveVariants,
  type Configuration,
  type Selections,
} from './selection'

export const STORAGE_KEY = 'security-bundle-builder:v1'
const VERSION = 1

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function validateConfiguration(raw: unknown): Configuration | null {
  if (!isRecord(raw) || !isRecord(raw.selections) || !isRecord(raw.activeVariants)) return null
  if (raw.expandedStepId !== null && !isStepId(raw.expandedStepId)) return null
  const selections: Selections = {}
  const activeVariants: ActiveVariants = {}
  for (const [id, quantities] of Object.entries(raw.selections)) {
    const product = productsById.get(id)
    if (!product) continue // Keep the rest of a saved cart if the catalogue changes.
    if (!isRecord(quantities)) return null
    for (const [variantId, quantity] of Object.entries(quantities)) {
      if (
        !isVariantId(product, variantId) ||
        typeof quantity !== 'number' ||
        !Number.isSafeInteger(quantity) ||
        quantity < 0 ||
        quantity > getQuantityLimit(product)
      )
        return null
      if (quantity > 0) (selections[id] ??= {})[variantId] = quantity
    }
  }
  for (const [id, variantId] of Object.entries(raw.activeVariants)) {
    const product = productsById.get(id)
    if (!product) continue
    if (typeof variantId !== 'string' || !isVariantId(product, variantId)) return null
    activeVariants[id] = variantId
  }
  return {
    selections: syncIncludedProducts(selections),
    activeVariants,
    expandedStepId: raw.expandedStepId,
  }
}

export function getInitialConfiguration(): Configuration {
  const config = validateConfiguration(initial)
  if (!config) throw new Error('The initial bundle configuration does not match the catalogue.')
  return config
}

export function readConfiguration(): Configuration | null {
  try {
    const saved = globalThis.localStorage.getItem(STORAGE_KEY)
    if (saved === null) return null
    const record: unknown = JSON.parse(saved)
    return isRecord(record) && record.version === VERSION
      ? validateConfiguration(record.configuration)
      : null
  } catch {
    return null
  }
}

export function writeConfiguration(value: Configuration): boolean {
  const configuration = validateConfiguration(value)
  if (!configuration) return false
  try {
    globalThis.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: VERSION, configuration }),
    )
    return true
  } catch {
    return false
  }
}
