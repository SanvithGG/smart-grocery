import { useId, useState } from 'react'
import { TrendingDown, TrendingUp, Minus, Sparkles, History } from 'lucide-react'

export default function PriceTrendSparkline({ priceTrend, compact = false }) {
  const gradientId = useId()
  const [hoveredIdx, setHoveredIdx] = useState(null)

  if (!priceTrend || !Array.isArray(priceTrend.history) || priceTrend.history.length === 0) {
    return null
  }

  const history = priceTrend.history
  const prices = history.map((pt) => Number(pt.lowestPrice) || 0)
  const minVal = Math.min(...prices)
  const maxVal = Math.max(...prices)
  const range = maxVal - minVal

  const width = compact ? 132 : 184
  const height = compact ? 34 : 46
  const padX = 6
  const padY = 6
  const innerW = width - padX * 2
  const innerH = height - padY * 2

  const coords = history.map((pt, idx) => {
    const x = history.length === 1 ? width / 2 : padX + (idx / (history.length - 1)) * innerW
    const y =
      range <= 0.01
        ? height / 2
        : padY + innerH - (((Number(pt.lowestPrice) || 0) - minVal) / range) * innerH
    return { x, y, point: pt }
  })

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')
  const areaPath =
    coords.length > 1
      ? `M ${coords[0].x.toFixed(1)},${height - padY} ` +
        coords.map((c) => `L ${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ') +
        ` L ${coords[coords.length - 1].x.toFixed(1)},${height - padY} Z`
      : ''

  const isLowest = Boolean(priceTrend.isLowestRecordedPrice)
  const direction = priceTrend.trendDirection || 'NEW'
  const strokeColor =
    isLowest || direction === 'DOWN'
      ? '#059669'
      : direction === 'UP'
      ? '#e11d48'
      : '#0284c7'

  const activeCoord = hoveredIdx !== null && coords[hoveredIdx] ? coords[hoveredIdx] : null

  const renderTrendBadge = () => {
    if (direction === 'DOWN' && priceTrend.priceChangeAmount < 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[11px] font-bold">
          <TrendingDown size={11} aria-hidden="true" />
          ₹{Math.abs(priceTrend.priceChangeAmount)} ({Math.abs(priceTrend.priceChangePercent)}%)
        </span>
      )
    }
    if (direction === 'UP' && priceTrend.priceChangeAmount > 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-700 px-2 py-0.5 text-[11px] font-bold">
          <TrendingUp size={11} aria-hidden="true" />
          +₹{priceTrend.priceChangeAmount} (+{priceTrend.priceChangePercent}%)
        </span>
      )
    }
    if (direction === 'STABLE') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 text-slate-600 px-2 py-0.5 text-[11px] font-semibold">
          <Minus size={11} aria-hidden="true" />
          Stable
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 text-sky-700 px-2 py-0.5 text-[11px] font-semibold">
        <History size={11} aria-hidden="true" />
        Tracking started
      </span>
    )
  }

  if (compact) {
    return (
      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          {renderTrendBadge()}
          <span className="text-[11px] text-slate-500">
            Low ₹{priceTrend.historicalLowestPrice} · Peak ₹{priceTrend.historicalHighestPrice}
          </span>
        </div>
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="shrink-0 overflow-visible"
          role="img"
          aria-label={`Price history sparkline from ₹${priceTrend.historicalLowestPrice} to ₹${priceTrend.historicalHighestPrice}`}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}
          {coords.length > 1 ? (
            <polyline
              fill="none"
              stroke={strokeColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />
          ) : (
            <line
              x1={padX}
              y1={height / 2}
              x2={width - padX}
              y2={height / 2}
              stroke={strokeColor}
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
          )}
          {coords.map((c, idx) => (
            <circle
              key={idx}
              cx={c.x}
              cy={c.y}
              r={idx === coords.length - 1 ? 3.2 : 2}
              fill={idx === coords.length - 1 ? strokeColor : '#ffffff'}
              stroke={strokeColor}
              strokeWidth="1.5"
            />
          ))}
        </svg>
      </div>
    )
  }

  return (
    <div
      className={`rounded-xl border p-3.5 transition ${
        isLowest
          ? 'bg-emerald-50/70 border-emerald-200'
          : 'bg-slate-50/80 border-slate-200/80'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {isLowest && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 text-white px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow-2xs">
                <Sparkles size={10} aria-hidden="true" />
                Lowest Recorded Price
              </span>
            )}
            {renderTrendBadge()}
            <span className="text-[11px] font-medium text-slate-500">
              {priceTrend.snapshotCount} {priceTrend.snapshotCount === 1 ? 'snapshot' : 'snapshots'}
            </span>
          </div>

          {priceTrend.alertMessage ? (
            <p className={`text-xs font-semibold ${isLowest ? 'text-emerald-800' : 'text-slate-700'}`}>
              {priceTrend.alertMessage}
            </p>
          ) : (
            <p className="text-xs text-slate-600">
              Historical range:{' '}
              <strong className="text-slate-900">₹{priceTrend.historicalLowestPrice}</strong> low –{' '}
              <strong className="text-slate-900">₹{priceTrend.historicalHighestPrice}</strong> peak
            </p>
          )}

          {activeCoord ? (
            <p className="text-[11px] font-semibold text-sky-700">
              {activeCoord.point.label}: ₹{activeCoord.point.lowestPrice}
              {activeCoord.point.bestSite ? ` on ${activeCoord.point.bestSite}` : ''}
            </p>
          ) : (
            priceTrend.alertMessage && (
              <p className="text-[11px] text-slate-500">
                Recorded low: ₹{priceTrend.historicalLowestPrice} · Peak: ₹{priceTrend.historicalHighestPrice}
              </p>
            )
          )}
        </div>

        <div className="flex flex-col items-end shrink-0">
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            className="overflow-visible"
            role="img"
            aria-label={`Price trend sparkline across ${priceTrend.snapshotCount} snapshots`}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.25" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}
            {coords.length > 1 ? (
              <polyline
                fill="none"
                stroke={strokeColor}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polylinePoints}
              />
            ) : (
              <line
                x1={padX}
                y1={height / 2}
                x2={width - padX}
                y2={height / 2}
                stroke={strokeColor}
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
            )}
            {coords.map((c, idx) => {
              const isPointLowest = Math.abs(c.point.lowestPrice - priceTrend.historicalLowestPrice) < 0.01
              const isCurrent = idx === coords.length - 1
              const isActive = hoveredIdx === idx
              return (
                <g key={idx}>
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={isActive ? 5 : isCurrent ? 3.8 : isPointLowest ? 3.2 : 2.3}
                    fill={isCurrent || isActive ? strokeColor : isPointLowest ? '#059669' : '#ffffff'}
                    stroke={strokeColor}
                    strokeWidth="1.6"
                    tabIndex={0}
                    role="img"
                    aria-label={`${c.point.label}: ₹${c.point.lowestPrice} (${c.point.bestSite || 'Best Store'})`}
                    className="cursor-pointer transition-[r,fill] duration-150 focus-visible:outline-none"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onFocus={() => setHoveredIdx(idx)}
                    onBlur={() => setHoveredIdx(null)}
                  >
                    <title>{`${c.point.label}: ₹${c.point.lowestPrice} (${c.point.bestSite || 'Best Store'})`}</title>
                  </circle>
                </g>
              )
            })}
          </svg>
          <div className="flex justify-between w-full text-[11px] text-slate-600 mt-0.5 px-1 tabular-nums">
            <span>{history[0].label}</span>
            <span>{history.length > 1 ? history[history.length - 1].label : 'Now'}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
