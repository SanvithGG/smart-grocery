import { useEffect, useRef, useState } from 'react'
import {
  Bell,
  Clock,
  Grid2x2,
  Grip,
  Home,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Package2,
  ShoppingCart,
  Search,
  Settings,
  Menu,
  RotateCcw,
  Sparkles,
  X
} from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Button from './ui/Button'
import { useToast } from './ui/toast'
import { acknowledgeExpiryAlert, getExpiryAlerts, getGroceries } from '../services/groceryService'
import { clearSession, getSession } from '../utils/session'
import RecipeModal from './RecipeModal'

const AVAILABILITY_THRESHOLD = 3

function buildNotifications(items, expiryAlerts) {
  const availableItems = items
    .filter((item) => !item.purchased && item.quantity >= AVAILABILITY_THRESHOLD)
    .sort((first, second) => second.quantity - first.quantity)
  const lowStockItems = items
    .filter((item) => !item.purchased && item.quantity > 0 && item.quantity < AVAILABILITY_THRESHOLD)
    .sort((first, second) => first.quantity - second.quantity)

  const availabilityNotification =
    availableItems.length > 0
      ? [
          {
            id: 'availability',
            type: 'availability',
            title: 'Availability Alert',
            message: `${availableItems.length} items are available with quantity ${AVAILABILITY_THRESHOLD}+`,
            actionLabel: 'Open Inventory',
          },
        ]
      : []

  const lowStockNotifications = lowStockItems.map((item) => ({
    id: `low-stock-${item.id}`,
    itemId: item.id,
    type: 'low-stock',
    title: `${item.name} is running low`,
    message: `${item.category} | Only ${item.quantity} ${item.quantity === 1 ? 'unit' : 'units'} left`,
    actionLabel: 'Open Inventory',
  }))

  const expiryNotifications = expiryAlerts.map((alert) => ({
    id: `expiry-${alert.itemId}`,
    itemId: alert.itemId,
    type: 'expiry',
    title: alert.itemName,
    message: `${alert.category} | ${alert.message}`,
    actionLabel: 'Open Reminder',
  }))

  return [...expiryNotifications, ...lowStockNotifications, ...availabilityNotification]
}

