'use client'

import { useAppStore } from '@/store/useAppStore'
import { ROLE_PERMISSIONS } from '@/lib/auth'

interface ProtectedRouteProps {
  children: React.ReactNode
  requiredPermission?: string
  requiredRoles?: string[]
}

export function ProtectedRoute({ children, requiredPermission, requiredRoles }: ProtectedRouteProps) {
  const { user, isAuthenticated } = useAppStore()

  if (!isAuthenticated || !user) {
    return null
  }

  // Check role-based access
  if (requiredRoles && !requiredRoles.includes(user.role)) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="text-6xl mb-4">🔒</div>
        <h2 className="text-xl font-bold text-foreground mb-2">Access Denied</h2>
        <p className="text-muted-foreground text-sm">
          You don&apos;t have permission to access this page.
        </p>
      </div>
    )
  }

  // Check permission-based access
  if (requiredPermission) {
    const permissions = ROLE_PERMISSIONS[user.role] || []
    if (!permissions.includes(requiredPermission)) {
      return (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="text-6xl mb-4">🔒</div>
          <h2 className="text-xl font-bold text-foreground mb-2">Access Denied</h2>
          <p className="text-muted-foreground text-sm">
            You don&apos;t have the required permission: {requiredPermission}
          </p>
        </div>
      )
    }
  }

  return <>{children}</>
}
