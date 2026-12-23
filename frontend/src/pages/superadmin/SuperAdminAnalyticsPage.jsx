import { useEffect, useState } from 'react'
import { BarChart3, LineChart, Store, Users } from 'lucide-react'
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

function SuperAdminAnalyticsPage() {
  const [dashboard, setDashboard] = useState(null)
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
        setDashboard(dashboardData)
        setReport(reportData)
        setUsers(usersData)
        setSellerProducts(sellerProductsData)
        setSellerOrders(sellerOrdersData)
      })
      .catch((requestError) => {
        setError(getApiErrorMessage(requestError, 'Unable to load superadmin analytics.'))
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  const sellerCount = users.filter((user) => user.role === 'SELLER').length
  const userCount = users.filter((user) => user.role === 'USER').length
  const superAdminCount = users.filter((user) => user.role === 'SUPER_ADMIN').length
  const roleMixData = [
    { label: 'Users', value: userCount },
    { label: 'Sellers', value: sellerCount },
    { label: 'Admins', value: superAdminCount },
  ]
  const categoryData = (report?.categoryBreakdown || []).map((category) => ({
    label: category.name,
    value: category.totalProducts,
  }))
  const systemActivityData = [
    { label: 'Accounts', value: users.length },
    { label: 'Sellers', value: sellerCount },
    { label: 'User Items', value: report?.totalProducts ?? 0 },
    { label: 'Seller Items', value: sellerProducts.length },
    { label: 'Orders', value: sellerOrders.length },
    { label: 'Delivered', value: sellerOrders.filter((order) => order.status === 'DELIVERED').length },
  ]
  const stats = report && dashboard
    ? [
        { label: 'Total Users', value: report.totalUsers, icon: Users, tone: 'text-sky-700 bg-sky-50' },
        { label: 'Sellers', value: sellerCount, icon: Store, tone: 'text-emerald-700 bg-emerald-50' },
        { label: 'Products', value: report.totalProducts, icon: BarChart3, tone: 'text-violet-700 bg-violet-50' },
        { label: 'Low Stock', value: dashboard.lowStockProducts, icon: LineChart, tone: 'text-amber-700 bg-amber-50' },
      ]
    : []
  const superAdminInsights = buildSuperAdminInsights({
    summary: dashboard,
    report,
    users,
    sellerProducts,
    sellerOrders,
  })

  return (
    <div className="space-y-6">
      <Card
        title="Global intelligence"
        description="Role mix, product movement, category distribution, and operational health."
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
              <article key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-5">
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
              Operational signals from live analytics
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

      <section className="grid gap-6 xl:grid-cols-2">
        <ChartCard title="Role Mix" subtitle="Account distribution">
          <DashboardBarChart data={roleMixData} tone="light" color="#059669" />
        </ChartCard>

        <ChartCard title="System Activity" subtitle="Live platform totals">
          <DashboardLineChart data={systemActivityData} tone="light" color="#0284c7" />
        </ChartCard>
      </section>

      <ChartCard title="Category Distribution" subtitle="Global product categories">
        <DashboardBarChart data={categoryData} tone="light" color="#7c3aed" />
      </ChartCard>
    </div>
  )
}

export default SuperAdminAnalyticsPage
