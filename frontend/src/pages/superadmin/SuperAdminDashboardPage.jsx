import { useEffect, useState } from 'react'
import { AlertTriangle, Boxes, CheckCircle2, Store, Users } from 'lucide-react'
import { getApiErrorMessage } from '../../api/client'
import DashboardBarChart from '../../components/charts/DashboardBarChart'
import ChartCard from '../../components/charts/ChartCard'
import DashboardLineChart from '../../components/charts/DashboardLineChart'
import Card from '../../components/ui/Card'
import { SkeletonCard } from '../../components/ui/Skeleton'
import SmartInsightCard from '../../components/ui/SmartInsightCard'
import {
  getAdminDashboard,
  getAdminReports,
  getAdminSellerOrders,
  getAdminSellerProducts,
  getAdminUsers,
} from '../../services/adminService'
import { buildSuperAdminInsights } from '../../utils/smartSuggestions'

function SuperAdminDashboardPage() {
  const [summary, setSummary] = useState(null)
  const [report, setReport] = useState(null)
  const [users, setUsers] = useState([])
  const [sellerProducts, setSellerProducts] = useState([])
  const [sellerOrders, setSellerOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      getAdminDashboard(),
      getAdminReports(),
      getAdminUsers(),
      getAdminSellerProducts(),
      getAdminSellerOrders(),
    ])
      .then(([dashboardData, reportData, usersData, sellerProductsData, sellerOrdersData]) => {
        setSummary(dashboardData)
        setReport(reportData)
        setUsers(usersData)
        setSellerProducts(sellerProductsData)
        setSellerOrders(sellerOrdersData)
      })
      .catch((requestError) => {
        setError(getApiErrorMessage(requestError, 'Unable to load super admin dashboard.'))
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  const sellerCount = users.filter((user) => user.role === 'SELLER').length
  const deliveredOrders = sellerOrders.filter((order) => order.status === 'DELIVERED').length
  const deliveringOrders = sellerOrders.filter((order) => order.status === 'DELIVERING').length

  const systemActivityData = [
    { label: 'Users', value: summary?.totalUsers ?? 0 },
    { label: 'User Items', value: summary?.totalProducts ?? 0 },
    { label: 'Seller Items', value: sellerProducts.length },
    { label: 'Orders', value: sellerOrders.length },
    { label: 'Delivering', value: deliveringOrders },
    { label: 'Delivered', value: deliveredOrders },
  ]

  const categoryTotals = new Map()
  ;(report?.categoryBreakdown || []).forEach((category) => {
    const key = String(category.name || 'Other').trim()
    categoryTotals.set(key, (categoryTotals.get(key) || 0) + (Number(category.totalProducts) || 0))
  })
  sellerProducts.forEach((product) => {
    const key = String(product.category || 'Other').trim()
    categoryTotals.set(key, (categoryTotals.get(key) || 0) + 1)
  })
  const productDistributionData = Array.from(categoryTotals.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8)

  const stats = [
    { label: 'Total Users', value: summary?.totalUsers ?? 0, icon: Users, tone: 'text-sky-700 bg-sky-50' },
    { label: 'Total Products', value: summary?.totalProducts ?? 0, icon: Boxes, tone: 'text-emerald-700 bg-emerald-50' },
    { label: 'Active Sellers', value: sellerCount, icon: Store, tone: 'text-violet-700 bg-violet-50' },
    { label: 'Low Stock Alerts', value: summary?.lowStockProducts ?? 0, icon: AlertTriangle, tone: 'text-amber-700 bg-amber-50' },
  ]
  const superAdminInsights = buildSuperAdminInsights({
    summary,
    report,
    users,
    sellerProducts,
    sellerOrders,
  })

  return (
    <div className="space-y-6">
      <Card
        title="Platform command center"
        description="Track users, sellers, products, stock pressure, and platform-wide order activity."
      />

      {error && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => <SkeletonCard key={idx} />)}
        </section>
      ) : (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => {
            const StatIcon = stat.icon

            return (
              <article
                key={stat.label}
                className="rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${stat.tone}`}>
                  <StatIcon className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-4 text-sm font-medium text-slate-600">{stat.label}</p>
                <p className="mt-1 text-3xl font-bold text-slate-950 tabular-nums">{stat.value}</p>
              </article>
            )
          })}
        </section>
      )}

      {!loading && superAdminInsights.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold tracking-tight text-slate-950">
              Global signals from users, sellers, and stock
            </h2>
            <span className="rounded-full border border-cyan-200 bg-cyan-50 px-3 py-1 text-xs font-semibold text-cyan-800 tabular-nums">
              {superAdminInsights.length} signals
            </span>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {superAdminInsights.map((insight) => (
              <SmartInsightCard key={insight.id} {...insight} />
            ))}
          </div>
        </section>
      )}

      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <ChartCard title="System Activity" subtitle="Live platform totals">
          <DashboardLineChart data={systemActivityData} tone="light" color="#0284c7" />
        </ChartCard>

        <ChartCard title="Product Distribution" subtitle="Combined category spread">
          <DashboardBarChart data={productDistributionData} tone="light" color="#7c3aed" />
        </ChartCard>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Delivered Orders', value: deliveredOrders, icon: CheckCircle2, tone: 'text-emerald-700 bg-emerald-50' },
          { label: 'Purchase Queue', value: summary?.pendingProducts ?? 0, icon: Boxes, tone: 'text-sky-700 bg-sky-50' },
          { label: 'Purchased Items', value: summary?.purchasedProducts ?? 0, icon: AlertTriangle, tone: 'text-amber-700 bg-amber-50' },
        ].map((item) => {
          const PulseIcon = item.icon

          return (
            <article key={item.label} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-600">{item.label}</p>
                  <p className="mt-1 text-2xl font-bold text-slate-950 tabular-nums">{item.value}</p>
                </div>
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.tone}`}>
                  <PulseIcon className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
            </article>
          )
        })}
      </section>
    </div>
  )
}

export default SuperAdminDashboardPage
