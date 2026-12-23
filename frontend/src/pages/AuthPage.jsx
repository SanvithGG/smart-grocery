import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Mail,
  ShoppingCart,
  UserRound,
} from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getApiErrorMessage } from '../api/client'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import {
  login,
  register,
  requestPasswordReset,
  resetPassword,
} from '../services/authService'
import { normalizeRole, setSession } from '../utils/session'

const initialForm = {
  username: '',
  email: '',
  password: '',
  resetToken: '',
}

const authPageStyle = {
  background:
    'radial-gradient(circle at top left, rgba(20,184,166,0.14), transparent 32%), linear-gradient(135deg, #f8fafc 0%, #f1f5f9 55%, #fefce8 100%)',
}

function getPostLoginPath(role) {
  const normalizedRole = normalizeRole(role)
  if (normalizedRole === 'SUPER_ADMIN') return '/super-admin'
  if (normalizedRole === 'ADMIN') return '/admin'
  if (normalizedRole === 'SELLER') return '/seller'
  return '/'
}

function AuthField({ icon: Icon, label, trailing, inputClassName = '', ...props }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
      <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 px-3 transition-[border-color,background-color] duration-150 focus-within:border-slate-900 focus-within:bg-white">
        {Icon && <Icon className="h-4.5 w-4.5 shrink-0 text-slate-500" aria-hidden="true" />}
        <input
          className={`min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-500 disabled:opacity-60 ${inputClassName}`}
          {...props}
        />
        {trailing}
      </div>
    </label>
  )
}

function AuthPage({ mode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const isLogin = mode === 'login'
  const isForgotPassword = mode === 'forgot-password'
  const [form, setForm] = useState(initialForm)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(location.state?.notice || '')
  const [loading, setLoading] = useState(false)
  const [resetRequested, setResetRequested] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const redirectTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        window.clearTimeout(redirectTimerRef.current)
      }
    }
  }, [])

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  const handleModeSwitch = () => {
    setError('')
    setSuccess('')
    setResetRequested(false)
    setForm(initialForm)
    setShowPassword(false)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      if (isForgotPassword && !resetRequested) {
        const data = await requestPasswordReset(form.username)
        setForm((current) => ({ ...current, resetToken: data.resetToken || '' }))
        setResetRequested(true)
        setSuccess(data.message || 'Reset code created. Enter a new password below.')
      } else if (isForgotPassword) {
        const message = await resetPassword({
          token: form.resetToken,
          newPassword: form.password,
        })
        setSuccess(message || 'Password updated. Redirecting to sign in...')
        redirectTimerRef.current = window.setTimeout(() => navigate('/login'), 900)
      } else if (isLogin) {
        const data = await login({
          username: form.username,
          password: form.password,
        })
        setSession(data)
        navigate(getPostLoginPath(data.role))
      } else {
        await register(form)
        navigate('/login', {
          state: { notice: 'Account created! Sign in with your new credentials.' },
        })
      }
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Request failed. Please check your details and try again.'))
    } finally {
      setLoading(false)
    }
  }

  const title = isForgotPassword
    ? resetRequested
      ? 'Create a new password'
      : 'Reset your password'
    : isLogin
      ? 'Welcome back'
      : 'Create your account'
  const description = isForgotPassword
    ? resetRequested
      ? 'Use the code below to set a new password for your Smart Grocery account.'
      : 'Enter your username or email and we will help you reset your password.'
    : isLogin
      ? 'Sign in to Smart Grocery to manage your kitchen and live price alerts.'
      : 'Join Smart Grocery to track your pantry, buy queue, and live store deals.'

  return (
    <div className="min-h-screen px-4 py-8 text-slate-900 sm:px-6 lg:px-8" style={authPageStyle}>
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center">
        <div className="mb-5 flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-2.5 rounded-lg">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950 text-white">
              <ShoppingCart className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            </span>
            <span className="text-[15px] font-bold tracking-tight text-slate-950">
              Smart Grocery
            </span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-950 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Home
          </Link>
        </div>

        <Card as="section" className="w-full rounded-2xl border-slate-200 bg-white p-6 sm:p-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {description}
            </p>
          </div>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <AuthField
              icon={UserRound}
              label={isLogin || isForgotPassword ? 'Username or email' : 'Username'}
              name="username"
              autoComplete="username"
              value={form.username}
              onChange={handleChange}
              required
              disabled={isForgotPassword && resetRequested}
              placeholder={isLogin || isForgotPassword ? 'Enter username or email' : 'Choose a username'}
            />

            {!isLogin && !isForgotPassword && (
              <AuthField
                icon={Mail}
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={handleChange}
                required
                placeholder="you@example.com"
              />
            )}

            {isForgotPassword && resetRequested && (
              <AuthField
                icon={KeyRound}
                label="Reset code"
                name="resetToken"
                value={form.resetToken}
                onChange={handleChange}
                required
                placeholder="Paste reset code"
              />
            )}

            {(!isForgotPassword || resetRequested) && (
              <AuthField
                icon={LockKeyhole}
                label={isForgotPassword ? 'New password' : 'Password'}
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={form.password}
                onChange={handleChange}
                placeholder={isForgotPassword ? 'At least 8 characters' : 'Enter password'}
                required
                minLength={isLogin ? undefined : 8}
                trailing={
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="ml-1 rounded-md p-1.5 text-slate-500 transition-[transform,background-color,color] duration-150 hover:bg-slate-100 hover:text-slate-800 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4.5 w-4.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4.5 w-4.5" aria-hidden="true" />
                    )}
                  </button>
                }
              />
            )}

            {error && (
              <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
                {error}
              </div>
            )}

            {success && (
              <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
                {success}
              </div>
            )}

            <Button type="submit" variant="primary" size="lg" fullWidth disabled={loading}>
              <span>
                {loading
                  ? 'Please wait...'
                  : isForgotPassword
                    ? resetRequested
                      ? 'Update password'
                      : 'Send reset code'
                    : isLogin
                      ? 'Sign in'
                      : 'Create account'}
              </span>
              {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </Button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
            <p>
              {isLogin ? 'Need an account?' : 'Already have an account?'}{' '}
              <Link
                to={isLogin ? '/register' : '/login'}
                onClick={handleModeSwitch}
                className="font-semibold text-slate-950 underline underline-offset-4 decoration-slate-300 hover:decoration-slate-950"
              >
                {isLogin ? 'Register' : 'Sign in'}
              </Link>
            </p>

            {isLogin && (
              <Link
                to="/forgot-password"
                onClick={handleModeSwitch}
                className="font-semibold text-slate-600 hover:text-slate-950"
              >
                Forgot password?
              </Link>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}

export default AuthPage
