import { createElement } from 'react'

function Card({
  as = 'section',
  title,
  // eslint-disable-next-line no-unused-vars
  eyebrow: _eyebrow, // retained in signature for backward compatibility; intentionally not rendered as a kicker
  description,
  actions,
  className = '',
  children,
  ...props
}) {
  return createElement(
    as,
    {
      className: [
        'rounded-2xl border border-slate-200 bg-white p-5',
        className,
      ]
        .filter(Boolean)
        .join(' '),
      ...props,
    },
    <>
      {(title || description || actions) && (
        <div className='flex flex-wrap items-start justify-between gap-4'>
          <div>
            {title && <h2 className='text-xl font-bold tracking-tight text-slate-950'>{title}</h2>}
            {description && <p className='mt-1.5 max-w-3xl text-sm text-slate-600'>{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children && <div className={title || description || actions ? 'mt-5' : ''}>{children}</div>}
    </>,
  )
}

export default Card
