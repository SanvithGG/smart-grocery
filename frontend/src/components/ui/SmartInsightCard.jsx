const toneClasses = {
  sky: 'border-sky-200 bg-sky-50 text-sky-900',
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  amber: 'border-amber-200 bg-amber-50 text-amber-900',
  rose: 'border-rose-200 bg-rose-50 text-rose-900',
  violet: 'border-violet-200 bg-violet-50 text-violet-900',
}

function SmartInsightCard({
  title,
  message,
  meta,
  tone = 'sky',
  actionLabel,
  onAction,
  className = '',
}) {
  return (
    <article
      className={[
        `smart-insight-card smart-insight-card-${tone}`,
        'group rounded-2xl border p-4',
        toneClasses[tone] || toneClasses.sky,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <h3 className="smart-insight-card-title text-sm font-bold text-slate-950">
          {title}
        </h3>
        {meta && (
          <span className="smart-insight-card-meta shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">
            {meta}
          </span>
        )}
      </div>
      <p className="smart-insight-card-message mt-2 text-sm leading-5 text-slate-700">
        {message}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="smart-insight-card-action mt-3.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-slate-100 active:scale-[0.97]"
        >
          {actionLabel}
        </button>
      )}
    </article>
  )
}

export default SmartInsightCard
