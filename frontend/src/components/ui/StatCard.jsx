function StatCard({
  label,
  value,
  icon: Icon,
  helper,
  tone = 'light',
  accent = 'sky',
}) {
  const isCyber = tone === 'cyber'
  const accentClasses = {
    sky: isCyber ? 'text-cyan-300 bg-cyan-400/10' : 'text-sky-700 bg-sky-50',
    emerald: isCyber ? 'text-emerald-300 bg-emerald-400/10' : 'text-emerald-700 bg-emerald-50',
    violet: isCyber ? 'text-violet-300 bg-violet-400/10' : 'text-violet-700 bg-violet-50',
    amber: isCyber ? 'text-amber-300 bg-amber-400/10' : 'text-amber-700 bg-amber-50',
  }

  return (
    <article
      className={
        isCyber
          ? 'rounded-2xl border border-cyan-300/20 bg-white/[0.06] p-5 backdrop-blur'
          : 'rounded-2xl border border-slate-200 bg-white p-5'
      }
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p
            className={
              isCyber
                ? 'text-sm font-medium text-slate-300'
                : 'text-sm font-medium text-slate-600'
            }
          >
            {label}
          </p>
          <p className={isCyber ? 'mt-2 text-3xl font-bold text-white tabular-nums' : 'mt-2 text-3xl font-bold text-slate-950 tabular-nums'}>
            {value}
          </p>
        </div>
        {Icon && (
          <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${accentClasses[accent] || accentClasses.sky}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
      </div>
      {helper && (
        <p className={isCyber ? 'mt-3 text-xs text-slate-300' : 'mt-3 text-xs text-slate-600'}>
          {helper}
        </p>
      )}
    </article>
  )
}

export default StatCard
