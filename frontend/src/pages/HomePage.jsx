import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, BellRing, PackageCheck, ShoppingBag, Sparkles } from 'lucide-react'
import { getApiErrorMessage } from '../api/client'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Modal from '../components/ui/Modal'
import SmartInsightCard from '../components/ui/SmartInsightCard'
import { useToast } from '../components/ui/toast'
import {
  createGrocery,
  createSellerOrder,
  getCatalog,
  getGroceries,
  getSellerProducts,
} from '../services/groceryService'
import { getSession } from '../utils/session'
import { getNaturalExpiryDate, formatExpiryDate, normalizeKey } from '../utils/expiry'
import { buildHomeSmartBuySuggestions } from '../utils/smartSuggestions'
import { useSmartRules } from '../context/SmartRulesContext'
import { formatPrice } from '../utils/format'
import StoreLogoBadge from '../components/ui/StoreLogoBadge'

const AVAILABILITY_THRESHOLD = 3
const initialQuickAddDraft = {
  quantity: 1,
  purchased: true,
  expiryDate: '',
  paymentMethod: 'GPAY',
  upiId: '',
  paymentVerified: false,
}

const initialSellerPaymentDraft = {
  paymentMethod: 'GPAY',
  upiId: '',
  paymentVerified: false,
}

const catalogCardClasses = {
  shell: 'border-slate-200',
  chip: 'bg-slate-100 text-slate-700',
  button:
    'border-slate-200 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50',
}

const quickBuyModalStyle = {
  background: '#ffffff',
}

const homeHeroStyle = {
  background: '#ffffff',
}

const catalogCardStyle = {
  background: '#ffffff',
}

const stockToneByAvailability = {
  IN_STOCK: {
    label: 'In Stock',
    badge: 'bg-emerald-700 text-white',
    quantity: 'text-emerald-700',
  },
  LOW_STOCK: {
    label: 'Low Stock',
    badge: 'bg-amber-600 text-white',
    quantity: 'text-amber-700',
  },
  OUT_OF_STOCK: {
    label: 'Out of Stock',
    badge: 'bg-rose-700 text-white',
    quantity: 'text-rose-700',
  },
}

const paymentMethodOptions = [
  { value: 'GPAY', label: 'Google Pay UPI' },
  { value: 'UPI', label: 'UPI' },
  { value: 'CARD', label: 'Card' },
  { value: 'COD', label: 'Cash on delivery' },
]

const upiPattern = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/

const resolveAvailability = (quantity) => {
  if (quantity <= 0) {
    return 'OUT_OF_STOCK'
  }

  if (quantity <= AVAILABILITY_THRESHOLD - 1) {
    return 'LOW_STOCK'
  }

  return 'IN_STOCK'
}

const resolveCatalogImage = (item) => {
  if (item.imageUrl && item.imageUrl.startsWith('http')) return item.imageUrl
  const lower = ((item.name || '') + ' ' + (item.category || '')).toLowerCase()
  if (lower.includes('milk') || lower.includes('dairy') || lower.includes('paneer') || lower.includes('curd') || lower.includes('amul')) {
    return 'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=400&q=80'
  }
  if (lower.includes('bread') || lower.includes('toast') || lower.includes('bun') || lower.includes('bakery')) {
    return 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=400&q=80'
  }
  if (lower.includes('egg')) {
    return 'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=400&q=80'
  }
  if (lower.includes('apple') || lower.includes('banana') || lower.includes('fruit') || lower.includes('mango') || lower.includes('orange') || lower.includes('produce')) {
    return 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=400&q=80'
  }
  if (lower.includes('coffee') || lower.includes('tea') || lower.includes('chai') || lower.includes('beverage')) {
    return 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=400&q=80'
  }
  if (lower.includes('rice') || lower.includes('atta') || lower.includes('flour') || lower.includes('dal') || lower.includes('pulse')) {
    return 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=400&q=80'
  }
  if (lower.includes('chip') || lower.includes('snack') || lower.includes('biscuit') || lower.includes('cookie') || lower.includes('chocolate')) {
    return 'https://images.unsplash.com/photo-1599490659213-e2b9527bd087?auto=format&fit=crop&w=400&q=80'
  }
  if (lower.includes('clean') || lower.includes('detergent') || lower.includes('dish') || lower.includes('soap') || lower.includes('household')) {
    return 'https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=400&q=80'
  }
  return 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=400&q=80'
}

