import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ViewName =
  | 'dashboard'
  | 'vendors'
  | 'rfqs'
  | 'quotations'
  | 'comparison'
  | 'approvals'
  | 'purchase-orders'
  | 'invoices'
  | 'analytics'
  | 'activity'
  | 'reports'

export interface User {
  id: string
  name: string
  email: string
  role: string
  avatar?: string | null
  active: boolean
  createdAt: string
}

interface AppState {
  // Auth
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean

  // Navigation
  currentView: ViewName
  sidebarOpen: boolean

  // Actions - Auth
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string, role: string) => Promise<void>
  logout: () => void
  checkAuth: () => Promise<void>

  // Actions - Navigation
  setCurrentView: (view: ViewName) => void
  toggleSidebar: () => void
  setSidebarOpen: (open: boolean) => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Auth State
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,

      // Navigation State
      currentView: 'dashboard',
      sidebarOpen: true,

      // Auth Actions
      login: async (email: string, password: string) => {
        set({ isLoading: true })
        try {
          const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
          })

          const data = await res.json()
          if (!res.ok) throw new Error(data.error || 'Login failed')

          set({
            user: data.user,
            token: data.token,
            isAuthenticated: true,
            isLoading: false,
            currentView: 'dashboard',
          })
        } catch (error) {
          set({ isLoading: false })
          throw error
        }
      },

      register: async (name: string, email: string, password: string, role: string) => {
        set({ isLoading: true })
        try {
          const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password, role }),
          })

          const data = await res.json()
          if (!res.ok) throw new Error(data.error || 'Registration failed')

          set({
            user: data.user,
            token: data.token,
            isAuthenticated: true,
            isLoading: false,
            currentView: 'dashboard',
          })
        } catch (error) {
          set({ isLoading: false })
          throw error
        }
      },

      logout: () => {
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          currentView: 'dashboard',
        })
      },

      checkAuth: async () => {
        const { token } = get()
        if (!token) return

        set({ isLoading: true })
        try {
          const res = await fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${token}` },
          })

          if (!res.ok) {
            set({ user: null, token: null, isAuthenticated: false, isLoading: false })
            return
          }

          const data = await res.json()
          set({ user: data.user, isAuthenticated: true, isLoading: false })
        } catch {
          set({ user: null, token: null, isAuthenticated: false, isLoading: false })
        }
      },

      // Navigation Actions
      setCurrentView: (view: ViewName) => set({ currentView: view }),
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: (open: boolean) => set({ sidebarOpen: open }),
    }),
    {
      name: 'vendorbridge-storage',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
        currentView: state.currentView,
        sidebarOpen: state.sidebarOpen,
      }),
    }
  )
)
