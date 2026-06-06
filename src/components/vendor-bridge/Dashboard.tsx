'use client'

import { useState, useEffect, useCallback } from 'react'
import { StatsCard } from './StatsCard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAppStore } from '@/store/useAppStore'
import { ROLE_LABELS } from '@/lib/auth'
import {
  Users,
  FileText,
  Receipt,
  ShoppingCart,
  FileSpreadsheet,
  CheckSquare,
  TrendingUp,
  ArrowRight,
  Clock,
  DollarSign,
  AlertCircle,
  RefreshCw,
  Loader2,
} from 'lucide-react'
import { motion } from 'framer-motion'
import { useToast } from '@/hooks/use-toast'

// ─── Types ──────────────────────────────────────────────────────────────────────

interface DashboardData {
  stats: {
    totalVendors: number
    activeVendors: number
    totalRFQs: number
    activeRFQs: number
    totalQuotations: number
    pendingQuotations: number
    totalPOs: number
    openPOs: number
    totalInvoices: number
    pendingInvoices: number
    overdueInvoices: number
    paidInvoices: number
    pendingApprovals: number
  }
  summary: {
    totalSpend: number
    totalPOValue: number
    totalBudget: number
    costSavings: number
    costSavingsPercent: number
    avgResponseDays: number
  }
  recentActivities: Array<{
    id: string
    action: string
    entity: string
    entityId: string | null
    details: string | null
    createdAt: string
    user: { name: string; role: string } | null
  }>
  pendingApprovals: Array<{
    id: string
    title: string
    requestedBy: string
    amount: number
    urgency: string
    createdAt: string
  }>
  workflow: {
    rfq: {
      draft: number
      published: number
      inReview: number
      approved: number
      completed: number
    }
    po: {
      draft: number
      issued: number
      inProgress: number
      delivered: number
      completed: number
    }
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────────

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount)

const formatShortCurrency = (amount: number) => {
  if (amount >= 1_00_00_000) return `₹${(amount / 1_00_00_000).toFixed(1)}Cr`
  if (amount >= 1_00_000) return `₹${(amount / 1_00_000).toFixed(1)}L`
  if (amount >= 1_000) return `₹${(amount / 1_000).toFixed(1)}K`
  return formatCurrency(amount)
}

const formatRelativeTime = (date: string) => {
  const now = new Date()
  const then = new Date(date)
  const diffMs = now.getTime() - then.getTime()
  const diffMins = Math.floor(diffMs / (1000 * 60))
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return then.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

const entityColors: Record<string, string> = {
  vendor: 'bg-emerald-500',
  rfq: 'bg-blue-500',
  quotation: 'bg-amber-500',
  approval: 'bg-emerald-500',
  'purchase-order': 'bg-violet-500',
  'purchase_order': 'bg-violet-500',
  invoice: 'bg-cyan-500',
}

const actionLabels: Record<string, string> = {
  created: 'Created',
  updated: 'Updated',
  deleted: 'Deleted',
  approved: 'Approved',
  rejected: 'Rejected',
  submitted: 'Submitted',
  cancelled: 'Cancelled',
  created_po: 'Created PO',
  issued_po: 'Issued PO',
  completed_po: 'Completed PO',
  created_invoice: 'Created Invoice',
  paid_invoice: 'Paid Invoice',
  published: 'Published',
}

// ─── Component ────────────────────────────────────────────────────────────────────

interface DashboardProps {
  onNavigate: (view: string) => void
}

export function Dashboard({ onNavigate }: DashboardProps) {
  const { user, token } = useAppStore()
  const { toast } = useToast()

  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const fetchDashboard = useCallback(async () => {
    if (!token) return
    try {
      const res = await fetch('/api/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error('Failed to fetch dashboard')
      const result = await res.json()
      setData(result)
    } catch {
      toast({ title: 'Error', description: 'Failed to load dashboard data', variant: 'destructive' })
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [token, toast])

  useEffect(() => { fetchDashboard() }, [fetchDashboard])

  const handleRefresh = () => {
    setRefreshing(true)
    fetchDashboard()
  }

  // ─── Loading skeleton ──────────────────────────────────────────────────────
  if (loading && !data) {
    return (
      <div className="space-y-6 p-6">
        {/* Welcome skeleton */}
        <Skeleton className="h-28 rounded-xl" />
        {/* Stats skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        {/* Content skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-xl" />
          ))}
        </div>
      </div>
    )
  }

  if (!data) return null

  const { stats, summary, recentActivities, pendingApprovals, workflow } = data

  // ─── Stats cards config ────────────────────────────────────────────────────
  const statsCards = [
    { title: 'Total Vendors', value: stats.totalVendors, change: `${stats.activeVendors} active`, changeType: 'positive' as const, icon: Users, iconColor: 'text-emerald-500' },
    { title: 'Active RFQs', value: stats.activeRFQs, change: `${stats.totalRFQs} total`, changeType: 'neutral' as const, icon: FileText, iconColor: 'text-blue-500' },
    { title: 'Pending Quotations', value: stats.pendingQuotations, change: `${stats.totalQuotations} total`, changeType: 'neutral' as const, icon: Receipt, iconColor: 'text-amber-500' },
    { title: 'Open POs', value: stats.openPOs, change: formatShortCurrency(summary.totalPOValue), changeType: 'neutral' as const, icon: ShoppingCart, iconColor: 'text-purple-500' },
    { title: 'Pending Approvals', value: stats.pendingApprovals, change: stats.pendingApprovals > 0 ? `${stats.pendingApprovals} need action` : 'All clear', changeType: stats.pendingApprovals > 0 ? 'negative' as const : 'positive' as const, icon: CheckSquare, iconColor: 'text-red-500' },
    { title: 'Invoices Due', value: stats.pendingInvoices + stats.overdueInvoices, change: stats.overdueInvoices > 0 ? `${stats.overdueInvoices} overdue` : `${stats.paidInvoices} paid`, changeType: stats.overdueInvoices > 0 ? 'negative' as const : 'positive' as const, icon: FileSpreadsheet, iconColor: 'text-cyan-500' },
  ]

  // ─── Workflow status bars ─────────────────────────────────────────────────
  const workflowItems = [
    {
      label: 'RFQs in Progress',
      count: workflow.rfq.published + workflow.rfq.inReview,
      total: stats.totalRFQs,
      color: 'bg-blue-500',
    },
    {
      label: 'Quotations Under Review',
      count: stats.pendingQuotations,
      total: stats.totalQuotations,
      color: 'bg-amber-500',
    },
    {
      label: 'Awaiting Approval',
      count: stats.pendingApprovals,
      total: stats.pendingApprovals + (workflow.rfq.approved || 0),
      color: 'bg-red-500',
    },
    {
      label: 'POs Fulfilled',
      count: workflow.po.delivered + workflow.po.completed,
      total: stats.totalPOs,
      color: 'bg-emerald-500',
    },
  ]

  return (
    <div className="space-y-6 p-6">
      {/* Welcome Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <Card className="border-border bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-foreground">
                  Welcome back, {user?.name?.split(' ')[0]}! 👋
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Here&apos;s what&apos;s happening with your procurement pipeline today.
                  <Badge variant="secondary" className="ml-2 text-xs">
                    {user?.role ? ROLE_LABELS[user.role] : ''}
                  </Badge>
                </p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => onNavigate('rfqs')}>
                  <FileText className="h-4 w-4 mr-1" />
                  New RFQ
                </Button>
                <Button size="sm" variant="outline" onClick={() => onNavigate('vendors')}>
                  <Users className="h-4 w-4 mr-1" />
                  Add Vendor
                </Button>
                <Button size="sm" variant="ghost" onClick={handleRefresh} disabled={refreshing}>
                  <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statsCards.map((stat, index) => (
          <StatsCard key={stat.title} {...stat} index={index} />
        ))}
      </div>

      {/* Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Activity */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.3 }}
        >
          <Card className="border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Recent Activity</CardTitle>
                <Button variant="ghost" size="sm" className="text-xs" onClick={() => onNavigate('activity')}>
                  View All <ArrowRight className="h-3 w-3 ml-1" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {recentActivities.length === 0 ? (
                <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
                  No recent activity
                </div>
              ) : (
                recentActivities.map((activity) => (
                  <div key={activity.id} className="flex items-center gap-3 py-2">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${entityColors[activity.entity] || 'bg-muted-foreground'}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-foreground">
                        {actionLabels[activity.action] || activity.action.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {activity.details || activity.entity}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                      <Clock className="h-3 w-3" />
                      {formatRelativeTime(activity.createdAt)}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Pending Approvals */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.4 }}
        >
          <Card className="border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Pending Approvals</CardTitle>
                <Button variant="ghost" size="sm" className="text-xs" onClick={() => onNavigate('approvals')}>
                  View All <ArrowRight className="h-3 w-3 ml-1" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {pendingApprovals.length === 0 ? (
                <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
                  <CheckSquare className="h-5 w-5 mr-2 text-emerald-500" />
                  All approvals are up to date
                </div>
              ) : (
                pendingApprovals.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                    <div className="shrink-0">
                      <AlertCircle className={`h-5 w-5 ${item.urgency === 'high' ? 'text-red-500' : 'text-amber-500'}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{item.title}</p>
                      <p className="text-xs text-muted-foreground">by {item.requestedBy}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold text-foreground">{formatShortCurrency(item.amount)}</p>
                      <Badge
                        variant="secondary"
                        className={`text-[10px] ${
                          item.urgency === 'high'
                            ? 'bg-red-500/10 text-red-500'
                            : 'bg-amber-500/10 text-amber-500'
                        }`}
                      >
                        {item.urgency}
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Quick Summary */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.5 }}
        >
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold">Procurement Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-emerald-500" />
                    <span className="text-sm text-muted-foreground">Total Spend (Paid)</span>
                  </div>
                  <span className="text-sm font-bold text-foreground">{formatCurrency(summary.totalSpend)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-blue-500" />
                    <span className="text-sm text-muted-foreground">Cost Savings ({summary.costSavingsPercent}%)</span>
                  </div>
                  <span className="text-sm font-bold text-emerald-500">{formatCurrency(summary.costSavings)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-purple-500" />
                    <span className="text-sm text-muted-foreground">Active Vendors</span>
                  </div>
                  <span className="text-sm font-bold text-foreground">{stats.activeVendors}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-amber-500" />
                    <span className="text-sm text-muted-foreground">Avg. RFQ Response Time</span>
                  </div>
                  <span className="text-sm font-bold text-foreground">{summary.avgResponseDays} days</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Workflow Status */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.6 }}
        >
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold">Workflow Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {workflowItems.map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">{item.label}</span>
                      <span className="text-xs font-medium text-foreground">
                        {item.count}/{item.total || item.count}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full ${item.color} rounded-full transition-all duration-500`}
                        style={{ width: `${item.total > 0 ? (item.count / item.total) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  )
}

// ─── Utility ──────────────────────────────────────────────────────────────────────
function cn(...inputs: (string | boolean | undefined | null)[]) {
  return inputs.filter(Boolean).join(' ')
}
