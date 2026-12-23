import { useId } from 'react'

const shellClasses =
  'w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-[border-color,background-color] duration-150 ease-[var(--ease-out)] focus:border-slate-900 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-slate-900/20'

function Input({
  as = 'input',
  label,
  error,
  id: providedId,
  className = '',
  inputClassName = '',
  children,
  ...props
}) {
  const generatedId = useId()
  const fieldId = providedId || generatedId
  const errorId = `${fieldId}-error`
  const Field = as

  return (
    <label htmlFor={fieldId} className={['block', className].filter(Boolean).join(' ')}>
      {label && <span className='mb-1.5 block text-sm font-medium text-slate-700'>{label}</span>}
      <Field
        id={fieldId}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : undefined}
        className={[
          shellClasses,
          error ? 'border-rose-400 focus:border-rose-600' : '',
          inputClassName,
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      >
        {children}
      </Field>
      {error && (
        <span
          id={errorId}
          role='alert'
          className='mt-1.5 block animate-[fadeSlideIn_0.2s_ease-out] text-xs font-medium text-rose-700'
        >
          {error}
        </span>
      )}
    </label>
  )
}

export default Input
