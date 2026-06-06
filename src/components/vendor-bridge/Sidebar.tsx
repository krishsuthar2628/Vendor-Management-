'use client'

import { useAppStore, type ViewName } from '@/store/useAppStore'
import { cn } from '@/lib/utils'
import { ROLE_LABELS, ROLE_PERMISSIONS } from '@/lib/auth'
import {
  LayoutDashboard,
  Users,
  FileText,
  Receipt,
  GitCompareArrows,
  CheckSquare,
  ShoppingCart,
  FileSpreadsheet,
  BarChart3,
  Activity,
  FileBarChart,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Network,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { motion, AnimatePresence } from 'framer-motion'

interface NavItem {
  id: ViewName
  label: string
  icon: React.ReactNode
  roles?: string[]
}

const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: 'vendors', label: 'Vendors', icon: <Users className="h-4 w-4" />, roles: ['admin', 'procurement_officer'] },
  { id: 'rfqs', label: 'RFQs', icon: <FileText className="h-4 w-4" />, roles: ['admin', 'procurement_officer', 'vendor'] },
  { id: 'quotations', label: 'Quotations', icon: <Receipt className="h-4 w-4" />, roles: ['admin', 'procurement_officer', 'vendor'] },
  { id: 'comparison', label: 'Comparison', icon: <GitCompareArrows className="h-4 w-4" />, roles: ['admin', 'procurement_officer'] },
  { id: 'approvals', label: 'Approvals', icon: <CheckSquare className="h-4 w-4" />, roles: ['admin', 'manager'] },
  { id: 'purchase-orders', label: 'Purchase Orders', icon: <ShoppingCart className="h-4 w-4" />, roles: ['admin', 'procurement_officer'] },
  { id: 'invoices', label: 'Invoices', icon: <FileSpreadsheet className="h-4 w-4" />, roles: ['admin', 'procurement_officer'] },
  { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="h-4 w-4" />, roles: ['admin', 'manager'] },
  { id: 'activity', label: 'Activity', icon: <Activity className="h-4 w-4" /> },
  { id: 'reports', label: 'Reports', icon: <FileBarChart className="h-4 w-4" />, roles: ['admin', 'manager'] },
]

export function Sidebar() {
  const { currentView, setCurrentView, sidebarOpen, toggleSidebar, user, logout } = useAppStore()

  const filteredNavItems = navItems.filter((item) => {
    if (!item.roles) return true
    return user && item.roles.includes(user.role)
  })

  const userInitials = user?.name
    ? user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U'

  return (
    <TooltipProvider delayDuration={0}>
      <motion.aside
        initial={false}
        animate={{ width: sidebarOpen ? 260 : 72 }}
        transition={{ duration: 0.2, ease: 'easeInOut' }}
        className="relative flex flex-col h-screen bg-card border-r border-border overflow-hidden"
      >
        {/* Logo Section */}
        <div className="flex items-center gap-3 px-4 h-16 border-b border-border shrink-0">
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary text-primary-foreground shrink-0">
            <Network className="h-5 w-5" />
          </div>
          <AnimatePresence>
            {sidebarOpen && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.15 }}
                className="overflow-hidden whitespace-nowrap"
              >
                <h1 className="text-lg font-bold text-foreground">VendorBridge</h1>
                <p className="text-[10px] text-muted-foreground -mt-1">Procurement ERP</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Navigation */}
        <ScrollArea className="flex-1 py-3">
          <nav className="space-y-1 px-2">
            {filteredNavItems.map((item) => {
              const isActive = currentView === item.id
              const navBtn = (
                <Button
                  key={item.id}
                  variant={isActive ? 'secondary' : 'ghost'}
                  className={cn(
                    'w-full justify-start gap-3 h-10 text-sm font-medium transition-all',
                    isActive
                      ? 'bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground hover:bg-accent',
                    !sidebarOpen && 'justify-center px-0'
                  )}
                  onClick={() => setCurrentView(item.id)}
                >
                  {item.icon}
                  <AnimatePresence>
                    {sidebarOpen && (
                      <motion.span
                        initial={{ opacity: 0, width: 0 }}
                        animate={{ opacity: 1, width: 'auto' }}
                        exit={{ opacity: 0, width: 0 }}
                        transition={{ duration: 0.15 }}
                        className="overflow-hidden whitespace-nowrap"
                      >
                        {item.label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </Button>
              )

              if (!sidebarOpen) {
                return (
                  <Tooltip key={item.id}>
                    <TooltipTrigger asChild>{navBtn}</TooltipTrigger>
                    <TooltipContent side="right">{item.label}</TooltipContent>
                  </Tooltip>
                )
              }

              return navBtn
            })}
          </nav>
        </ScrollArea>

        {/* User Section */}
        <div className="shrink-0 border-t border-border">
          {sidebarOpen && (
            <div className="px-4 py-3">
              <div className="flex items-center gap-3">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="bg-primary/10 text-primary text-xs">
                    {userInitials}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{user?.name}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {user?.role ? ROLE_LABELS[user.role] || user.role : ''}
                  </p>
                </div>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={logout}>
                      <LogOut className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Logout</TooltipContent>
                </Tooltip>
              </div>
            </div>
          )}

          {!sidebarOpen && (
            <div className="px-2 py-3 flex flex-col items-center gap-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Avatar className="h-8 w-8 cursor-pointer">
                    <AvatarFallback className="bg-primary/10 text-primary text-xs">
                      {userInitials}
                    </AvatarFallback>
                  </Avatar>
                </TooltipTrigger>
                <TooltipContent side="right">
                  <div>{user?.name}</div>
                  <div className="text-xs text-muted-foreground">{user?.role ? ROLE_LABELS[user.role] : ''}</div>
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={logout}>
                    <LogOut className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">Logout</TooltipContent>
              </Tooltip>
            </div>
          )}

          <Separator />
          <div className="flex justify-center py-2">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={toggleSidebar}
            >
              {sidebarOpen ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </motion.aside>
    </TooltipProvider>
  )
}
