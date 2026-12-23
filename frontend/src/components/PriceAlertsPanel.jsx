import { Bell, BellRing, RefreshCw, Trash2, Search, Sparkles, TrendingDown } from 'lucide-react'
import PriceTrendSparkline from './PriceTrendSparkline'

export default function PriceAlertsPanel({
  alerts = [],
  loading = false,
  checking = false,
  onCheckAll,
  onDeleteAlert,
  onQuickCompare,
}) {
  const triggeredCount = alerts.filter((a) => a.triggered || a.isLowestRecordedPrice).length

  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            {triggeredCount > 0 ? (
              <BellRing className="w-5 h-5 text-emerald-600" aria-hidden="true" />
            ) : (
              <Bell className="w-5 h-5 text-sky-600" aria-hidden="true" />
            )}
            Price Drop Alerts
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {alerts.length === 0
              ? 'Track products to get alerted on price drops'
              : `${alerts.length} tracked · ${triggeredCount} at target or record low`}
          </p>
        </div>

        {alerts.length > 0 && (
          <button
            type="button"
            onClick={onCheckAll}
            disabled={checking}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer shrink-0"
            title="Capture fresh price snapshots and evaluate all tracked alerts"
          >
            <RefreshCw size={12} className={checking ? 'animate-spin' : ''} aria-hidden="true" />
            <span>{checking ? 'Checking...' : 'Check Drops'}</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-2.5 animate-pulse">
          <div className="h-20 bg-slate-100 rounded-xl" />
          <div className="h-20 bg-slate-100 rounded-xl" />
        </div>
      ) : alerts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center space-y-1.5">
          <TrendingDown className="w-7 h-7 text-slate-300 mx-auto" aria-hidden="true" />
          <p className="text-xs font-semibold text-slate-700">No tracked items yet</p>
          <p className="text-[11px] text-slate-500">
            Click <strong>Track Price</strong> on any comparison card to monitor historical lows and get instant drop alerts.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => {
            const isAlertHot = Boolean(alert.triggered || alert.isLowestRecordedPrice)
            return (
              <div
                key={alert.id}
                className={`rounded-xl border p-3.5 space-y-2 transition ${
                  isAlertHot
                    ? 'border-emerald-300 bg-emerald-50/50'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h4 className="text-sm font-bold text-slate-900 truncate capitalize">
                        {alert.productQuery}
                      </h4>
                      {isAlertHot && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 text-white px-2 py-0.5 text-[11px] font-bold">
                          <Sparkles size={10} aria-hidden="true" />
                          {alert.isLowestRecordedPrice ? 'Record Low' : 'Price Drop'}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                      {alert.bestSite ? `${alert.bestSite} · ` : ''}
                      Now <strong className="text-slate-900">₹{alert.lastCheckedPrice ?? '—'}</strong>
                      {alert.targetPrice != null && (
                        <> · Target ₹{alert.targetPrice}</>
                      )}
                      {alert.lowestSeenPrice != null && (
                        <> · Min ₹{alert.lowestSeenPrice}</>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onQuickCompare?.(alert.productQuery)}
                      aria-label={`Compare prices for ${alert.productQuery}`}
                      title="Compare now"
                      className="p-2 rounded-lg text-slate-600 hover:text-sky-800 hover:bg-sky-50 transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer"
                    >
                      <Search size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAlert?.(alert.id)}
                      aria-label={`Stop tracking ${alert.productQuery}`}
                      title="Stop tracking"
                      className="p-2 rounded-lg text-slate-600 hover:text-rose-700 hover:bg-rose-50 transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {alert.alertReason && (
                  <p className="text-[11px] font-semibold text-emerald-800 bg-emerald-100/80 rounded-lg px-2.5 py-1">
                    {alert.alertReason}
                  </p>
                )}

                {alert.priceTrend && (
                  <PriceTrendSparkline priceTrend={alert.priceTrend} compact />
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
