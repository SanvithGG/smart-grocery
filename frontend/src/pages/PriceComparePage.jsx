import { useState, useEffect, useId } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Search, Loader2, Sparkles, ShoppingBag, ExternalLink, Check, TrendingDown, Star, Store, ArrowRight, MapPin, ChevronDown, Smartphone, Camera, ScanBarcode, X, Bell, BellRing, RefreshCw } from 'lucide-react'
import { searchPriceCompare, getPriceAnalytics, createGrocery, getPriceAlerts, createPriceAlert, deletePriceAlert, checkPriceAlerts } from '../services/groceryService'
import { getApiErrorMessage } from '../api/client'
import Button from '../components/ui/Button'
import { useToast } from '../components/ui/toast'
import { getSession } from '../utils/session'
import StoreLogoBadge from '../components/ui/StoreLogoBadge'
import SmartBasketOptimizer from '../components/SmartBasketOptimizer'
import LocationSelectorModal from '../components/LocationSelectorModal'
import PhotoScanModal from '../components/PhotoScanModal'
import PriceTrendSparkline from '../components/PriceTrendSparkline'
import PriceAlertsPanel from '../components/PriceAlertsPanel'
import { resolveStoreTargetUrl, isMobileDevice } from '../utils/deepLink'
import { formatPrice } from '../utils/format'
import { getFallbackImage, GLOBAL_FALLBACK_IMAGE } from '../utils/imageFallback'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'

// uses resolveStoreTargetUrl from ../utils/deepLink

