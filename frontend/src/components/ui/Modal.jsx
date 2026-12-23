import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'

function Modal({
  open,
  title,
  description,
  onClose,
  size = 'md',
  role = 'dialog',
  showCloseButton = true,
  footer,
  children,
}) {
  const dialogRef = useRef(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open && !dialog.open) {
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return undefined

    let pressedOutside = false
    const isOutside = (event) => {
      const rect = dialog.getBoundingClientRect()
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
    }

    const onPointerDown = (event) => {
      pressedOutside = event.target === dialog && isOutside(event)
    }
    const onPointerUp = (event) => {
      if (pressedOutside && event.target === dialog && isOutside(event)) {
        if (onClose) onClose()
      }
      pressedOutside = false
    }

    dialog.addEventListener('pointerdown', onPointerDown)
    dialog.addEventListener('pointerup', onPointerUp)
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown)
      dialog.removeEventListener('pointerup', onPointerUp)
    }
  }, [onClose])

  const handleCancel = (event) => {
    event.preventDefault()
    if (onClose) onClose()
  }

  const maxWidthClass = size === 'lg' ? 'max-w-2xl' : 'max-w-lg'

  return (
    <dialog
      ref={dialogRef}
      role={role}
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={handleCancel}
      className={`m-auto w-[min(100%-2rem,100%)] ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
    >
      {(title || description || (showCloseButton && onClose)) && (
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            {title && (
              <h2 id={titleId} className="text-xl font-bold tracking-tight text-slate-950">
                {title}
              </h2>
            )}
            {description && (
              <p id={descriptionId} className="mt-1.5 text-sm text-slate-600">
                {description}
              </p>
            )}
          </div>
          {showCloseButton && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="shrink-0 rounded-lg p-1.5 text-slate-500 transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] hover:bg-slate-100 hover:text-slate-900 active:scale-[0.97]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {children && <div className={title || description ? 'mt-5' : ''}>{children}</div>}
      {footer && <div className="mt-6 flex flex-wrap justify-end gap-2.5">{footer}</div>}
    </dialog>
  )
}

export default Modal