const resolveDefaultStore = (item, index) => {
  if (item.storeName) return item.storeName
  const stores = ['Blinkit', 'Swiggy Instamart', 'Zepto', 'Amazon India', 'Flipkart', 'BigBasket']
  return stores[index % stores.length]
}

function HomePage() {
  const { token } = getSession()
  const isLoggedIn = !!token
  const toast = useToast()
  const navigate = useNavigate()
  const { rules } = useSmartRules()
  const [myItems, setMyItems] = useState([])
  const [catalogItems, setCatalogItems] = useState([])
  const [sellerProducts, setSellerProducts] = useState([])
  const [sellerOrderQuantities, setSellerOrderQuantities] = useState({})
  const [sellerOrderSubmittingId, setSellerOrderSubmittingId] = useState(null)
  const [sellerOrderTarget, setSellerOrderTarget] = useState(null)
  const [sellerPaymentDraft, setSellerPaymentDraft] = useState(initialSellerPaymentDraft)
  const [sellerPaymentProcessing, setSellerPaymentProcessing] = useState(false)
  
  const [searchParams] = useSearchParams()
  const categoryFilter = searchParams.get('category') || ''
  const searchFilter = searchParams.get('search') || ''

  const [error, setError] = useState('')
  const [quickAddTarget, setQuickAddTarget] = useState(null)
  const [quickAddDraft, setQuickAddDraft] = useState(initialQuickAddDraft)
  const [quickAddSubmitting, setQuickAddSubmitting] = useState(false)
  const [quickPaymentProcessing, setQuickPaymentProcessing] = useState(false)
  const naturalQuickExpiryDate =
    quickAddDraft.purchased && quickAddTarget
      ? getNaturalExpiryDate(quickAddTarget.name, quickAddTarget.category, rules)
      : null
  const displayedQuickExpiryDate = quickAddDraft.expiryDate || naturalQuickExpiryDate || ''
  const quickBuyPrice = quickAddTarget
    ? Number.isFinite(Number(quickAddTarget.price)) && quickAddTarget.price !== null
      ? Number(quickAddTarget.price)
      : rules?.price?.[normalizeKey(quickAddTarget.name)] ?? rules?.price?.[normalizeKey(quickAddTarget.category)] ?? 99
    : 0
  const quickBuyTotal = quickBuyPrice * Math.max(Number(quickAddDraft.quantity) || 0, 0)
  const quickNeedsUpi = quickAddDraft.paymentMethod === 'UPI' || quickAddDraft.paymentMethod === 'GPAY'
  const quickNeedsMockPayment = quickAddDraft.paymentMethod === 'GPAY'
  const upiIdIsValid =
    !quickNeedsUpi || upiPattern.test(quickAddDraft.upiId.trim())
  const quickPaymentReady = !quickNeedsMockPayment || quickAddDraft.paymentVerified
  const sellerNeedsUpi =
    sellerPaymentDraft.paymentMethod === 'UPI' || sellerPaymentDraft.paymentMethod === 'GPAY'
  const sellerNeedsMockPayment = sellerPaymentDraft.paymentMethod === 'GPAY'
  const sellerUpiIdIsValid =
    !sellerNeedsUpi || upiPattern.test(sellerPaymentDraft.upiId.trim())
  const sellerPaymentReady = !sellerNeedsMockPayment || sellerPaymentDraft.paymentVerified

  const loadHomeData = useCallback(async () => {
    setError('')

    try {
      const fetchPromises = [
        getCatalog({ category: categoryFilter, search: searchFilter }),
        getSellerProducts(),
      ]

      if (isLoggedIn) {
        fetchPromises.push(getGroceries())
      }

      const results = await Promise.all(fetchPromises)

      setCatalogItems(results[0])
      setSellerProducts(results[1])
      if (isLoggedIn) {
        setMyItems(results[2])
      } else {
        setMyItems([])
      }
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Unable to load home data right now.'))
    }
  }, [categoryFilter, searchFilter, isLoggedIn])

  useEffect(() => {
    loadHomeData()
  }, [loadHomeData])

  const handleOpenQuickAdd = (item) => {
    if (!isLoggedIn) {
      navigate('/login')
      return
    }
    setQuickAddTarget(item)
    setQuickAddDraft(initialQuickAddDraft)
    setError('')
  }

  const handleCloseQuickAdd = () => {
    setQuickAddTarget(null)
    setQuickAddDraft(initialQuickAddDraft)
    setQuickAddSubmitting(false)
    setQuickPaymentProcessing(false)
  }

  const handleQuickAddChange = (event) => {
    const { name, value, type, checked } = event.target
    setQuickAddDraft((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
      ...(name === 'paymentMethod' || name === 'upiId' ? { paymentVerified: false } : {}),
    }))
  }

  const handleMockQuickPayment = () => {
    if (!upiIdIsValid) {
      setError('Enter a valid UPI ID to continue with Google Pay.')
      return
    }

    setError('')
    setQuickPaymentProcessing(true)

    window.setTimeout(() => {
      setQuickAddDraft((current) => ({ ...current, paymentVerified: true }))
      setQuickPaymentProcessing(false)
      toast.success('Demo Google Pay payment verified.')
    }, 1200)
  }

  const handleQuickAddSubmit = async (event) => {
    event.preventDefault()

    if (!quickAddTarget) {
      return
    }

    if (quickNeedsUpi && !upiIdIsValid) {
      setError('Enter a valid UPI ID to continue with this purchase.')
      return
    }

    if (!quickPaymentReady) {
      setError('Verify the demo Google Pay payment before completing this purchase.')
      return
    }

    setQuickAddSubmitting(true)
    setError('')

    try {
      await createGrocery({
        name: quickAddTarget.name,
        category: quickAddTarget.category,
        quantity: Number(quickAddDraft.quantity),
        purchased: quickAddDraft.purchased,
        expiryDate: quickAddDraft.purchased ? displayedQuickExpiryDate || null : null,
      })
      await loadHomeData()
      window.dispatchEvent(new Event('grocery-data-changed'))
      toast.success(
        `${quickAddTarget.name} bought with ${quickAddDraft.paymentMethod === 'COD' ? 'cash' : quickAddDraft.paymentMethod.toLowerCase()}.`,
      )
      handleCloseQuickAdd()
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          `Could not complete the purchase for ${quickAddTarget.name}.`,
        ),
      )
      toast.error(`Could not complete the purchase for ${quickAddTarget.name}.`)
    } finally {
      setQuickAddSubmitting(false)
    }
  }

  const handleSellerOrderQuantityChange = (productId, value) => {
    setSellerOrderQuantities((current) => ({
      ...current,
      [productId]: value,
    }))
  }

  const handleOpenSellerOrder = (product) => {
    if (!isLoggedIn) {
      navigate('/login')
      return
    }
    setSellerOrderTarget(product)
    setSellerPaymentDraft(initialSellerPaymentDraft)
    setSellerPaymentProcessing(false)
    setSellerOrderQuantities((current) => ({
      ...current,
      [product.id]: current[product.id] ?? 1,
    }))
    setError('')
  }

  const handleCloseSellerOrder = () => {
    setSellerOrderTarget(null)
    setSellerOrderSubmittingId(null)
    setSellerPaymentDraft(initialSellerPaymentDraft)
    setSellerPaymentProcessing(false)
  }

  const handleSellerPaymentChange = (event) => {
    const { name, value } = event.target
    setSellerPaymentDraft((current) => ({
      ...current,
      [name]: value,
      ...(name === 'paymentMethod' || name === 'upiId' ? { paymentVerified: false } : {}),
    }))
  }

  const handleMockSellerPayment = () => {
    if (!sellerUpiIdIsValid) {
      setError('Enter a valid UPI ID to continue with Google Pay.')
      return
    }

    setError('')
    setSellerPaymentProcessing(true)

    window.setTimeout(() => {
      setSellerPaymentDraft((current) => ({ ...current, paymentVerified: true }))
      setSellerPaymentProcessing(false)
      toast.success('Demo Google Pay payment verified.')
    }, 1200)
  }

  const handleSellerOrder = async (product) => {
    const quantity = Math.max(Number(sellerOrderQuantities[product.id]) || 1, 1)

    if (quantity > product.stock) {
      setError(`Only ${product.stock} unit(s) of ${product.name} are available.`)
      return
    }

    if (sellerNeedsUpi && !sellerUpiIdIsValid) {
      setError('Enter a valid UPI ID to continue with this seller order.')
      return
    }

    if (!sellerPaymentReady) {
      setError('Verify the demo Google Pay payment before placing this seller order.')
      return
    }

    setSellerOrderSubmittingId(product.id)
    setError('')

    try {
      await createSellerOrder(product.id, { quantity })
      await loadHomeData()
      toast.success(`${product.name} order sent to the seller.`)
      setSellerOrderQuantities((current) => ({ ...current, [product.id]: 1 }))
      setSellerOrderTarget(null)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, `Could not order ${product.name}.`))
      toast.error(`Could not order ${product.name}.`)
    } finally {
      setSellerOrderSubmittingId(null)
    }
  }

  const availableItems = myItems
    .filter((item) => !item.purchased && item.quantity >= AVAILABILITY_THRESHOLD)
    .sort((first, second) => second.quantity - first.quantity)
  const smartBuySuggestions = buildHomeSmartBuySuggestions(myItems, sellerProducts)

  const pendingItems = myItems.filter((item) => !item.purchased)
  const purchasedItems = myItems.filter((item) => item.purchased)

  return (
    <div className="space-y-6">
      {quickAddTarget && (
        <Modal
          open={Boolean(quickAddTarget)}
          title={quickAddTarget.name}
          description={quickAddTarget.category}
          onClose={handleCloseQuickAdd}
          footer={null}
        >
          <div style={quickBuyModalStyle} className="-m-6 rounded-4xl p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.32em] text-emerald-700">
                    Quick Buy
                  </p>
                  <p className="mt-3 text-sm text-slate-500">
                    Available now: {quickAddTarget.availableQuantity ?? 0} units
                  </p>
                </div>
                <Button variant="secondary" onClick={handleCloseQuickAdd}>
                  Close
                </Button>
              </div>

              <form className="mt-6 space-y-4" onSubmit={handleQuickAddSubmit}>
                <div>
                  <Input
                    label="Quantity"
                    name="quantity"
                    type="number"
                    min="1"
                    value={quickAddDraft.quantity}
                    onChange={handleQuickAddChange}
                    required
                    inputClassName="mt-2 focus:border-emerald-500"
                  />
                  <p className="mt-2 text-xs text-slate-500">
                    Stock will decrease by this quantity after purchase.
                  </p>
                </div>

                <Input
                  as="select"
                  label="Payment Method"
                  name="paymentMethod"
                  value={quickAddDraft.paymentMethod}
                  onChange={handleQuickAddChange}
                  inputClassName="focus:border-emerald-500"
                >
                  {paymentMethodOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Input>

                {quickNeedsUpi && (
                  <Input
                    label={quickAddDraft.paymentMethod === 'GPAY' ? 'Google Pay UPI ID' : 'UPI ID'}
                    name="upiId"
                    value={quickAddDraft.upiId}
                    onChange={handleQuickAddChange}
                    placeholder="name@bank"
                    error={
                      quickAddDraft.upiId && !upiIdIsValid ? 'Enter a valid UPI ID.' : ''
                    }
                    inputClassName="focus:border-emerald-500"
                    required
                  />
                )}

                {quickNeedsMockPayment && (
                  <div className="rounded-3xl border border-sky-100 bg-sky-50/80 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">Google Pay demo</p>
                        <p className="mt-1 text-xs text-slate-500">
                          Demo payment only. No real money is transferred.
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          quickAddDraft.paymentVerified
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-white text-sky-700'
                        }`}
                      >
                        {quickAddDraft.paymentVerified ? 'Verified' : 'Pending'}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="sky"
                      fullWidth
                      className="mt-4 rounded-2xl"
                      disabled={quickPaymentProcessing || !upiIdIsValid}
                      onClick={handleMockQuickPayment}
                    >
                      {quickPaymentProcessing ? 'Processing Google Pay...' : 'Pay with Google Pay'}
                    </Button>
                  </div>
                )}

                <div className="rounded-3xl border border-emerald-100 bg-emerald-50/80 p-4">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-slate-600">Estimated total</span>
                    <span className="text-lg font-semibold text-slate-950">
                      {formatPrice(quickBuyTotal, quickAddTarget?.currency || 'INR')}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3 text-xs text-slate-500">
                    <span>
                      {formatPrice(quickBuyPrice, quickAddTarget?.currency || 'INR')} x{' '}
                      {quickAddDraft.quantity}
                    </span>
                    <span>
                      {quickAddDraft.paymentMethod === 'COD'
                        ? 'Cash on delivery'
                        : quickAddDraft.paymentMethod === 'GPAY'
                          ? 'Google Pay'
                          : quickAddDraft.paymentMethod}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700">Expected Expiry</label>
                  <div className="mt-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                    {formatExpiryDate(displayedQuickExpiryDate)}
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    This purchase is saved as bought immediately, and expiry is calculated automatically.
                  </p>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={quickAddSubmitting || !upiIdIsValid || !quickPaymentReady}
                  className="rounded-2xl"
                >
                  {quickAddSubmitting ? 'Processing Purchase...' : 'Buy This Item'}
                </Button>
              </form>
          </div>
        </Modal>
      )}

      {sellerOrderTarget && (
        <Modal
          open={Boolean(sellerOrderTarget)}
          title={sellerOrderTarget.name}
          description={sellerOrderTarget.category}
          onClose={handleCloseSellerOrder}
          footer={null}
        >
          <div style={quickBuyModalStyle} className="-m-6 rounded-4xl p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.32em] text-emerald-700">
                  Seller Order
                </p>
                <p className="mt-3 text-sm text-slate-500">
                  Available now: {sellerOrderTarget.stock ?? 0} units
                </p>
              </div>
              <Button variant="secondary" onClick={handleCloseSellerOrder}>
                Close
              </Button>
            </div>

            <div className="mt-6 space-y-4">
              <Input
                label="Quantity"
                type="number"
                min="1"
                max={sellerOrderTarget.stock}
                value={sellerOrderQuantities[sellerOrderTarget.id] ?? 1}
                onChange={(event) =>
                  handleSellerOrderQuantityChange(sellerOrderTarget.id, event.target.value)
                }
                inputClassName="focus:border-emerald-500"
              />

              <Input
                as="select"
                label="Payment Method"
                name="paymentMethod"
                value={sellerPaymentDraft.paymentMethod}
                onChange={handleSellerPaymentChange}
                inputClassName="focus:border-emerald-500"
              >
                {paymentMethodOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Input>

              {sellerNeedsUpi && (
                <Input
                  label={sellerPaymentDraft.paymentMethod === 'GPAY' ? 'Google Pay UPI ID' : 'UPI ID'}
                  name="upiId"
                  value={sellerPaymentDraft.upiId}
                  onChange={handleSellerPaymentChange}
                  placeholder="name@bank"
                  error={sellerPaymentDraft.upiId && !sellerUpiIdIsValid ? 'Enter a valid UPI ID.' : ''}
                  inputClassName="focus:border-emerald-500"
                  required
                />
              )}

              {sellerNeedsMockPayment && (
                <div className="rounded-3xl border border-sky-100 bg-sky-50/80 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Google Pay demo</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Demo payment only. No real money is transferred.
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        sellerPaymentDraft.paymentVerified
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-white text-sky-700'
                      }`}
                    >
                      {sellerPaymentDraft.paymentVerified ? 'Verified' : 'Pending'}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="sky"
                    fullWidth
                    className="mt-4 rounded-2xl"
                    disabled={sellerPaymentProcessing || !sellerUpiIdIsValid}
                    onClick={handleMockSellerPayment}
                  >
                    {sellerPaymentProcessing ? 'Processing Google Pay...' : 'Pay with Google Pay'}
                  </Button>
                </div>
              )}

              <div className="rounded-3xl border border-emerald-100 bg-emerald-50/80 p-4">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-slate-600">Estimated total</span>
                  <span className="text-lg font-semibold text-slate-950">
                    {formatPrice(
                      Number(sellerOrderTarget.price) *
                        Math.max(Number(sellerOrderQuantities[sellerOrderTarget.id]) || 1, 1),
                    )}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3 text-xs text-slate-500">
                  <span>
                    {formatPrice(sellerOrderTarget.price)} x{' '}
                    {sellerOrderQuantities[sellerOrderTarget.id] ?? 1}
                  </span>
                  <span>Seller stock: {sellerOrderTarget.stock}</span>
                </div>
                {sellerOrderTarget.expiryDate && (
                  <p className="mt-2 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
                    Expires {new Date(`${sellerOrderTarget.expiryDate}T00:00:00`).toLocaleDateString()}
                  </p>
                )}
              </div>

              <Button
                variant="success"
                size="lg"
                fullWidth
                className="rounded-2xl"
                disabled={
                  sellerOrderSubmittingId === sellerOrderTarget.id ||
                  sellerOrderTarget.stock <= 0 ||
                  !sellerUpiIdIsValid ||
                  !sellerPaymentReady
                }
                onClick={() => handleSellerOrder(sellerOrderTarget)}
              >
                {sellerOrderSubmittingId === sellerOrderTarget.id ? 'Sending Order...' : 'Order From Seller'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      <section className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <article
          style={homeHeroStyle}
          className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between"
        >
          <div>
            <h1 className="max-w-xl text-3xl font-extrabold tracking-[-0.025em] text-slate-950 text-balance sm:text-[2.15rem] sm:leading-[1.15]">
              Compare live prices across Blinkit, Instamart & Zepto
            </h1>
            <p className="mt-3 max-w-lg text-sm text-slate-600 sm:text-[15px]">
              Find the lowest grocery prices in real time, spot cheapest-store deals, and jump straight to checkout.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link
              to="/price-compare"
              className="inline-flex items-center justify-center whitespace-nowrap rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-amber-300 active:scale-[0.97] gap-2"
            >
              <Sparkles className="h-4 w-4" />
              Compare Prices
            </Link>
            <Link
              to="/shopping-list"
              className="inline-flex items-center justify-center whitespace-nowrap rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-slate-800 active:scale-[0.97]"
            >
              My Buy Queue
            </Link>
            <Link
              to="/inventory"
              className="inline-flex items-center justify-center whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] hover:bg-slate-50 hover:border-slate-300 active:scale-[0.97]"
            >
              My Inventory
            </Link>
          </div>
        </article>

        {isLoggedIn ? (
          <article className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
            <h2 className="text-base font-bold tracking-tight text-slate-950">Your kitchen</h2>
            <div className="mt-4 grid grid-cols-3 gap-3 lg:grid-cols-1 lg:gap-2.5">
              <div className="rounded-xl bg-slate-950 px-4 py-3 text-white flex flex-col lg:flex-row lg:items-center lg:justify-between">
                <p className="text-xs font-medium text-slate-300">Pending queue</p>
                <p className="mt-1 lg:mt-0 text-2xl font-bold tabular-nums">{pendingItems.length}</p>
              </div>
              <div className="rounded-xl bg-emerald-50 px-4 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between">
                <p className="text-xs font-medium text-emerald-800">Purchased</p>
                <p className="mt-1 lg:mt-0 text-2xl font-bold text-emerald-950 tabular-nums">{purchasedItems.length}</p>
              </div>
              <div className="rounded-xl bg-sky-50 px-4 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between">
                <p className="text-xs font-medium text-sky-800">Well stocked (3+)</p>
                <p className="mt-1 lg:mt-0 text-2xl font-bold text-sky-950 tabular-nums">{availableItems.length}</p>
              </div>
            </div>
          </article>
        ) : (
          <article className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-950">
                Track your kitchen
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Sign in to save lists, pantry stock, and reminders.
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-center gap-2.5">
                  <ShoppingBag className="h-4 w-4 text-slate-500 shrink-0" />
                  <span>Personal buy queue synced across devices</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <PackageCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>Pantry stock levels at a glance</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <BellRing className="h-4 w-4 text-amber-700 shrink-0" />
                  <span>Expiry and low-stock alerts</span>
                </li>
              </ul>
            </div>
            <Link
              to="/login"
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-950 hover:text-emerald-800 transition-colors"
            >
              Sign in to start tracking
              <ArrowRight className="h-4 w-4" />
            </Link>
          </article>
        )}
      </section>

      {error && (
        <div className="rounded-[28px] border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {smartBuySuggestions.length > 0 && (
        <section className="mt-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-950">
                Next useful buys
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Based on low stock, expiry timing, and seller availability.
              </p>
            </div>
            <span className="self-start sm:self-auto rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800 tabular-nums">
              {smartBuySuggestions.length} active
            </span>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {smartBuySuggestions.map((suggestion) => (
              <SmartInsightCard
                key={suggestion.id}
                {...suggestion}
                onAction={() => {
                  if (suggestion.actionTarget === 'seller-market') {
                    document.getElementById('seller-market')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    return
                  }

                  if (suggestion.actionTarget === 'dashboard-reminders') {
                    navigate('/dashboard', { state: { openSection: 'kitchen-reminders' } })
                    return
                  }

                  navigate('/shopping-list')
                }}
              />
            ))}
          </div>
        </section>
      )}

      <section id="shop-catalog" className="mt-8 scroll-mt-24">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-950">
              Shop catalog
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Filter by category or search above, then add or compare prices across stores.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {catalogItems.length} {catalogItems.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {catalogItems.length === 0 && (
            <p className="sm:col-span-2 lg:col-span-3 xl:col-span-4 rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm text-slate-500">
              No catalog items found for this filter.
            </p>
          )}

          {catalogItems.map((item, idx) => {
            const itemKey = `${item.category}-${item.name}`
            const quantity = Number(item.availableQuantity) || 0
            const availability = item.availability || resolveAvailability(quantity)
            const stockTone =
              stockToneByAvailability[availability] || stockToneByAvailability.OUT_OF_STOCK
            const displayPrice =
              Number.isFinite(Number(item.price)) && item.price !== null
                ? Number(item.price)
                : rules?.price?.[normalizeKey(item.name)] ?? rules?.price?.[normalizeKey(item.category)] ?? 99

            const itemImage = resolveCatalogImage(item)
            const storeName = resolveDefaultStore(item, idx)

            return (
              <article
                key={itemKey}
                className="group rounded-2xl border border-slate-200 bg-white p-4 flex flex-col justify-between transition-[border-color] duration-150 hover:border-slate-300"
                style={catalogCardStyle}
              >
                <div>
                  {/* Product Image Header */}
                  <div className="relative mb-3.5 overflow-hidden rounded-xl bg-slate-100">
                    <img
                      src={itemImage}
                      alt={item.name}
                      className="h-40 w-full object-cover transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.03]"
                      onError={(e) => { e.target.src = 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=400&q=80' }}
                    />
                    <div className="absolute top-2.5 left-2.5">
                      <StoreLogoBadge storeName={storeName} />
                    </div>
                    <div className="absolute top-2.5 right-2.5">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${stockTone.badge}`}>
                        {stockTone.label}
                      </span>
                    </div>
                  </div>

                  {/* Title & Category Chip */}
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${catalogCardClasses.chip}`}>
                      {item.category}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                      {quantity > 0 ? `${quantity} in stock` : 'Restocking'}
                    </span>
                  </div>

                  <h3 className="mt-2 text-base font-bold text-slate-950 capitalize">{item.name}</h3>

                  {/* Price Row */}
                  <div className="mt-2.5 flex items-baseline justify-between gap-2">
                    <div>
                      <p className="text-xl font-extrabold tracking-tight text-slate-950 tabular-nums">
                        {formatPrice(displayPrice, item.currency || 'INR')}
                      </p>
                      <p className="text-[11px] font-medium text-slate-500">Best store offer</p>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                      Live Deal
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenQuickAdd(item)}
                    disabled={availability === 'OUT_OF_STOCK'}
                    className={`flex-1 rounded-lg border py-2 text-xs font-semibold transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] text-center ${catalogCardClasses.button} ${
                      availability === 'OUT_OF_STOCK' ? 'cursor-not-allowed opacity-50' : ''
                    }`}
                  >
                    {availability === 'OUT_OF_STOCK' ? 'Unavailable' : 'Buy Option'}
                  </button>

                  <Link
                    to="/price-compare"
                    state={{ queryText: item.name }}
                    className="rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 px-3 py-2 text-xs font-bold transition-[transform,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] flex items-center gap-1 shrink-0"
                    title="Compare all stores"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Compare
                  </Link>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <section id="seller-market" className="mt-10 scroll-mt-24">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-950">
              Order from sellers
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Seller orders go directly to the seller dashboard for approval.
            </p>
          </div>
          <span className="self-start sm:self-auto rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 tabular-nums">
            {sellerProducts.length} live
          </span>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sellerProducts.length === 0 && (
            <p className="md:col-span-2 xl:col-span-3 rounded-3xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
              No seller products are available yet.
            </p>
          )}

          {sellerProducts.map((product) => {
            const isSubmitting = sellerOrderSubmittingId === product.id
            const quantity = Number(product.stock) || 0
            const availability = resolveAvailability(quantity)
            const stockTone =
              stockToneByAvailability[availability] || stockToneByAvailability.OUT_OF_STOCK

            return (
              <article
                key={product.id}
                className={`rounded-3xl border px-5 py-4 shadow-[0_18px_45px_rgba(15,23,42,0.06)] ${catalogCardClasses.shell}`}
                style={catalogCardStyle}
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] ${catalogCardClasses.chip}`}
                  >
                    {product.category}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${stockTone.badge}`}
                  >
                    {stockTone.label}
                  </span>
                </div>

                <h3 className="mt-3 text-lg font-semibold text-slate-900">{product.name}</h3>

                <div className="mt-3 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-2xl font-semibold tracking-tight text-slate-950">
                      {formatPrice(product.price)}
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-400">
                      Seller price
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-semibold ${stockTone.quantity}`}>
                      {quantity > 0 ? `${quantity} available` : '0 available'}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">Seller stock</p>
                  </div>
                </div>

                <p className="mt-3 text-sm text-slate-500">
                  {quantity > 0
                    ? `${quantity} seller units are currently available for purchase.`
                    : 'This seller product is currently unavailable.'}
                </p>

                {product.expiryDate && (
                  <p className="mt-2 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
                    Expires {new Date(`${product.expiryDate}T00:00:00`).toLocaleDateString()}
                  </p>
                )}

                <div className="mt-3 flex items-center justify-between gap-3 text-xs text-slate-500">
                  <span>Seller order</span>
                  <span>Pending approval</span>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenSellerOrder(product)}
                  disabled={isSubmitting || availability === 'OUT_OF_STOCK'}
                  className={`mt-4 w-full rounded-2xl border px-4 py-2 text-sm font-semibold transition ${catalogCardClasses.button} ${
                    isSubmitting || availability === 'OUT_OF_STOCK' ? 'cursor-not-allowed opacity-50' : ''
                  }`}
                >
                  {isSubmitting ? 'Sending Order...' : availability === 'OUT_OF_STOCK' ? 'Unavailable' : 'Buy Option'}
                </button>
              </article>
            )
          })}
        </div>
      </section>
    </div>
  )
}

export default HomePage
