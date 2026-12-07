import { Check, LockKeyhole, Minus, Plus } from 'lucide-react'
import { getVariantQuantity, useBundleStore, type Product } from '../../domain'

type QuantityStepperProps = {
  product: Product
  variantId: string
  compact?: boolean
}

export function QuantityStepper({ product, variantId, compact = false }: QuantityStepperProps) {
  const quantity = useBundleStore((state) =>
    getVariantQuantity(state.selections, product.id, variantId),
  )
  const increment = useBundleStore((state) => state.incrementQuantity)
  const decrement = useBundleStore((state) => state.decrementQuantity)
  const variant = product.variants?.find((item) => item.id === variantId)
  const label = variant ? `${product.name} ${variant.name}` : product.name
  if (product.includedWith) {
    const Icon = quantity ? Check : LockKeyhole
    return (
      <span className="bb-included" title="One hub is included with your motion sensors">
        <Icon size={13} aria-hidden="true" />
        {quantity ? 'Included' : 'With sensors'}
      </span>
    )
  }

  return (
    <div
      className={`bb-stepper${compact ? ' bb-stepper-compact' : ''}`}
      role="group"
      aria-label={`Quantity for ${label}`}
    >
      <button
        type="button"
        disabled={quantity === 0}
        aria-label={`Decrease ${label} quantity`}
        onClick={() => decrement(product.id, variantId)}
      >
        <Minus aria-hidden="true" />
      </button>
      <output aria-label={`${label} quantity`} aria-live="off">
        {quantity}
      </output>
      <button
        type="button"
        disabled={product.maxQuantity !== undefined && quantity >= product.maxQuantity}
        aria-label={`Increase ${label} quantity`}
        onClick={() => increment(product.id, variantId)}
      >
        <Plus aria-hidden="true" />
      </button>
    </div>
  )
}
