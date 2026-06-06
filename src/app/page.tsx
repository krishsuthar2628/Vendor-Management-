'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { Login } from '@/components/vendor-bridge/Login'
import { Register } from '@/components/vendor-bridge/Register'
import { AppShell } from '@/components/vendor-bridge/AppShell'
import { Loader } from '@/components/vendor-bridge/Loader'

export default function Home() {
  const { isAuthenticated, checkAuth, isLoading } = useAppStore()
  const [showRegister, setShowRegister] = useState(false)
  const [initialCheck, setInitialCheck] = useState(false)
  const [seeded, setSeeded] = useState(false)

  // Check auth on mount
  useEffect(() => {
    const init = async () => {
      await checkAuth()
      setInitialCheck(true)
    }
    init()
  }, [checkAuth])

  // Seed demo data on first load
  useEffect(() => {
    if (!seeded) {
      fetch('/api/auth/seed', { method: 'POST' })
        .then(res => res.json())
        .then(() => setSeeded(true))
        .catch(() => setSeeded(true))
    }
  }, [seeded])

  // Show loading spinner during initial auth check
  if (!initialCheck || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader size="lg" text="Loading VendorBridge..." />
      </div>
    )
  }

  // Authenticated - show app
  if (isAuthenticated) {
    return <AppShell />
  }

  // Not authenticated - show login or register
  if (showRegister) {
    return <Register onSwitchToLogin={() => setShowRegister(false)} />
  }

  return <Login onSwitchToRegister={() => setShowRegister(true)} />
}
