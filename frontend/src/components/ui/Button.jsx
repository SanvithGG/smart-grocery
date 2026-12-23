const baseClasses =
  'inline-flex items-center justify-center gap-2 rounded-lg border font-semibold transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100'

const variantClasses = {
  primary: 'border-slate-950 bg-slate-950 text-white hover:bg-slate-800 hover:border-slate-800',
  secondary: 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50',
  sky: 'border-sky-200 bg-sky-50 text-sky-700 hover:border-sky-300 hover:bg-sky-100',
  success:
    'border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-300 hover:bg-emerald-100',
  danger: 'border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-300 hover:bg-rose-100',
  ghost: 'border-transparent bg-transparent text-slate-700 hover:border-slate-200 hover:bg-slate-50',
}

const sizeClasses = {
  sm: 'px-3 py-2 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-sm',
}

function Button({
  type = 'button',
  variant = 'secondary',
  size = 'md',
  className = '',
  fullWidth = false,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={[
        baseClasses,
        variantClasses[variant] || variantClasses.secondary,
        sizeClasses[size] || sizeClasses.md,
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </button>
  )
}

export default Button