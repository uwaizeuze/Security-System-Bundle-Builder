import { create } from 'zustand'
import {
  getQuantityLimit,
  isStepId,
  isVariantId,
  productsById,
  steps,
  type StepId,
} from './catalogue'
import { getInitialConfiguration, readConfiguration, writeConfiguration } from './persistence'
import {
  getVariantQuantity,
  syncIncludedProducts,
  withQuantity,
  type Configuration,
} from './selection'

export interface BundleState extends Configuration {
  setActiveVariant: (productId: string, variantId: string) => void
  setQuantity: (productId: string, variantId: string, quantity: number) => void
  incrementQuantity: (productId: string, variantId: string) => void
  decrementQuantity: (productId: string, variantId: string) => void
  removeSelection: (productId: string, variantId: string) => void
  setExpandedStep: (id: StepId | null) => void
  goToNextStep: () => void
  saveConfiguration: () => boolean
  restoreConfiguration: () => boolean
}

export const useBundleStore = create<BundleState>((set, get) => ({
  ...(readConfiguration() ?? getInitialConfiguration()),
  setActiveVariant(productId, variantId) {
    const product = productsById.get(productId)
    if (
      !product?.variants ||
      !isVariantId(product, variantId) ||
      get().activeVariants[productId] === variantId
    )
      return
    set((state) => ({ activeVariants: { ...state.activeVariants, [productId]: variantId } }))
  },
  setQuantity(productId, variantId, quantity) {
    const product = productsById.get(productId)
    if (
      !product ||
      product.includedWith ||
      !isVariantId(product, variantId) ||
      !Number.isSafeInteger(quantity)
    )
      return
    const value = Math.min(getQuantityLimit(product), Math.max(0, quantity))
    set((state) => {
      const selections = withQuantity(state.selections, productId, variantId, value)
      return state.selections === selections
        ? state
        : { selections: syncIncludedProducts(selections) }
    })
  },
  incrementQuantity(productId, variantId) {
    const { selections, setQuantity } = get()
    setQuantity(productId, variantId, getVariantQuantity(selections, productId, variantId) + 1)
  },
  decrementQuantity(productId, variantId) {
    const { selections, setQuantity } = get()
    setQuantity(productId, variantId, getVariantQuantity(selections, productId, variantId) - 1)
  },
  removeSelection(productId, variantId) {
    get().setQuantity(productId, variantId, 0)
  },
  setExpandedStep(id) {
    if ((id === null || isStepId(id)) && get().expandedStepId !== id) set({ expandedStepId: id })
  },
  goToNextStep() {
    const current = steps.findIndex((step) => step.id === get().expandedStepId)
    get().setExpandedStep(steps[current + 1]?.id ?? null)
  },
  saveConfiguration() {
    return writeConfiguration(get())
  },
  restoreConfiguration() {
    const saved = readConfiguration()
    set(saved ?? getInitialConfiguration())
    return saved !== null
  },
}))
