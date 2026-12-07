import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { ArrowRight, ChevronDown, PackagePlus, Radar, ShieldCheck, Webcam } from 'lucide-react'
import { getStepSelectedCount, products, steps, useBundleStore, type StepId } from '../../domain'
import { ProductCard } from './ProductCard'
import '../../styles/builder.css'

const stepIcons = { cameras: Webcam, plan: ShieldCheck, sensors: Radar, accessories: PackagePlus }
const stepProducts = Object.fromEntries(
  steps.map((step) => [step.id, products.filter((product) => product.stepId === step.id)]),
) as Record<StepId, typeof products>

function StepHeader({
  step,
  index,
  expanded,
  onKeyDown,
}: {
  step: (typeof steps)[number]
  index: number
  expanded: boolean
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void
}) {
  const count = useBundleStore((state) => getStepSelectedCount(state.selections, step.id))
  const setExpandedStep = useBundleStore((state) => state.setExpandedStep)
  const Icon = stepIcons[step.id]
  return (
    <h2 className="bb-step-heading">
      <button
        id={`step-trigger-${step.id}`}
        className="bb-step-trigger"
        type="button"
        aria-expanded={expanded}
        aria-controls={`step-panel-${step.id}`}
        onKeyDown={onKeyDown}
        onClick={() => setExpandedStep(expanded ? null : step.id)}
      >
        <span className="bb-step-number">
          Step {index + 1} of {steps.length}
        </span>
        <span className="bb-step-heading-row">
          <span className="bb-step-title">
            <Icon aria-hidden="true" />
            <span>{step.title}</span>
          </span>
          <span className="bb-step-meta">
            {count > 0 && <span>{count} selected</span>}
            <ChevronDown size={15} strokeWidth={2} aria-hidden="true" />
          </span>
        </span>
      </button>
    </h2>
  )
}

function focusHeader(stepId: StepId) {
  document.getElementById(`step-trigger-${stepId}`)?.focus()
}

function handleArrowNavigation(event: KeyboardEvent<HTMLButtonElement>, index: number) {
  const positions: Record<string, number> = {
    ArrowDown: (index + 1) % steps.length,
    ArrowUp: (index + steps.length - 1) % steps.length,
    Home: 0,
    End: steps.length - 1,
  }
  if (!Object.hasOwn(positions, event.key)) return
  event.preventDefault()
  focusHeader(steps[positions[event.key]].id)
}

export function BundleBuilder({ onReview }: { onReview?: () => void }) {
  const expandedStepId = useBundleStore((state) => state.expandedStepId)
  const goToNextStep = useBundleStore((state) => state.goToNextStep)
  const focusNext = useRef(false)
  useLayoutEffect(() => {
    if (focusNext.current && expandedStepId) focusHeader(expandedStepId)
    focusNext.current = false
  }, [expandedStepId])

  function goToReview() {
    if (onReview) return onReview()
    document.getElementById('review')?.focus()
  }

  return (
    <section className="bb-builder" aria-label="Bundle options">
      {steps.map((step, index) => {
        const expanded = step.id === expandedStepId
        const nextStep = steps[index + 1]
        return (
          <section key={step.id} className={`bb-step${expanded ? ' bb-step-open' : ''}`}>
            <StepHeader
              step={step}
              index={index}
              expanded={expanded}
              onKeyDown={(event) => handleArrowNavigation(event, index)}
            />
            <div
              hidden={!expanded}
              id={`step-panel-${step.id}`}
              role="region"
              aria-labelledby={`step-trigger-${step.id}`}
            >
              {expanded && (
                <div className="bb-step-body">
                  <div className="bb-grid">
                    {stepProducts[step.id].map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                  <button
                    className="bb-next"
                    type="button"
                    onClick={() => {
                      if (!nextStep) return goToReview()
                      focusNext.current = true
                      goToNextStep()
                    }}
                  >
                    {nextStep ? `Next: ${nextStep.title}` : 'Review your system'}
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </section>
        )
      })}
    </section>
  )
}