function AppShell() {
  const toast = useToast()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { username, token } = getSession()
  const isLoggedIn = !!token
  const appsRef = useRef(null)
  const accountRef = useRef(null)
  const bellRef = useRef(null)
  const [bellOpen, setBellOpen] = useState(false)
  const [appsOpen, setAppsOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [recipeModalOpen, setRecipeModalOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  const updateFilter = (key, value) => {
    const params = new URLSearchParams(searchParams)
    if (value) params.set(key, value)
    else params.delete(key)
    
    if (location.pathname !== '/') {
      navigate('/?' + params.toString())
      setTimeout(() => {
        document.getElementById('shop-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 300)
    } else {
      setSearchParams(params, { replace: true })
      document.getElementById('shop-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const toggleCategory = (id) => {
    const params = new URLSearchParams(searchParams)
    if (!id) {
       params.delete('category')
    } else {
       const currentCategories = params.getAll('category')
       if (currentCategories.includes(id)) {
          params.delete('category')
          currentCategories.filter(c => c !== id).forEach(c => params.append('category', c))
       } else {
          params.append('category', id)
       }
    }

    if (location.pathname !== '/') {
      navigate('/?' + params.toString())
      setTimeout(() => {
        document.getElementById('shop-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 300)
    } else {
      setSearchParams(params, { replace: true })
      document.getElementById('shop-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const refreshNotifications = async () => {
    try {
      const [itemsResponse, expiryAlertsResponse] = await Promise.all([
        getGroceries(),
        getExpiryAlerts(),
      ])

      setNotifications(buildNotifications(itemsResponse, expiryAlertsResponse))
    } catch {
      setNotifications([])
    }
  }

  const closeMenus = () => {
    setBellOpen(false)
    setAppsOpen(false)
    setAccountOpen(false)
  }

  const handleLogout = () => {
    clearSession()
    navigate('/')
  }

  const handleOpenShortcut = ({ to, end, state }) => {
    closeMenus()
    navigate(to, { state, replace: Boolean(end && location.pathname === to) })
  }

  const handleOpenNotification = (notification) => {
    closeMenus()

    if (notification.type === 'expiry') {
      navigate('/dashboard', { state: { openSection: 'kitchen-reminders' } })
      return
    }

    navigate('/inventory')
  }

  const handleDeleteNotification = async (notification) => {
    if (notification.type !== 'expiry' || !notification.itemId) {
      return
    }

    try {
      await acknowledgeExpiryAlert(notification.itemId)
      await refreshNotifications()
      window.dispatchEvent(new Event('grocery-data-changed'))
      toast.success('Notification removed.')
    } catch {
      await refreshNotifications()
      toast.error('Could not remove this notification.')
    }
  }

  useEffect(() => {
    if (!isLoggedIn) return
    let cancelled = false

    Promise.all([
      getGroceries(),
      getExpiryAlerts(),
    ])
      .then(([itemsResponse, expiryAlertsResponse]) => {
        if (cancelled) {
          return
        }

        const nextNotifications = buildNotifications(itemsResponse, expiryAlertsResponse)
        setNotifications(nextNotifications)
        // Notifications are accessible via the bell icon — no auto-popup
      })
      .catch(() => {
        if (!cancelled) {
          setNotifications([])
        }
      })

    return () => {
      cancelled = true
    }
  }, [isLoggedIn])

  useEffect(() => {
    if (!isLoggedIn) return
    let cancelled = false

    Promise.all([
      getGroceries(),
      getExpiryAlerts(),
    ])
      .then(([itemsResponse, expiryAlertsResponse]) => {
        if (!cancelled) {
          setNotifications(buildNotifications(itemsResponse, expiryAlertsResponse))
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNotifications([])
        }
      })

    return () => {
      cancelled = true
    }
  }, [location.pathname, isLoggedIn])

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!bellRef.current?.contains(event.target)) {
        setBellOpen(false)
      }

      if (!appsRef.current?.contains(event.target)) {
        setAppsOpen(false)
      }

      if (!accountRef.current?.contains(event.target)) {
        setAccountOpen(false)
      }
    }

    window.addEventListener('pointerdown', handlePointerDown)
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setBellOpen(false)
        setAppsOpen(false)
        setAccountOpen(false)
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const accountLabel = username || 'user'
  const accountInitial = accountLabel.charAt(0).toUpperCase() || 'U'
  
  const activeCategories = searchParams.getAll('category')
  const activeFilterCount = activeCategories.length + (searchParams.get('search') ? 1 : 0)

  const navigationItems = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, hasNewContent: true },
    { to: '/inventory', label: 'Inventory', icon: Package2, hasNewContent: false },
    { to: '/shopping-list', label: 'Buy Queue', icon: ShoppingCart, hasNewContent: false },
  ]
  const appItems = [
    ...navigationItems,
    {
      label: 'Smart Picks',
      icon: Lightbulb,
      to: '/dashboard',
      state: { openSection: 'recommendations' },
    },
    {
      label: 'Reminders',
      icon: Clock,
      to: '/dashboard',
      state: { openSection: 'kitchen-reminders' },
    },
    {
      label: 'Recent List',
      icon: Grid2x2,
      to: '/dashboard',
      state: { openSection: 'recent-list' },
    },
    { label: 'Settings', icon: Settings, to: '/settings' },
  ]

  return (
    <div className='simple-ui min-h-screen bg-slate-50 text-slate-900'>
      <header className='sticky top-0 z-40 w-full bg-white border-b border-slate-200'>
        <div className='mx-auto max-w-7xl flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between sm:px-6 lg:px-8'>
          
          <div className="flex items-center justify-between gap-4 shrink-0">
            <div className='flex items-center min-w-0'>
              <NavLink to='/' className='flex items-center gap-2.5 shrink-0 rounded-lg focus-visible:outline-offset-4'>
                <span className='flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950 text-white'>
                  <ShoppingCart className='h-4 w-4' strokeWidth={2.25} />
                </span>
                <span className='text-[15px] font-bold tracking-tight text-slate-950 whitespace-nowrap'>
                  Smart Grocery
                </span>
              </NavLink>
              <nav className='hidden lg:flex items-center gap-1 ml-6'>
                {navigationItems.map((item) => (
                  <NavLink
                    key={`top-${item.to}`}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => 
                      `flex items-center px-3 py-1.5 rounded-lg transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] text-[14px] font-medium whitespace-nowrap ${isActive ? 'text-slate-950 bg-slate-100 font-semibold' : 'text-slate-600 hover:text-slate-950 hover:bg-slate-50'}`
                    }
                  >
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </nav>
            </div>

            <div className="flex items-center gap-1 md:hidden">
              <button
                type='button'
                aria-label='Open notifications'
                aria-expanded={bellOpen}
                onClick={() => {
                  setBellOpen((current) => !current)
                  setAppsOpen(false)
                  setAccountOpen(false)
                  setMenuOpen(false)
                }}
                className='flex items-center justify-center min-w-11 min-h-11 rounded-lg border border-transparent text-slate-700 transition-[transform,background-color] duration-150 active:scale-[0.97] hover:bg-slate-50 relative'
              >
                <Bell className='h-5 w-5' aria-hidden='true' />
                {notifications.length > 0 && (
                  <span className='absolute right-2 top-2 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums'>
                    {notifications.length}
                  </span>
                )}
              </button>

              <button
                type='button'
                aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(!menuOpen)}
                className="flex items-center justify-center min-w-11 min-h-11 rounded-lg text-slate-700 hover:bg-slate-50 transition-[transform,background-color] duration-150 active:scale-[0.97] border border-slate-200 bg-white"
              >
                 {menuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
              </button>
            </div>
          </div>

          <div className="w-full md:flex-1 md:min-w-[200px] md:max-w-md lg:max-w-lg md:mx-4">
             <div className='relative w-full'>
                <Search className='absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 pointer-events-none' />
                <input
                  type='text'
                  value={searchParams.get('search') || ''}
                  onChange={(e) => updateFilter('search', e.target.value)}
                  placeholder='Search groceries...'
                  aria-label='Search groceries'
                  className='w-full rounded-lg bg-slate-100 py-2 pl-10 pr-4 text-sm font-medium outline-none transition-[background-color,border-color] duration-150 focus:bg-white focus:border-slate-300 border border-transparent placeholder:text-slate-500 hover:bg-slate-200/70'
                />
              </div>
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0">

              <div className='relative' ref={bellRef}>
                <button
                  type='button'
                  aria-label='Open notifications'
                  onClick={() => {
                    setBellOpen((current) => !current)
                    setAppsOpen(false)
                    setAccountOpen(false)
                  }}
                  className='flex items-center justify-center min-w-11 min-h-11 rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 relative'
                >
                  <Bell className='h-5 w-5' />
                  {notifications.length > 0 && (
                    <span className='absolute right-1.5 top-1.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-semibold text-white'>
                      {notifications.length}
                    </span>
                  )}
                </button>

                  {bellOpen && (
                    <div className='absolute right-0 top-14 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-lg border border-slate-200 bg-white p-4 shadow-lg'>
                      <div className='flex items-center justify-between gap-3'>
                        <div>
                          <p className='text-xs font-semibold uppercase text-sky-700'>Notifications</p>
                          <p className='mt-1 text-sm text-slate-500'>Stored alerts after login</p>
                        </div>
                        <Button type='button' onClick={() => setBellOpen(false)} variant='secondary' size='sm'>
                          Close
                        </Button>
                      </div>

                      <div className='mt-4 space-y-3'>
                        {notifications.length === 0 && (
                          <p className='rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-500'>
                            No notifications right now.
                          </p>
                        )}

                        {notifications.map((notification) => (
                          <article
                            key={notification.id}
                            className='rounded-lg border border-slate-200 bg-slate-50 px-4 py-4'
                          >
                            <div className='flex items-start justify-between gap-3'>
                              <div>
                                <p className='text-sm font-semibold text-slate-900'>{notification.title}</p>
                                <p className='mt-1 text-sm text-slate-500'>{notification.message}</p>
                              </div>
                              {notification.type === 'expiry' && (
                                <Button
                                  type='button'
                                  onClick={() => handleDeleteNotification(notification)}
                                  variant='danger'
                                  size='sm'
                                >
                                  Delete
                                </Button>
                              )}
                            </div>
                            <Button
                              type='button'
                              onClick={() => handleOpenNotification(notification)}
                              variant='secondary'
                              size='sm'
                              className='mt-4 rounded-lg'
                            >
                              {notification.actionLabel}
                            </Button>
                          </article>
                        ))}
                      </div>
                    </div>
                  )}
              </div>

              <div className='relative' ref={appsRef}>
                <button
                  type='button'
                  aria-label='Open shortcuts'
                  aria-expanded={appsOpen}
                  onClick={() => {
                    setAppsOpen((current) => !current)
                    setBellOpen(false)
                    setAccountOpen(false)
                  }}
                  className={`flex items-center justify-center min-w-11 min-h-11 rounded-lg border text-slate-700 transition-[transform,background-color,border-color] duration-150 active:scale-[0.97] ${
                    appsOpen
                      ? 'border-sky-200 bg-sky-50'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <Grip className='h-5 w-5' aria-hidden='true' />
                </button>

                  {appsOpen && (
                    <div className='absolute right-0 top-14 z-50 w-[min(24rem,calc(100vw-2rem))] rounded-lg border border-slate-200 bg-white p-4 shadow-lg'>
                      <div className='rounded-lg bg-slate-50 p-4'>
                        <p className='text-xs font-semibold uppercase text-sky-700'>Shortcuts</p>
                        <h3 className='mt-1 text-lg font-semibold text-slate-950'>Open a page</h3>

                        <div className='mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4'>
                          {appItems.map((item) => (
                            <button
                              key={`${item.label}-${item.to}-${item.state?.openSection || 'page'}`}
                              type='button'
                              onClick={() => handleOpenShortcut(item)}
                              className='group flex flex-col items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-3 text-center transition hover:bg-slate-100'
                            >
                              <span className='flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition group-hover:bg-slate-900 group-hover:text-white'>
                                <item.icon className='h-4 w-4' />
                              </span>
                              <span className='text-xs font-semibold text-slate-700'>{item.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
              </div>

              {!isLoggedIn ? (
                <NavLink
                  to="/login"
                  className="flex items-center justify-center h-11 px-5 ml-2 rounded-lg font-semibold text-sm text-slate-900 border border-slate-200 bg-white hover:bg-slate-50 transition shadow-sm whitespace-nowrap"
                >
                  Log in
                </NavLink>
              ) : (
                <div className='relative flex flex-col items-center border-l border-slate-200 pl-4 ml-1' ref={accountRef}>
                   <button
                    type='button'
                    aria-label='Open account menu'
                    aria-expanded={accountOpen}
                    onClick={() => {
                      setAccountOpen((current) => !current)
                      setBellOpen(false)
                      setAppsOpen(false)
                    }}
                    className={`flex items-center justify-center min-w-11 min-h-11 rounded-full border text-slate-900 transition-[transform,background-color,border-color] duration-150 active:scale-[0.97] ${
                      accountOpen ? 'border-sky-300 bg-sky-50' : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                   >
                    <span className='flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-950'>
                      {accountInitial}
                    </span>
                   </button>
                   <span className='mt-1 text-[11px] font-medium text-slate-500 leading-none'>
                     {accountLabel}
                   </span>

                  {accountOpen && (
                    <div className='absolute right-0 top-16 z-50 w-[min(20rem,calc(100vw-2rem))] rounded-lg border border-slate-200 bg-white p-4 shadow-lg'>
                      <div className='rounded-lg bg-slate-50 px-5 py-5 text-center'>
                        <div className='flex justify-center'>
                          <span className='flex h-14 w-14 items-center justify-center rounded-full border border-slate-300 bg-white text-xl font-bold text-slate-900'>
                            {accountInitial}
                          </span>
                        </div>
                        <h3 className='mt-3 text-xl font-semibold text-slate-950'>Hi, {accountLabel}!</h3>
                      </div>

                      <div className='mt-4 space-y-2 rounded-lg bg-slate-50 p-2'>
                        <Button
                          type='button'
                          onClick={() => handleOpenShortcut({ to: '/settings' })}
                          variant='secondary'
                          size='lg'
                          fullWidth
                          className='rounded-lg text-base'
                        >
                          <Settings className='h-4 w-4' />
                          Settings
                        </Button>
                        <Button
                          type='button'
                          onClick={handleLogout}
                          variant='danger'
                          size='lg'
                          fullWidth
                          className='rounded-lg text-base'
                        >
                          <LogOut className='h-4 w-4' />
                          Logout
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
          </div>
        </div>

        <div className='hidden md:flex mx-auto w-full max-w-7xl items-center justify-between px-4 pb-3 sm:px-6 lg:px-8 gap-3'>
          <div className='flex items-center gap-2 overflow-x-auto hide-scrollbar edge-fade-x flex-1 pr-6 scroll-smooth'>
            <button 
              type='button' 
              onClick={() => toggleCategory('')}
              className={`flex items-center px-3.5 py-1.5 rounded-full whitespace-nowrap transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] border text-[13px] ${activeCategories.length === 0 ? 'bg-slate-950 border-slate-950 text-white font-semibold' : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:text-slate-950 font-medium'}`}
            >
              All Categories
            </button>
            
            {[
              { id: 'PRODUCE', label: 'Produce' },
              { id: 'DAIRY', label: 'Dairy' },
              { id: 'BAKERY', label: 'Bakery' },
              { id: 'BEVERAGES', label: 'Beverages' },
              { id: 'SNACKS', label: 'Snacks' },
              { id: 'HOUSEHOLD', label: 'Household' },
              { id: 'ESSENTIALS', label: 'Essentials' }
            ].map(({ id, label }) => (
              <button 
                key={id}
                type='button' 
                onClick={() => toggleCategory(id)}
                className={`flex items-center px-3.5 py-1.5 rounded-full whitespace-nowrap transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] border text-[13px] ${activeCategories.includes(id) ? 'bg-slate-950 border-slate-950 text-white font-semibold' : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:text-slate-950 font-medium'}`}
              >
                {label}
              </button>
            ))}
          </div>
          
          <div className='flex items-center shrink-0 gap-2'>
            <button 
              type='button'
              onClick={() => setRecipeModalOpen(true)} 
              className='border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 px-3.5 py-1.5 rounded-full transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] whitespace-nowrap flex items-center gap-1.5 font-semibold text-[13px]'
            >
              <Sparkles className='h-3.5 w-3.5 text-amber-700' />
              Parse Recipe
            </button>

            {activeFilterCount > 0 && (
              <div className='flex items-center gap-2'>
                <span className='flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-white text-[11px] font-bold tabular-nums'>
                  {activeFilterCount}
                </span>
                <button 
                  type='button'
                  onClick={() => {
                    const params = new URLSearchParams(searchParams)
                    params.delete('category')
                    params.delete('search')
                    setSearchParams(params, { replace: true })
                    if (location.pathname !== '/') navigate('/?' + params.toString())
                  }}
                  className='flex items-center gap-1.5 text-[13px] font-medium text-slate-600 hover:text-slate-950 border border-slate-200 bg-white px-3 py-1.5 rounded-full transition-[transform,background-color,color] duration-150 active:scale-[0.97]'
                >
                  <RotateCcw className='h-3.5 w-3.5' />
                  Reset
                </button>
              </div>
            )}
          </div>
        </div>

        {menuOpen && (
          <>
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMenuOpen(false)}
              className="md:hidden fixed inset-0 top-[118px] z-40 bg-slate-950/30"
            />
            <div className="md:hidden flex flex-col gap-4 px-4 py-5 border-t border-slate-200 bg-white absolute w-full left-0 shadow-lg z-50 max-h-[calc(100vh-120px)] overflow-y-auto">
              <nav aria-label="Mobile navigation" className="grid grid-cols-2 gap-2">
                {navigationItems.map((item) => {
                  const NavIcon = item.icon
                  return (
                    <NavLink
                      key={`mob-${item.to}`}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-[transform,background-color,border-color] duration-150 active:scale-[0.97] ${
                          isActive
                            ? 'border-slate-950 bg-slate-950 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`
                      }
                    >
                      <NavIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {item.label}
                    </NavLink>
                  )
                })}
              </nav>

              <div className="h-px bg-slate-200" />

              <div className="flex flex-wrap gap-2">
                <button
                  type='button'
                  onClick={() => { toggleCategory(''); setMenuOpen(false); }}
                  className={`flex items-center px-3.5 py-2 rounded-full whitespace-nowrap transition-[transform,background-color,border-color] duration-150 active:scale-[0.97] border text-[13px] ${activeCategories.length === 0 ? 'bg-slate-950 border-slate-950 text-white font-semibold' : 'bg-white border-slate-200 text-slate-700 font-medium'}`}
                >
                  All Categories
                </button>
                {[
                  { id: 'PRODUCE', label: 'Produce' },
                  { id: 'DAIRY', label: 'Dairy' },
                  { id: 'BAKERY', label: 'Bakery' },
                  { id: 'BEVERAGES', label: 'Beverages' },
                  { id: 'SNACKS', label: 'Snacks' },
                  { id: 'HOUSEHOLD', label: 'Household' },
                  { id: 'ESSENTIALS', label: 'Essentials' }
                ].map(({ id, label }) => (
                  <button
                    key={id}
                    type='button'
                    onClick={() => { toggleCategory(id); setMenuOpen(false); }}
                    className={`flex items-center px-3.5 py-2 rounded-full whitespace-nowrap transition-[transform,background-color,border-color] duration-150 active:scale-[0.97] border text-[13px] ${activeCategories.includes(id) ? 'bg-slate-950 border-slate-950 text-white font-semibold' : 'bg-white border-slate-200 text-slate-700 font-medium'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="h-px bg-slate-200" />

              <button type="button" onClick={() => { setRecipeModalOpen(true); setMenuOpen(false); }} className='w-full border border-slate-300 bg-white text-slate-900 px-4 py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-1.5 transition-[transform,background-color] duration-150 active:scale-[0.97]'>
                <Sparkles className='h-4 w-4 text-amber-700' aria-hidden='true' />
                Parse Recipe
              </button>

              {!isLoggedIn ? (
                <NavLink to="/login" onClick={() => setMenuOpen(false)} className="flex items-center justify-center w-full bg-slate-950 text-white px-4 py-3 rounded-xl font-semibold text-sm transition-[transform,background-color] duration-150 active:scale-[0.97]">Log in / Sign up</NavLink>
              ) : (
                <button type="button" onClick={() => { handleLogout(); setMenuOpen(false); }} className="flex items-center justify-center w-full bg-rose-50 text-rose-700 border border-rose-200 px-4 py-3 rounded-xl font-semibold text-sm transition-[transform,background-color] duration-150 active:scale-[0.97]">Log Out</button>
              )}
            </div>
          </>
        )}
      </header>

      <div className='mx-auto min-h-screen max-w-7xl px-4 sm:px-6 lg:px-8'>
        <main className='min-w-0 py-5'>
          <Outlet />
        </main>
      </div>

      <RecipeModal isOpen={recipeModalOpen} onClose={() => setRecipeModalOpen(false)} />
    </div>
  )
}

export default AppShell