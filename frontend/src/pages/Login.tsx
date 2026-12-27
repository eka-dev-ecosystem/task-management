import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { authApi, getLocalizedErrorMessage } from '@/api'
import { BrandLogo, OAuthSetupModal, useAppToast } from '@/components'
import { useAppleAuth, useGoogleAuth } from '@/hooks'
import { useTranslation } from '@/i18n'
import { useAuthStore, useUIStore } from '@/stores'

type AuthMode = 'signin' | 'register' | 'reset'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { loginWithEmail, registerWithEmail, loginDev, loading, isAuthenticated } = useAuthStore()
  const { theme, toggleTheme } = useUIStore()
  const { t, locale, toggleLocale } = useTranslation()
  const toast = useAppToast()

  const isDev = import.meta.env.DEV

  const [mode, setMode] = useState<AuthMode>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pin, setPin] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSendingPin, setIsSendingPin] = useState(false)
  const [pinCooldown, setPinCooldown] = useState(0)
  const [pinSentEmail, setPinSentEmail] = useState<string | null>(null)
  const [authError, setAuthError] = useState<string | null>(null)
  const [authSuccess, setAuthSuccess] = useState<string | null>(null)
  const [setupModalProvider, setSetupModalProvider] = useState<'google' | 'apple' | null>(null)

  const targetDestination =
    (location.state as { from?: { pathname?: string } })?.from?.pathname || '/dashboard'

  // If already authenticated, redirect directly to workspace
  useEffect(() => {
    if (isAuthenticated) {
      navigate(targetDestination, { replace: true })
    }
  }, [isAuthenticated, navigate, targetDestination])

  // PIN resend cooldown timer
  useEffect(() => {
    if (pinCooldown <= 0) return
    const timer = window.setInterval(() => {
      setPinCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [pinCooldown])

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode)
    setAuthError(null)
    setAuthSuccess(null)
    setPassword('')
    setPin('')
    setPinSentEmail(null)
    setShowPassword(false)
  }

  const { isAuthenticating: isGoogleAuthenticating, loginWithGooglePopup } = useGoogleAuth({
    onSuccess: () => navigate(targetDestination, { replace: true }),
    onError: (err) => setAuthError(err),
    onCancel: () => setAuthError(null),
    onMissingConfig: () => setSetupModalProvider('google')
  })

  const { isAuthenticating: isAppleAuthenticating, loginWithApplePopup } = useAppleAuth({
    onSuccess: () => navigate(targetDestination, { replace: true }),
    onError: (err) => setAuthError(err),
    onCancel: () => setAuthError(null),
    onMissingConfig: () => setSetupModalProvider('apple')
  })

  const isBusy = loading || isGoogleAuthenticating || isAppleAuthenticating

  const handleSendPin = async () => {
    const cleanEmail = email.trim().toLowerCase()
    setAuthError(null)
    setAuthSuccess(null)

    if (!EMAIL_RE.test(cleanEmail)) {
      setAuthError(t('login.validationEmail'))
      return
    }

    const purpose = mode === 'register' ? 'register' : 'reset_password'
    setIsSendingPin(true)
    try {
      const res = await authApi.sendPin({ email: cleanEmail, purpose })
      const cooldown = res.data?.cooldown_seconds || 60
      setPinCooldown(cooldown)
      setPinSentEmail(cleanEmail)
    } catch (err) {
      setAuthError(getLocalizedErrorMessage(err, t))
    } finally {
      setIsSendingPin(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    setAuthSuccess(null)

    const cleanEmail = email.trim().toLowerCase()
    if (!EMAIL_RE.test(cleanEmail)) {
      setAuthError(t('login.validationEmail'))
      return
    }

    if (mode === 'signin') {
      if (!password) {
        setAuthError(t('login.validationPasswordLength'))
        return
      }
      try {
        await loginWithEmail({ email: cleanEmail, password })
        toast.success(t('login.signInSuccess'))
        navigate(targetDestination, { replace: true })
      } catch (err) {
        setAuthError(getLocalizedErrorMessage(err, t))
      }
      return
    }

    if (mode === 'register') {
      const cleanName = name.trim()
      if (cleanName.length < 3) {
        setAuthError(t('login.validationName'))
        return
      }
      if (!/^\d{6}$/.test(pin)) {
        setAuthError(t('login.validationPin'))
        return
      }
      if (password.length < 8 || password.length > 72) {
        setAuthError(t('login.validationPasswordLength'))
        return
      }
      try {
        await registerWithEmail({ name: cleanName, email: cleanEmail, password, pin })
        toast.success(t('login.registerSuccess'))
        navigate(targetDestination, { replace: true })
      } catch (err) {
        setAuthError(getLocalizedErrorMessage(err, t))
      }
      return
    }

    // Reset password mode
    if (!/^\d{6}$/.test(pin)) {
      setAuthError(t('login.validationPin'))
      return
    }
    if (password.length < 8 || password.length > 72) {
      setAuthError(t('login.validationPasswordLength'))
      return
    }
    try {
      await authApi.resetPassword({ email: cleanEmail, pin, new_password: password })
      setMode('signin')
      setPassword('')
      setPin('')
      setPinSentEmail(null)
      setAuthSuccess(t('login.resetSuccess'))
    } catch (err) {
      setAuthError(getLocalizedErrorMessage(err, t))
    }
  }

  const handleDevDemoLogin = useCallback(async () => {
    setAuthError(null)
    try {
      await loginDev({
        email: 'creator@taskhub.dev',
        name: 'Creator Demo'
      })
      toast.success(t('login.demoSuccessMsg'), t('login.demoSuccessTitle'))
      navigate(targetDestination, { replace: true })
    } catch (err: unknown) {
      setAuthError(getLocalizedErrorMessage(err, t))
    }
  }, [loginDev, navigate, targetDestination, toast, t])

  // Keyboard shortcut listeners (D = Demo in dev only, G = Google, A = Apple, Esc = Home)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      ) {
        return
      }
      if (setupModalProvider) return

      if (isDev && (e.key === 'd' || e.key === 'D')) {
        e.preventDefault()
        if (!isBusy) void handleDevDemoLogin()
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault()
        if (!isBusy) loginWithGooglePopup()
      } else if (e.key === 'a' || e.key === 'A') {
        e.preventDefault()
        if (!isBusy) loginWithApplePopup()
      } else if (e.key === 'Escape') {
        navigate('/')
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    isDev,
    isBusy,
    setupModalProvider,
    handleDevDemoLogin,
    loginWithGooglePopup,
    loginWithApplePopup,
    navigate
  ])

  const heading =
    mode === 'signin'
      ? t('login.headingSignIn')
      : mode === 'register'
        ? t('login.headingRegister')
        : t('login.headingReset')

  const subtitle =
    mode === 'signin'
      ? t('login.subtitleSignIn')
      : mode === 'register'
        ? t('login.subtitleRegister')
        : t('login.subtitleReset')

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors selection:bg-indigo-500/30 selection:text-indigo-200 relative overflow-x-hidden">
      {/* Background Ambient Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden opacity-40 dark:opacity-25 z-0">
        <div className="absolute top-1/4 -left-20 w-[500px] h-[500px] bg-indigo-500/25 rounded-full blur-[130px]" />
        <div className="absolute bottom-10 right-1/4 w-[450px] h-[450px] bg-purple-600/25 rounded-full blur-[140px]" />
        <div className="absolute top-10 right-10 w-[400px] h-[400px] bg-sky-500/20 rounded-full blur-[110px]" />
      </div>

      {/* LEFT HALF: WORKSPACE SHOWCASE */}
      <div className="hidden lg:flex lg:col-span-7 flex-1 flex-col justify-between p-10 xl:p-14 relative z-10 border-r border-slate-200/80 dark:border-slate-900 bg-white/40 dark:bg-slate-950/70 backdrop-blur-xl">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group cursor-pointer">
            <BrandLogo
              size={36}
              className="transition-transform group-hover:scale-105 duration-200"
            />
            <span className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">
              Task<span className="text-indigo-600 dark:text-indigo-400">Hub</span>
            </span>
          </Link>

          <Link
            to="/"
            className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-xs"
          >
            <i className="pi pi-arrow-left text-[10px]" />
            <span>{t('login.backToHome')}</span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-500 dark:text-slate-400 font-mono">
              Esc
            </kbd>
          </Link>
        </div>

        <div className="max-w-2xl mx-auto w-full my-8 space-y-6">
          <div className="space-y-2 text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-xs font-medium shadow-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span>{t('login.showcaseBadge')}</span>
            </div>
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
              {t('login.showcaseTitle')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('login.showcaseDesc')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 text-left">
            <div className="md:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-slate-900/80 p-4 shadow-xl backdrop-blur-xl space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    In Progress
                  </span>
                  <span className="text-[10px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-500 font-mono">
                    3
                  </span>
                </div>
                <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium flex items-center gap-1">
                  <i className="pi pi-compass text-[10px]" /> Horizon Focus
                </span>
              </div>

              <div className="p-3.5 rounded-xl border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/30 dark:bg-indigo-950/20 shadow-xs space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 text-[10px] font-bold uppercase tracking-wider">
                    Urgent
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">#TSK-104</span>
                </div>
                <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  Connect Cursor MCP stdio bridge for realtime status sync
                </h4>
                <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full w-full rounded-full" />
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 text-[10px] font-bold uppercase tracking-wider">
                    High
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">#TSK-108</span>
                </div>
                <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  Email PIN verification & multi-platform password sync
                </h4>
                <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-indigo-500 h-full w-4/5 rounded-full" />
                </div>
              </div>
            </div>

            <div className="md:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-slate-900/80 p-4 shadow-xl backdrop-blur-xl flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <i className="pi pi-file-edit text-indigo-500 text-xs" />
                    <span>Scratchpad</span>
                  </div>
                  <span className="text-[10px] text-amber-500 flex items-center gap-1 font-mono font-medium">
                    <i className="pi pi-bookmark-fill text-[9px]" /> Pinned
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/60 dark:border-slate-800/60 font-mono text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                  <p className="text-indigo-600 dark:text-indigo-400 font-semibold">## Goals</p>
                  <p className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                    <i className="pi pi-check text-[9px]" /> Sub-10ms query latency
                  </p>
                  <p className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                    <i className="pi pi-check text-[9px]" /> Email PIN Auth
                  </p>
                  <p className="flex items-center gap-1.5 text-slate-400">
                    <i className="pi pi-circle text-[8px]" /> Automated changelogs
                  </p>
                </div>
              </div>
              <div className="w-full py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold flex items-center justify-center gap-1.5">
                <i className="pi pi-bolt text-[10px]" />
                <span>1-Click Convert to Task</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 text-center space-y-0.5 shadow-xs">
              <div className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">
                &lt; 10ms
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                UI Latency
              </div>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 text-center space-y-0.5 shadow-xs">
              <div className="text-base font-extrabold text-indigo-600 dark:text-indigo-400 font-mono">
                MCP 2.0
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                AI Integration
              </div>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 text-center space-y-0.5 shadow-xs">
              <div className="text-base font-extrabold text-purple-600 dark:text-purple-400 font-mono">
                100%
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Isolated Data
              </div>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-900 text-xs text-slate-500 flex items-center justify-between font-mono">
          <span>TaskHub Workspace</span>
          <span>Cloud Sync & Security</span>
        </div>
      </div>

      {/* RIGHT HALF: AUTHENTICATION STUDIO */}
      <div className="lg:col-span-5 flex-1 flex flex-col justify-center items-center p-5 sm:p-8 lg:p-12 relative z-10">
        {/* Top Controls: Language Switcher & Theme Toggle */}
        <div className="absolute top-5 right-5 flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLocale}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
            title={t('nav.switchLanguage')}
          >
            <i className="pi pi-globe text-xs text-indigo-500" />
            <span>{locale.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-xs cursor-pointer"
            title={theme === 'dark' ? t('nav.lightMode') : t('nav.darkMode')}
          >
            <i
              className={`pi ${theme === 'dark' ? 'pi-sun text-amber-400' : 'pi-moon text-indigo-500'} text-xs`}
            />
          </button>
        </div>

        <div className="w-full max-w-lg rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/90 p-6 sm:p-10 shadow-2xl backdrop-blur-2xl space-y-5 animate-fade-in text-left mt-10 lg:mt-0">
          {/* Header */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 mb-1">
              <BrandLogo size={36} className="drop-shadow-sm" />
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">
                  {t('login.brandTitle')}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-[10px] font-mono font-semibold border border-indigo-200 dark:border-indigo-500/30">
                  Workspace
                </span>
              </div>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {heading}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {subtitle}
            </p>
          </div>

          {/* Mode Tabs (Sign In / Create Account) */}
          {mode !== 'reset' && (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/60">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {t('login.tabSignIn')}
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {t('login.tabRegister')}
              </button>
            </div>
          )}

          {/* Error / Success Banners */}
          {authError && (
            <div
              role="alert"
              className="p-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-xs flex items-center gap-2"
            >
              <i className="pi pi-exclamation-circle text-rose-500 shrink-0 text-sm" />
              <span>{authError}</span>
            </div>
          )}
          {authSuccess && (
            <div
              role="status"
              className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2"
            >
              <i className="pi pi-check-circle text-emerald-500 shrink-0 text-sm" />
              <span>{authSuccess}</span>
            </div>
          )}

          {/* Email & Password Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate={false}>
            {mode === 'register' && (
              <div className="space-y-1">
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {t('login.nameLabel')}
                </label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  enterKeyHint="next"
                  required
                  minLength={3}
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('login.namePlaceholder')}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-colors"
                />
              </div>
            )}

            <div className="space-y-1">
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {t('login.emailLabel')}
              </label>
              <div className="flex gap-2">
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  enterKeyHint="next"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('login.emailPlaceholder')}
                  className="flex-1 min-w-0 h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-colors"
                />
                {mode !== 'signin' && (
                  <button
                    type="button"
                    onClick={() => void handleSendPin()}
                    disabled={isSendingPin || pinCooldown > 0 || isBusy}
                    className="px-3.5 h-11 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    {isSendingPin && <i className="pi pi-spin pi-spinner text-[10px]" />}
                    <span>
                      {pinCooldown > 0
                        ? t('login.resendIn', { seconds: pinCooldown })
                        : t('login.sendPin')}
                    </span>
                  </button>
                )}
              </div>
              {mode !== 'signin' && (
                <p
                  className={`text-[11px] ${
                    pinSentEmail
                      ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {pinSentEmail
                    ? t('login.pinSentNotice', { email: pinSentEmail })
                    : t('login.pinHintRegister')}
                </p>
              )}
            </div>

            {mode !== 'signin' && (
              <div className="space-y-1">
                <label
                  htmlFor="auth-pin"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {t('login.pinLabel')}
                </label>
                <input
                  id="auth-pin"
                  name="one-time-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  enterKeyHint="next"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder={t('login.pinPlaceholder')}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tracking-[0.4em] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 placeholder:tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-colors"
                />
              </div>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {mode === 'reset' ? t('login.newPasswordLabel') : t('login.passwordLabel')}
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    {t('login.forgotPassword')}
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  enterKeyHint="done"
                  required
                  minLength={mode === 'signin' ? 1 : 8}
                  maxLength={72}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'signin'
                      ? t('login.passwordPlaceholder')
                      : t('login.newPasswordPlaceholder')
                  }
                  className="w-full h-11 pl-3.5 pr-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <i className={`pi ${showPassword ? 'pi-eye-slash' : 'pi-eye'} text-sm`} />
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading && <i className="pi pi-spin pi-spinner text-xs" />}
              <span>
                {mode === 'signin'
                  ? t('login.submitSignIn')
                  : mode === 'register'
                    ? t('login.submitRegister')
                    : t('login.submitReset')}
              </span>
            </button>

            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="w-full py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
              >
                <i className="pi pi-arrow-left text-[10px] mr-1.5" />
                {t('login.backToSignIn')}
              </button>
            )}
          </form>

          {/* Divider */}
          <div className="relative my-2">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200 dark:border-slate-800" />
            </div>
            <div className="relative flex justify-center text-[10px] uppercase font-mono tracking-wider">
              <span className="bg-white dark:bg-slate-900 px-3 text-slate-500">
                {t('login.orContinueWith')}
              </span>
            </div>
          </div>

          {/* OAuth Buttons (Google & Apple) */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={loginWithGooglePopup}
              disabled={isBusy}
              className="w-full h-11 flex items-center justify-between px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 transition-all shadow-xs disabled:opacity-50 cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                {isGoogleAuthenticating ? (
                  <i className="pi pi-spin pi-spinner text-sm text-indigo-500" />
                ) : (
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                )}
                <span>{t('login.googleLogin')}</span>
              </div>
              <kbd className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700/60 text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                [G]
              </kbd>
            </button>

            <button
              type="button"
              onClick={loginWithApplePopup}
              disabled={isBusy}
              className="w-full h-11 flex items-center justify-between px-4 rounded-xl border border-slate-900 dark:border-slate-700 bg-slate-900 dark:bg-black hover:bg-slate-800 dark:hover:bg-slate-900 text-xs sm:text-sm font-semibold text-white transition-all shadow-xs disabled:opacity-50 cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                {isAppleAuthenticating ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <i className="pi pi-apple text-base" />
                )}
                <span>{t('login.appleLogin')}</span>
              </div>
              <kbd className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-slate-400 font-mono">
                [A]
              </kbd>
            </button>
          </div>

          {/* Dev-Only Instant Demo Sandbox */}
          {isDev && (
            <div className="p-3.5 rounded-2xl border border-emerald-300/70 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/25 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  {t('login.devSandboxLabel')}
                </span>
                <kbd className="px-1.5 py-0.5 rounded bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[9px] text-slate-500 font-mono">
                  [D]
                </kbd>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {t('login.devSandboxDesc')}
              </p>
              <button
                type="button"
                onClick={() => void handleDevDemoLogin()}
                disabled={isBusy}
                className="w-full h-9 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <i className="pi pi-play text-[10px]" />
                <span>{t('login.devDemoLogin')}</span>
              </button>
            </div>
          )}

          {/* Privacy Note */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 text-center">
            <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
              <i className="pi pi-shield text-[10px] text-emerald-500" />
              <span>{t('login.isolatedData')}</span>
            </p>
          </div>
        </div>
      </div>

      {/* OAuth Developer Setup Modal */}
      <OAuthSetupModal
        isOpen={Boolean(setupModalProvider)}
        provider={setupModalProvider || 'google'}
        onClose={() => setSetupModalProvider(null)}
        onUseDemoLogin={isDev ? handleDevDemoLogin : undefined}
      />
    </div>
  )
}
