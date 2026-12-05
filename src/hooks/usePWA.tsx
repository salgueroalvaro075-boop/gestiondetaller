import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface PWAState {
  canInstall: boolean        // el navegador permite instalar con un clic
  showIosHelp: boolean       // iPhone/iPad: hay que instalar desde "Compartir"
  installed: boolean         // ya se está usando como app instalada
  online: boolean
  updateReady: boolean
  install: () => Promise<void>
  applyUpdate: () => void
}

const Ctx = createContext<PWAState | null>(null)

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean }
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
}

function isIos(): boolean {
  const ua = navigator.userAgent
  const iPadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  return /iphone|ipad|ipod/i.test(ua) || iPadOs
}

export function PWAProvider({ children }: { children: ReactNode }) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState<boolean>(() => isStandalone())
  const [online, setOnline] = useState<boolean>(() => navigator.onLine)
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)
  const reloading = useRef(false)

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as BeforeInstallPromptEvent) }
    const onInstalled = () => { setInstalled(true); setDeferred(null) }
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  // Registro del service worker (solo en producción) y aviso de nueva versión
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    let cancelled = false
    const onControllerChange = () => {
      if (reloading.current) return
      reloading.current = true
      window.location.reload()
    }
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)

    navigator.serviceWorker.register('/sw.js').then((reg) => {
      if (cancelled) return
      if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting)
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing
        if (!nw) return
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) setWaiting(nw)
        })
      })
      // Busca versiones nuevas cada hora mientras la app esté abierta
      const t = window.setInterval(() => { void reg.update() }, 60 * 60 * 1000)
      window.addEventListener('beforeunload', () => window.clearInterval(t))
    }).catch(() => { /* sin service worker la app sigue funcionando normal */ })

    return () => {
      cancelled = true
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
    }
  }, [])

  const install = useCallback(async () => {
    if (!deferred) return
    await deferred.prompt()
    await deferred.userChoice
    setDeferred(null)
  }, [deferred])

  const applyUpdate = useCallback(() => {
    waiting?.postMessage({ type: 'SKIP_WAITING' })
  }, [waiting])

  const value = useMemo<PWAState>(() => ({
    canInstall: !installed && deferred !== null,
    showIosHelp: !installed && isIos(),
    installed,
    online,
    updateReady: waiting !== null,
    install,
    applyUpdate,
  }), [installed, deferred, online, waiting, install, applyUpdate])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function usePWA(): PWAState {
  const v = useContext(Ctx)
  if (!v) throw new Error('usePWA debe usarse dentro de PWAProvider')
  return v
}
