import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

type DialogProps = {
  title: string
  children: ReactNode
  onClose: () => void
  className?: string
}

export function Dialog({ title, children, onClose, className = '' }: DialogProps) {
  const headingId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const opener = document.activeElement
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
    headingRef.current?.focus()
    return () => {
      if (typeof dialog.close === 'function') dialog.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  return createPortal(
    <dialog
      className={`bb-dialog ${className}`}
      ref={dialogRef}
      aria-labelledby={headingId}
      aria-modal="true"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onClose()
          return
        }
        if (event.key === 'Tab') {
          const dialog = dialogRef.current
          if (!dialog) return
          const focusables = Array.from(
            dialog.querySelectorAll<HTMLElement>(
              'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
            ),
          )
          if (focusables.length === 0) {
            event.preventDefault()
            return
          }
          const first = focusables[0]
          const last = focusables[focusables.length - 1]
          const active = document.activeElement
          if (event.shiftKey) {
            if (active === first || active === headingRef.current || !dialog.contains(active)) {
              event.preventDefault()
              last.focus()
            }
          } else if (active === last || !dialog.contains(active)) {
            event.preventDefault()
            first.focus()
          }
        }
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        )
          onClose()
      }}
    >
      <header className="bb-dialog-head">
        <h2 ref={headingRef} id={headingId} tabIndex={-1}>
          {title}
        </h2>
        <button
          className="bb-dialog-close"
          type="button"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </header>
      {children}
    </dialog>,
    document.body,
  )
}
