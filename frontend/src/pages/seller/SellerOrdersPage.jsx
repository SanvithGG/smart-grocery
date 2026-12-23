import { useEffect, useState } from 'react'
import { getApiErrorMessage } from '../../api/client'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { SkeletonCard } from '../../components/ui/Skeleton'
import StatCard from '../../components/ui/StatCard'
import { useToast } from '../../components/ui/toast'
import { sellerNavigationItems } from '../../data/sellerNavigation'
import RoleDashboardLayout from '../../layouts/RoleDashboardLayout'
import { getSellerOrders, updateSellerOrderStatus } from '../../services/sellerService'
import { CheckCircle2, Clock3, ShoppingCart } from 'lucide-react'
import { formatPrice } from '../../utils/format'

const statuses = ['DELIVERING', 'DELIVERED']

function SellerOrdersPage() {
  const toast = useToast()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingAction, setSavingAction] = useState(null) // { id, status }
  const [confirmRevert, setConfirmRevert] = useState(null)

  const loadOrders = async () => {
    try {
      setOrders(await getSellerOrders())
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Unable to load seller orders.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadOrders()
  }, [])

  const applyStatusChange = async (order, status) => {
    setSavingAction({ id: order.id, status })
    setError('')

    try {
      await updateSellerOrderStatus(order.id, status)
      await loadOrders()
      toast.success(`Order marked as ${status.toLowerCase()}.`)
      setConfirmRevert(null)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Unable to update order status.'))
    } finally {
      setSavingAction(null)
    }
  }

  const handleStatusClick = (order, status) => {
    if (order.status === 'DELIVERED' && status === 'DELIVERING') {
      setConfirmRevert({ order, status })
      return
    }
    applyStatusChange(order, status)
  }

  const stats = [
    { label: 'Orders', value: orders.length, icon: ShoppingCart, accent: 'sky' },
    { label: 'Delivering', value: orders.filter((order) => order.status === 'DELIVERING').length, icon: Clock3, accent: 'amber' },
    { label: 'Delivered', value: orders.filter((order) => order.status === 'DELIVERED').length, icon: CheckCircle2, accent: 'emerald' },
  ]

  return (
    <RoleDashboardLayout
      tone="light"
      collapsibleSidebar
      sidebarTitle="Seller Center"
      sidebarSubtitle="E-commerce"
      navItems={sellerNavigationItems}
      title="Manage order status"
      description="Move orders through delivering and delivered states."
    >
      <ConfirmDialog
        open={Boolean(confirmRevert)}
        title="Revert delivered order?"
        description={
          confirmRevert
            ? `This moves ${confirmRevert.order.productName} back to DELIVERING status.`
            : 'Confirm reverting order status.'
        }
        confirmLabel="Revert to Delivering"
        tone="primary"
        busy={Boolean(savingAction)}
        onConfirm={() => confirmRevert && applyStatusChange(confirmRevert.order, confirmRevert.status)}
        onClose={() => !savingAction && setConfirmRevert(null)}
      />

      {error && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <section className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => <SkeletonCard key={idx} />)}
        </section>
      ) : (
        <section className="grid gap-4 md:grid-cols-3">
          {stats.map((stat) => (
            <StatCard key={stat.label} {...stat} />
          ))}
        </section>
      )}

      <div className="grid gap-4">
        {!loading && orders.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-sm text-slate-500">
            No seller orders yet.
          </div>
        )}

        {!loading && orders.map((order) => (
          <article key={order.id} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-lg font-bold text-slate-950">{order.productName}</h3>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {order.status}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600 tabular-nums">
                  Customer: {order.customerName} · Category: {order.category} · Quantity: {order.quantity}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                  Total: {formatPrice(order.totalPrice)}
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {statuses.map((status) => {
                  const isThisSaving = savingAction?.id === order.id && savingAction?.status === status
                  return (
                    <Button
                      key={`${order.id}-${status}`}
                      type="button"
                      onClick={() => handleStatusClick(order, status)}
                      disabled={savingAction?.id === order.id || order.status === status}
                      variant={status === 'DELIVERED' ? 'success' : status === 'DELIVERING' ? 'sky' : 'secondary'}
                    >
                      {isThisSaving ? 'Saving...' : status}
                    </Button>
                  )
                })}
              </div>
            </div>
          </article>
        ))}
      </div>
    </RoleDashboardLayout>
  )
}

export default SellerOrdersPage