export default function PriceComparePage() {
  const location = useLocation()
  const navigate = useNavigate()
  const toast = useToast()

  const { token } = getSession()
  const isLoggedIn = !!token

  const requireLogin = () => {
    if (!isLoggedIn) {
      toast.error('Please log in to use Smart Grocery features.')
      navigate('/login')
      return false
    }
    return true
  }

  const [inputQuery, setInputQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [analyticsError, setAnalyticsError] = useState('')
  
  // Selected store option per product index: { [productIndex]: optionObject }
  const [selectedOffers, setSelectedOffers] = useState({})
  const [addingToQueue, setAddingToQueue] = useState(false)
  const [locationContext, setLocationContext] = useState(() => {
    try {
      const saved = localStorage.getItem('smart_grocery_location')
      if (saved) return JSON.parse(saved)
    } catch {
      // fallback
    }
    return {
      pincode: '560038',
      city: 'Indiranagar, Bangalore',
      label: 'Indiranagar, Bangalore (560038)'
    }
  })
  const [showLocationModal, setShowLocationModal] = useState(false)
  const [showScanModal, setShowScanModal] = useState(false)
  const [scanResult, setScanResult] = useState(null)
  const [alerts, setAlerts] = useState([])
  const [alertsLoading, setAlertsLoading] = useState(false)
  const [checkingAlerts, setCheckingAlerts] = useState(false)
  const [trackingProductKey, setTrackingProductKey] = useState(null)
  const [dismissedLowBanner, setDismissedLowBanner] = useState(false)
  const searchInputId = useId()

  const initialQueryText = location.state?.queryText
  const initialProducts = location.state?.products
  const initialProductsKey = JSON.stringify(initialProducts || [])

  useEffect(() => {
    const parsedProducts = initialProductsKey ? JSON.parse(initialProductsKey) : []

    if (parsedProducts.length > 0) {
      const text = parsedProducts.join(', ')
      setInputQuery(text)
      executeSearch({ products: parsedProducts })
    } else if (initialQueryText) {
      setInputQuery(initialQueryText)
      executeSearch({ products: [initialQueryText] })
    }

    if (isLoggedIn) {
      loadAnalytics()
    }
    loadAlerts()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQueryText, initialProductsKey, isLoggedIn])

  const loadAnalytics = async () => {
    setAnalyticsLoading(true)
    setAnalyticsError('')
    try {
      const data = await getPriceAnalytics()
      setAnalytics(data)
    } catch {
      setAnalyticsError('Sign in to view your monthly savings history.')
    } finally {
      setAnalyticsLoading(false)
    }
  }

  const loadAlerts = async () => {
    setAlertsLoading(true)
    try {
      const data = await getPriceAlerts()
      setAlerts(Array.isArray(data) ? data : [])
    } catch {
      // ignore
    } finally {
      setAlertsLoading(false)
    }
  }

  const executeSearch = async (payload) => {
    setLoading(true)
    try {
      const searchPayload = {
        pincode: locationContext.pincode,
        location: locationContext.city,
        ...payload
      }
      const rawData = await searchPriceCompare(searchPayload)
      const data = Array.isArray(rawData) ? rawData : (rawData ? [rawData] : [])
      setResults(data)
      setDismissedLowBanner(false)

      // Auto-select cheapest offer for each product
      const defaultSelections = {}
      data.forEach((prod, pIdx) => {
        if (prod && prod.options && prod.options.length > 0) {
          const cheapest = prod.options.find(o => o.isCheapest) || prod.options[0]
          defaultSelections[pIdx] = cheapest
        }
      })
      setSelectedOffers(defaultSelections)

      const lowestItems = data.filter((p) => p?.priceTrend?.isLowestRecordedPrice)
      if (lowestItems.length > 0 && payload?.forceRefresh) {
        toast.success(
          lowestItems.length === 1
            ? `${lowestItems[0].productName} is at its lowest recorded price!`
            : `${lowestItems.length} items are at their lowest recorded price!`
        )
      }
      loadAlerts()
    } catch (error) {
      console.error('Price compare search error:', error)
      const errorMsg = getApiErrorMessage(error, 'Failed to fetch store price comparisons.')
      toast.error(errorMsg)
    } finally {
      setLoading(false)
    }
  }

  const QUICK_SEARCH_ITEMS = [
    'Amul Milk 1L',
    'Whole Wheat Bread',
    'Eggs 6 pack',
    'Aashirvaad Atta 5kg',
    'Fortune Sunflower Oil 1L',
    'Tata Tea Gold 500g',
  ]

  const handleManualSearch = (e) => {
    e.preventDefault()
    const query = inputQuery.trim()
    if (!query) return
    setScanResult(null)
    // Search exactly what the user typed (comma-separated items if they list multiple)
    const items = query.includes(',')
      ? query.split(',').map((s) => s.trim()).filter(Boolean)
      : [query]
    executeSearch({ products: items })
  }

  const handleQuickSearch = (itemName) => {
    setInputQuery(itemName)
    setScanResult(null)
    executeSearch({ products: [itemName] })
  }

  const handleForceRefresh = () => {
    if (!inputQuery.trim() && results.length === 0) return
    const productNames = results.map((r) => r?.productName).filter(Boolean)
    executeSearch({
      products: productNames.length > 0 ? productNames : [inputQuery.trim()],
      forceRefresh: true,
    })
  }

  const findTrackedAlert = (productName) => {
    const normalized = (productName || '').trim().toLowerCase()
    if (!normalized) return null
    return alerts.find(
      (a) =>
        (a.productQuery || '').trim().toLowerCase() === normalized &&
        (!a.pincode || a.pincode === locationContext.pincode)
    )
  }

  const handleToggleTrackProduct = async (product, minPrice, bestSite) => {
    if (!requireLogin()) return
    const name = (product?.productName || '').trim()
    if (!name) return
    const key = name.toLowerCase()
    const existing = findTrackedAlert(name)

    setTrackingProductKey(key)
    try {
      if (existing) {
        await deletePriceAlert(existing.id)
        setAlerts((prev) => prev.filter((a) => a.id !== existing.id))
        toast.success(`Stopped tracking "${name}".`)
      } else {
        const created = await createPriceAlert({
          productQuery: name,
          pincode: locationContext.pincode,
          location: locationContext.city,
          currentPrice: minPrice > 0 ? minPrice : null,
          bestSite: bestSite || null,
        })
        setAlerts((prev) => [created, ...prev.filter((a) => a.id !== created.id)])
        toast.success(`Price drop alert active for "${name}"!`)
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to update price alert.'))
    } finally {
      setTrackingProductKey(null)
    }
  }

  const handleCheckAllAlerts = async () => {
    if (!requireLogin()) return
    setCheckingAlerts(true)
    try {
      const updated = await checkPriceAlerts()
      const list = Array.isArray(updated) ? updated : []
      setAlerts(list)
      const triggered = list.filter((a) => a.triggered || a.isLowestRecordedPrice)
      if (triggered.length > 0) {
        toast.success(`${triggered.length} tracked item${triggered.length > 1 ? 's' : ''} at record low or target price!`)
      } else {
        toast.success('Refreshed all tracked price alerts.')
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to check price drops.'))
    } finally {
      setCheckingAlerts(false)
    }
  }

  const handleDeleteAlert = async (id) => {
    if (!requireLogin()) return
    try {
      await deletePriceAlert(id)
      setAlerts((prev) => prev.filter((a) => a.id !== id))
      toast.success('Price alert removed.')
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to remove price alert.'))
    }
  }

  const handleQuickCompareFromAlert = (productQuery) => {
    if (!productQuery) return
    setScanResult(null)
    setInputQuery(productQuery)
    executeSearch({ products: [productQuery] })
  }

  const handleOpenScanner = () => {
    if (!requireLogin()) return
    setShowScanModal(true)
  }

  const handleScanApplied = (result) => {
    const items = Array.isArray(result?.items) ? result.items : []
    const productQueries = items
      .map((item) => {
        const name = (item?.name || '').trim()
        const brand = (item?.brand || '').trim()
        if (!name) return ''
        if (brand && !name.toLowerCase().includes(brand.toLowerCase())) {
          return `${brand} ${name}`
        }
        return name
      })
      .filter(Boolean)

    const queryText = result?.suggestedQuery || productQueries.join(', ')
    if (!queryText) return

    setScanResult(result)
    setInputQuery(queryText)
    toast.success(
      items.length === 1
        ? `Identified "${productQueries[0]}" — comparing prices!`
        : `Identified ${items.length} items from photo — comparing prices!`,
    )
    executeSearch({
      products: productQueries.length > 0 ? productQueries : undefined,
      text: productQueries.length === 0 ? queryText : undefined,
    })
  }

  const handleSelectOffer = (productIdx, option) => {
    setSelectedOffers(prev => ({
      ...prev,
      [productIdx]: option
    }))
  }

  const handleApplyStrategy = (type, selectionMap) => {
    setSelectedOffers(selectionMap)
    toast.success(type === 'WHOLE_CART' ? 'Applied All-in-One Cart strategy!' : 'Applied Maximum Savings Split strategy!')
  }

  const handleSelectLocation = (newLoc) => {
    setLocationContext(newLoc)
    try {
      localStorage.setItem('smart_grocery_location', JSON.stringify(newLoc))
    } catch {
      // ignore
    }
    toast.success(`Delivery location updated to ${newLoc.label}`)
    if (inputQuery.trim()) {
      executeSearch({
        text: inputQuery,
        pincode: newLoc.pincode,
        location: newLoc.city
      })
    }
  }

  const handleAddToBuyQueue = async () => {
    if (!requireLogin()) return
    const selectedList = Object.entries(selectedOffers).map(([pIdx, offer]) => {
      const product = results[pIdx]
      return {
        productName: product?.productName || offer.productTitle,
        store: offer.site,
        price: offer.price,
        productUrl: offer.productUrl
      }
    })

    if (selectedList.length === 0) {
      toast.error('Please select at least one offer.')
      return
    }

    setAddingToQueue(true)
    try {
      await Promise.all(selectedList.map(item =>
        createGrocery({
          name: `${item.productName} (${item.store} - ₹${item.price})`,
          category: 'PRODUCE',
          quantity: 1,
          purchased: false,
          expiryDate: null
        })
      ))

      toast.success(`Added ${selectedList.length} items to your Buy Queue!`)
      navigate('/shopping-list')
    } catch {
      toast.error('Failed to add items to Buy Queue.')
    } finally {
      setAddingToQueue(false)
    }
  }

  // BarChart colors
  const CHART_COLORS = ['#0284c7', '#0d9488', '#8b5cf6', '#f59e0b', '#ec4899', '#6366f1']

  const chartData = analytics?.categorySpend 
    ? Object.entries(analytics.categorySpend).map(([category, amount]) => ({ category, amount }))
    : []

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-28 sm:pb-12">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-sky-950 text-white p-6 md:p-8">
        <div className="relative z-10 max-w-3xl space-y-4">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-balance">
            Compare Grocery Prices Across All Major Stores
          </h1>
          <p className="text-slate-300 text-sm md:text-base leading-relaxed">
            Real-time price comparison across Blinkit, Swiggy Instamart, Zepto, Amazon India, Flipkart & BigBasket. Pick the best deals and send them straight to your Buy Queue.
          </p>

          {/* Delivery Location Selector */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowLocationModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
              title="Click to change delivery pincode or city"
            >
              <MapPin size={13} className="text-emerald-400" aria-hidden="true" />
              <span>Delivering to: <strong className="text-sky-200">{locationContext.label}</strong></span>
              <ChevronDown size={12} className="text-slate-300" aria-hidden="true" />
            </button>
            <span className="text-xs text-slate-300 hidden sm:inline">
              Prices & dark-store stock aligned with this PIN
            </span>
          </div>

          {/* Search Form */}
          <search>
            <form onSubmit={handleManualSearch} className="pt-2 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <label htmlFor={searchInputId} className="sr-only">
                  Search grocery products or paste a recipe
                </label>
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 w-4.5 h-4.5 pointer-events-none" aria-hidden="true" />
                <input
                  id={searchInputId}
                  name="query"
                  type="search"
                  value={inputQuery}
                  onChange={(e) => setInputQuery(e.target.value)}
                  placeholder="Search a product (e.g. Amul Taaza Milk 1L)..."
                  className="w-full bg-white/10 text-white placeholder-slate-300 border border-white/20 rounded-xl pl-11 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 focus:bg-white/15 transition-[background-color,border-color] duration-150"
                />
              </div>
              <div className="flex flex-wrap sm:flex-nowrap gap-2.5">
                <button
                  type="button"
                  onClick={handleOpenScanner}
                  disabled={loading}
                  aria-label="Scan barcode or kitchen photo"
                  title="Upload or capture a grocery photo or barcode"
                  className="flex-1 sm:flex-initial bg-white/15 hover:bg-white/25 text-white border border-white/25 font-bold px-4 py-3 rounded-xl transition-[transform,background-color] duration-150 active:scale-[0.97] flex items-center justify-center gap-2 disabled:opacity-50 whitespace-nowrap cursor-pointer text-sm"
                >
                  <Camera className="w-4.5 h-4.5 text-sky-300" aria-hidden="true" />
                  <span>Scan Photo</span>
                </button>
                <button
                  type="submit"
                  disabled={loading || !inputQuery.trim()}
                  className="flex-1 sm:flex-initial bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold px-5 py-3 rounded-xl transition-[transform,background-color] duration-150 active:scale-[0.97] flex items-center justify-center gap-2 disabled:opacity-50 whitespace-nowrap cursor-pointer text-sm"
                >
                  {loading ? <Loader2 className="animate-spin w-4.5 h-4.5" aria-hidden="true" /> : <><Sparkles size={16} aria-hidden="true" /> Search Prices</>}
                </button>
              </div>
            </form>
          </search>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-medium text-slate-300">Quick search:</span>
            {QUICK_SEARCH_ITEMS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => handleQuickSearch(item)}
                disabled={loading}
                className="rounded-full border border-white/20 bg-white/10 hover:bg-white/20 px-3 py-1 text-xs font-medium text-white transition-[transform,background-color] duration-150 active:scale-[0.97] disabled:opacity-50 cursor-pointer"
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Scanned Photo Summary Strip */}
      {scanResult?.items?.length > 0 && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-900 uppercase tracking-wider">
              <ScanBarcode size={15} className="text-sky-600" aria-hidden="true" />
              <span>Identified from Photo ({scanResult.source === 'GEMINI_VISION' ? 'Gemini Vision' : 'Smart Match'})</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {scanResult.items.map((item, idx) => (
                <div
                  key={idx}
                  className="inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-white border border-sky-200 px-3 py-1.5 text-xs text-slate-800 shadow-2xs"
                >
                  <span className="font-bold text-slate-900">{item.name}</span>
                  {item.brand && (
                    <span className="rounded-md bg-sky-100 text-sky-800 px-1.5 py-0.5 text-[10px] font-bold">
                      {item.brand}
                    </span>
                  )}
                  {item.barcode && (
                    <span className="rounded-md bg-slate-100 text-slate-700 px-1.5 py-0.5 text-[10px] font-mono">
                      #{item.barcode}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenScanner}
              className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <Camera size={13} aria-hidden="true" />
              Scan Another
            </button>
            <button
              type="button"
              onClick={() => setScanResult(null)}
              aria-label="Dismiss scanned photo summary"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-sky-100 transition cursor-pointer"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Lowest Recorded Price Alert Strip */}
      {!loading && !dismissedLowBanner && results.some((p) => p?.priceTrend?.isLowestRecordedPrice) && (
        <div className="rounded-2xl border border-emerald-300 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <BellRing size={18} aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                Lowest Recorded Price Alert
              </p>
              <p className="text-sm font-semibold text-slate-900">
                {results
                  .filter((p) => p?.priceTrend?.isLowestRecordedPrice)
                  .map((p) => `${p.productName} (₹${p.priceTrend.currentLowestPrice})`)
                  .join(' · ')}{' '}
                — now at the lowest tracked price in {locationContext.city}!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDismissedLowBanner(true)}
            aria-label="Dismiss lowest price alert"
            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 transition self-end sm:self-center cursor-pointer"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Smart Basket Optimizer (only useful when comparing 2+ products) */}
      {results.length > 1 && !loading && (
        <SmartBasketOptimizer
          products={results}
          locationContext={locationContext}
          onApplyStrategy={handleApplyStrategy}
        />
      )}

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Comparison Cards Section (2 Cols) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Store className="w-5 h-5 text-sky-600" />
              Store Price Comparisons
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-3 py-1 rounded-full flex items-center gap-1.5">
                <MapPin size={11} className="text-emerald-600" /> {locationContext.city} ({locationContext.pincode})
              </span>
              {results.length > 0 && (
                <>
                  <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
                    {results.length} Products
                  </span>
                  <button
                    type="button"
                    onClick={handleForceRefresh}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-3 py-1 rounded-full transition cursor-pointer disabled:opacity-50"
                    title="Record a fresh live price snapshot"
                  >
                    <RefreshCw size={11} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
                    Refresh Snapshot
                  </button>
                </>
              )}
            </div>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((n) => (
                <div key={n} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm animate-pulse space-y-4">
                  <div className="h-6 bg-slate-200 rounded w-1/3" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="h-24 bg-slate-100 rounded-xl" />
                    <div className="h-24 bg-slate-100 rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          ) : results.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center border border-slate-200 space-y-3">
              <Search className="w-10 h-10 text-slate-300 mx-auto" aria-hidden="true" />
              <h3 className="text-lg font-bold text-slate-900">Search a product to check store prices</h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Enter a single product above (or pick a quick search chip) to compare offers from Blinkit, Instamart, Zepto, Amazon & Flipkart. Tip: separate multiple items with commas.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {results.map((product, pIdx) => {
                const selectedOption = selectedOffers[pIdx]
                const cardImg = product.imageUrl || (product.options && product.options[0]?.imageUrl) || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=400&q=80'

                const prices = (product.options || []).map(o => o.price).filter(p => p > 0)
                const minPrice = prices.length > 0 ? Math.min(...prices) : 0
                const maxPrice = prices.length > 0 ? Math.max(...prices) : 0
                const cheapestOption = (product.options || []).find(o => o.isCheapest) || product.options?.[0]
                const trackedAlert = findTrackedAlert(product.productName)
                const isTrackingThis = trackingProductKey === (product.productName || '').trim().toLowerCase()

                return (
                  <div key={pIdx} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition space-y-4">
                    <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-4 gap-3">
                      <div className="flex items-center gap-3">
                        <img 
                          src={cardImg} 
                          alt={product.productName} 
                          className="w-14 h-14 object-cover rounded-xl border border-slate-200 shrink-0" 
                          onError={(e) => {
                            e.currentTarget.onerror = null
                            e.currentTarget.src = getFallbackImage(product.productName) || GLOBAL_FALLBACK_IMAGE
                          }}
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-bold text-slate-900 capitalize">{product.productName}</h3>
                            {product.dataSource === 'LIVE' ? (
                              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                                Live web search
                              </span>
                            ) : product.dataSource === 'CACHED' ? (
                              <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800">
                                Cached snapshot
                              </span>
                            ) : (
                              <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                                Estimated fallback
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                            {minPrice > 0 && maxPrice > 0 ? (
                              minPrice === maxPrice 
                                ? <>{formatPrice(minPrice)} across {prices.length} stores</>
                                : <>{formatPrice(minPrice)} – {formatPrice(maxPrice)} across {prices.length} stores</>
                            ) : 'Compare across top grocery platforms'}
                          </p>
                          {product.dataNote && (
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {product.dataNote}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleTrackProduct(product, minPrice, cheapestOption?.site)}
                          disabled={isTrackingThis}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer disabled:opacity-50 ${
                            trackedAlert
                              ? 'bg-sky-50 border-sky-300 text-sky-800 hover:bg-sky-100'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                          title={trackedAlert ? 'Click to stop tracking price drops' : 'Track historical prices and alert on lowest price'}
                        >
                          {trackedAlert ? <BellRing size={13} className="text-sky-600" aria-hidden="true" /> : <Bell size={13} aria-hidden="true" />}
                          <span>{trackedAlert ? 'Tracking' : 'Track Price'}</span>
                        </button>
                        {selectedOption && (
                          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl flex items-center gap-1">
                            <Check size={12} /> Selected: {selectedOption.site} (₹{selectedOption.price})
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Historical Price Trend & Sparkline */}
                    {product.priceTrend && (
                      <PriceTrendSparkline priceTrend={product.priceTrend} />
                    )}

                    {/* Store Offers Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {product.options && product.options.map((option, oIdx) => {
                        const isSelected = selectedOption?.site === option.site
                        const isCheapest = option.isCheapest

                        return (
                          <div
                            key={oIdx}
                            role="button"
                            tabIndex={0}
                            aria-pressed={isSelected}
                            onClick={() => handleSelectOffer(pIdx, option)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                handleSelectOffer(pIdx, option)
                              }
                            }}
                            className={`relative p-4 rounded-xl border transition-[transform,background-color,border-color] duration-150 active:scale-[0.99] cursor-pointer flex flex-col justify-between space-y-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                              isSelected
                                ? 'border-sky-600 bg-sky-50/70'
                                : isCheapest
                                ? 'border-emerald-300 bg-emerald-50/40 hover:border-emerald-400'
                                : 'border-slate-200 bg-slate-50/50 hover:bg-white hover:border-slate-300'
                            }`}
                          >
                            {/* Badges Header */}
                            <div className="flex items-start justify-between gap-2">
                              <StoreLogoBadge storeName={option.site} />

                              {isCheapest && (
                                <span className="shrink-0 whitespace-nowrap text-[11px] font-bold text-emerald-900 bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                                  <TrendingDown size={11} aria-hidden="true" /> Cheapest
                                </span>
                              )}
                            </div>

                            {/* Product Title & Details */}
                            <div>
                              <p className="text-xs text-slate-700 line-clamp-2 font-medium">{option.productTitle}</p>
                              {option.rating && (
                                <div className="flex items-center gap-1 mt-1 text-xs text-amber-800 font-semibold tabular-nums">
                                  <Star size={12} className="fill-amber-400 stroke-amber-600" aria-hidden="true" />
                                  <span>{option.rating}</span>
                                </div>
                              )}
                            </div>

                            {/* Price & Action Row */}
                            <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 gap-2">
                              <div className="text-lg font-extrabold text-slate-950 tabular-nums">
                                {formatPrice(option.price)}
                              </div>

                              <div className="flex items-center gap-2">
                                <a
                                  href={resolveStoreTargetUrl(option.site, option.productTitle || product.productName, option.productUrl)}
                                  target={isMobileDevice() ? '_self' : '_blank'}
                                  rel="noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-[transform,background-color] duration-150 active:scale-[0.97] whitespace-nowrap"
                                  title={isMobileDevice() ? `Launch ${option.site} mobile app` : `Open direct product page on ${option.site}`}
                                >
                                  {isMobileDevice() ? (
                                    <>Open App <Smartphone size={11} aria-hidden="true" /></>
                                  ) : (
                                    <>Open Page <ExternalLink size={11} aria-hidden="true" /></>
                                  )}
                                </a>

                                <div aria-hidden="true" className={`w-5 h-5 rounded-full border flex items-center justify-center transition-[background-color,border-color] duration-150 ${
                                  isSelected ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-300 bg-white'
                                }`}>
                                  {isSelected && <Check size={12} />}
                                </div>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}

              {/* Action Bar */}
              <div className="sticky bottom-3 z-20 bg-slate-950 text-white p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-slate-800">
                <div>
                  <p className="text-sm font-bold">Ready to Add to Buy Queue?</p>
                  <p className="text-xs text-slate-300 tabular-nums">
                    {Object.keys(selectedOffers).length} store offers selected
                  </p>
                </div>
                <Button
                  variant="primary"
                  onClick={handleAddToBuyQueue}
                  disabled={addingToQueue || Object.keys(selectedOffers).length === 0}
                  className="border-emerald-500 bg-emerald-500 hover:bg-emerald-400 hover:border-emerald-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {addingToQueue ? <Loader2 className="animate-spin w-4 h-4" aria-hidden="true" /> : <>Add Selected to Buy Queue <ArrowRight size={16} aria-hidden="true" /></>}
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Analytics & Savings Sidebar (1 Col) */}
        <div className="space-y-6">
          <PriceAlertsPanel
            alerts={alerts}
            loading={alertsLoading}
            checking={checkingAlerts}
            onCheckAll={handleCheckAllAlerts}
            onDeleteAlert={handleDeleteAlert}
            onQuickCompare={handleQuickCompareFromAlert}
          />

          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <TrendingDown className="w-5 h-5 text-emerald-600" />
              Monthly Savings Insights
            </h3>

            {analytics ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <p className="text-xs text-slate-600 font-medium">Total Spend</p>
                    <p className="text-xl font-black text-slate-900 tabular-nums">{formatPrice(analytics.totalSpend || 0)}</p>
                  </div>
                  <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100">
                    <p className="text-xs text-emerald-800 font-medium">Est. Savings</p>
                    <p className="text-xl font-black text-emerald-800 tabular-nums">{formatPrice(analytics.estimatedSavings || 0)}</p>
                  </div>
                </div>

                {!isLoggedIn && (
                  <p className="text-xs text-slate-600">
                    Sign in to track your personal savings across completed orders.
                  </p>
                )}

                {chartData.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-semibold text-slate-700">Spend by category</p>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
                          <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip formatter={(value) => [formatPrice(value), 'Spend']} />
                          <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                            {chartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>
            ) : analyticsLoading ? (
              <p className="text-xs text-slate-500">Loading analytics summary...</p>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-slate-600">
                  {analyticsError || 'No monthly savings history yet.'}
                </p>
                {isLoggedIn && (
                  <button
                    type="button"
                    onClick={loadAnalytics}
                    className="text-xs font-semibold text-slate-900 underline underline-offset-4"
                  >
                    Retry
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Location Selector Modal */}
      <LocationSelectorModal
        isOpen={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        currentLocation={locationContext}
        onSelectLocation={handleSelectLocation}
      />

      {/* Barcode / Kitchen Photo Scan Modal */}
      <PhotoScanModal
        isOpen={showScanModal}
        onClose={() => setShowScanModal(false)}
        onScanApplied={handleScanApplied}
      />
    </div>
  )
}
