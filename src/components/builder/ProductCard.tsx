import { useId, useState } from 'react'
import { Check } from 'lucide-react'
import {
  activeVariantId,
  formatMoney,
  getProductQuantity,
  useBundleStore,
  type Product,
} from '../../domain'
import { Dialog } from '../ui/Dialog'
import { QuantityStepper } from '../ui/QuantityStepper'

export function ProductCard({ product }: { product: Product }) {
  const radioName = useId()
  const [showDetails, setShowDetails] = useState(false)
  const variantId = useBundleStore((state) => activeVariantId(product, state.activeVariants))
  const selected = useBundleStore((state) => getProductQuantity(state.selections, product.id) > 0)
  const setActiveVariant = useBundleStore((state) => state.setActiveVariant)
  const variant = product.variants?.find((item) => item.id === variantId)
  const image = variant?.image || product.image
  const imageAlt = [product.name, variant?.name].filter(Boolean).join(' in ')
  const price = variant?.price ?? product.price
  const compareAt = variant?.compareAt ?? product.compareAt
  const discounted = compareAt !== undefined && compareAt > price
  const priceLabel = price === 0 ? 'Free' : formatMoney(price)

  return (
    <article
      className={`bb-card${selected ? ' bb-card-selected' : ''}`}
      aria-label={product.name}
      data-selected={selected}
    >
      <div className="bb-card-visual">
        {product.discountLabel && <span className="bb-discount">{product.discountLabel}</span>}
        <img className="bb-product-image" src={image} alt={imageAlt} width="180" height="160" />
      </div>
      <div className="bb-card-details">
        <h3>{product.name}</h3>
        <p className="bb-card-description">
          {product.description}{' '}
          {product.details && (
            <button
              className="bb-learn"
              type="button"
              aria-label={`Learn more about ${product.name}`}
              onClick={() => setShowDetails(true)}
            >
              Learn More
            </button>
          )}
        </p>
        {product.variants && product.variants.length > 0 && (
          <fieldset className="bb-variants">
            <legend className="bb-visually-hidden">{product.name} variant</legend>
            {product.variants.map((option) => (
              <label key={option.id} className="bb-variant">
                <input
                  type="radio"
                  name={radioName}
                  value={option.id}
                  checked={option.id === variantId}
                  onChange={() => setActiveVariant(product.id, option.id)}
                />
                <span className="bb-variant-chip">
                  {option.color && (
                    <span
                      aria-hidden="true"
                      className="bb-swatch"
                      style={{ backgroundColor: option.color }}
                    />
                  )}
                  {option.name}
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <div className="bb-card-purchase">
          <QuantityStepper product={product} variantId={variantId} />
          <div className="bb-card-price">
            {discounted && (
              <del aria-label={`Original price ${formatMoney(compareAt)}`}>
                {formatMoney(compareAt)}
              </del>
            )}
            <strong>
              {priceLabel}
              {product.interval && <small> /mo</small>}
            </strong>
          </div>
        </div>
      </div>
      {selected && (
        <span className="bb-selection-mark">
          <Check size={10} strokeWidth={3} aria-hidden="true" />
          <span className="bb-visually-hidden">Selected</span>
        </span>
      )}
      {showDetails && (
        <Dialog title={product.name} onClose={() => setShowDetails(false)}>
          <div className="bb-detail-image">
            <img src={image} alt={imageAlt} width="208" height="168" />
          </div>
          <p className="bb-detail-text">{product.details}</p>
          <button type="button" className="bb-detail-done" onClick={() => setShowDetails(false)}>
            Back to builder
          </button>
        </Dialog>
      )}
    </article>
  )
}
