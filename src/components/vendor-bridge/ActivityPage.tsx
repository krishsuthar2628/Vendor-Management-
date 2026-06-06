'use client'

import { useState, useEffect, useCallback } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { activityService, type ActivityData } from '@/lib/services/activityService'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Users, FileText, Receipt, CheckSquare, ShoppingCart, FileSpreadsheet,
  Download, Search, Activity, ChevronLeft, ChevronRight, Clock, User,
  Loader2, ListFilter, AlertTriangle,
} from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useToast } from '@/hooks/use-toast'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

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
  return formatDate(date)
}

// ─── Entity icon mapping ──────────────────────────────────────────────────────

const entityIcons: Record<string, typeof Users> = {
  vendor: Users,
  rfq: FileText,
  quotation: Receipt,
  approval: CheckSquare,
  'purchase-order': ShoppingCart,
  invoice: FileSpreadsheet,
}

const entityIconColors: Record<string, string> = {
  vendor: 'text-emerald-500 bg-emerald-500/10',
  rfq: 'text-blue-500 bg-blue-500/10',
  quotation: 'text-violet-500 bg-violet-500/10',
  approval: 'text-amber-500 bg-amber-500/10',
  'purchase-order': 'text-cyan-500 bg-cyan-500/10',
  invoice: 'text-rose-500 bg-rose-500/10',
}

// ─── Action badge colors ──────────────────────────────────────────────────────

const actionBadgeColors: Record<string, string> = {
  created: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  updated: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  deleted: 'bg-red-500/10 text-red-500 border-red-500/20',
  approved: 'bg-green-500/10 text-green-500 border-green-500/20',
  rejected: 'bg-red-500/10 text-red-500 border-red-500/20',
  submitted: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
  cancelled: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
  issued: 'bg-cyan-500/10 text-cyan-500 border-cyan-500/20',
  paid: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  pending: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
}

// ─── Filter options ───────────────────────────────────────────────────────────

const ENTITY_OPTIONS = [
  { value: '', label: 'All Entities' },
  { value: 'vendor', label: 'Vendor' },
  { value: 'rfq', label: 'RFQ' },
  { value: 'quotation', label: 'Quotation' },
  { value: 'approval', label: 'Approval' },
  { value: 'purchase-order', label: 'Purchase Order' },
  { value: 'invoice', label: 'Invoice' },
]

const ACTION_OPTIONS = [
  { value: '', label: 'All Actions' },
  { value: 'created', label: 'Created' },
  { value: 'updated', label: 'Updated' },
  { value: 'deleted', label: 'Deleted' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'issued', label: 'Issued' },
  { value: 'paid', label: 'Paid' },
]

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  procurement_officer: 'Procurement Officer',
  vendor: 'Vendor',
  manager: 'Manager',
}

const ROLE_BADGE_COLORS: Record<string, string> = {
  admin: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  procurement_officer: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  vendor: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  manager: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
}

// ─── Entity label ─────────────────────────────────────────────────────────────

const entityLabel = (entity: string) => {
  const labels: Record<string, string> = {
    vendor: 'Vendor',
    rfq: 'RFQ',
    quotation: 'Quotation',
    approval: 'Approval',
    'purchase-order': 'Purchase Order',
    invoice: 'Invoice',
  }
  return labels[entity] || entity
}

const actionLabel = (action: string) =>
  action.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())

// ═══════════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════════

export function ActivityPage() {
  const { token } = useAppStore()
  const { toast } = useToast()

  // ── State ──────────────────────────────────────────────────────────────────
  const [activities, setActivities] = useState<ActivityData[]>([])
  const [loading, setLoading] = useState(true)
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [entityFilter, setEntityFilter] = useState('')
  const [actionFilter, setActionFilter] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')

  // ── Debounced search ───────────────────────────────────────────────────────
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput)
      setPagination((prev) => ({ ...prev, page: 1 }))
    }, 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  // ── Helper to resolve filter values ────────────────────────────────────────
  const resolveFilterValue = (val: string) => {
    if (!val || val.startsWith('_all_')) return undefined
    return val
  }

  // ── Fetch activities ───────────────────────────────────────────────────────
  const fetchActivities = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const result = await activityService.getAll(token, {
        entity: resolveFilterValue(entityFilter),
        action: resolveFilterValue(actionFilter),
        page: pagination.page,
        limit: 30,
      })
      // Client-side search filter on details text
      let filtered = result.activities as ActivityData[]
      if (search) {
        const q = search.toLowerCase()
        filtered = filtered.filter(
          (a) =>
            (a.details && a.details.toLowerCase().includes(q)) ||
            (a.user?.name && a.user.name.toLowerCase().includes(q)) ||
            (a.action && a.action.toLowerCase().includes(q)) ||
            (a.entity && a.entity.toLowerCase().includes(q))
        )
      }
      setActivities(filtered)
      setPagination(result.pagination)
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to load activities',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [token, entityFilter, actionFilter, pagination.page, search, toast])

  useEffect(() => {
    fetchActivities()
  }, [fetchActivities])

  // ── Reset page when filters change ─────────────────────────────────────────
  const handleEntityChange = (val: string) => {
    setEntityFilter(val === '_all_entity' ? '' : val)
    setPagination((prev) => ({ ...prev, page: 1 }))
  }

  const handleActionChange = (val: string) => {
    setActionFilter(val === '_all_action' ? '' : val)
    setPagination((prev) => ({ ...prev, page: 1 }))
  }

  // ── Export placeholder ─────────────────────────────────────────────────────
  const handleExport = () => {
    toast({
      title: 'Export',
      description: 'Activity log export will be available in a future update.',
    })
  }

  // ── Get user initials ──────────────────────────────────────────────────────
  const getInitials = (name?: string) => {
    if (!name) return '?'
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  // ── Loading skeleton ───────────────────────────────────────────────────────
  if (loading && activities.length === 0) {
    return (
      <div className="space-y-6 p-6">
        {/* Header skeleton */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-64" />
          </div>
          <Skeleton className="h-9 w-28" />
        </div>

        {/* Filter bar skeleton */}
        <div className="flex flex-wrap gap-3">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-9 w-64" />
        </div>

        {/* Timeline skeleton */}
        <div className="space-y-0">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex gap-4 pb-6">
              <div className="flex flex-col items-center">
                <Skeleton className="h-10 w-10 rounded-full" />
                {i < 5 && <Skeleton className="w-0.5 flex-1 mt-2" />}
              </div>
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-4 w-72" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  // ── Main render ────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Activity className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">Activity Log</h2>
              <p className="text-sm text-muted-foreground">System-wide audit trail</p>
            </div>
          </div>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExport}>
          <Download className="h-4 w-4" /> Export
        </Button>
      </motion.div>

      {/* Filter bar */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="flex flex-wrap gap-3"
      >
        <div className="flex items-center gap-2">
          <ListFilter className="h-4 w-4 text-muted-foreground" />
          <Select value={entityFilter} onValueChange={handleEntityChange}>
            <SelectTrigger className="w-[160px] h-9">
              <SelectValue placeholder="All Entities" />
            </SelectTrigger>
            <SelectContent>
              {ENTITY_OPTIONS.map((opt) => (
                <SelectItem key={opt.value || '_all_entity'} value={opt.value || '_all_entity'}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Select value={actionFilter} onValueChange={handleActionChange}>
          <SelectTrigger className="w-[160px] h-9">
            <SelectValue placeholder="All Actions" />
          </SelectTrigger>
          <SelectContent>
            {ACTION_OPTIONS.map((opt) => (
              <SelectItem key={opt.value || '_all_action'} value={opt.value || '_all_action'}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search activities..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="h-9 pl-8"
          />
        </div>
      </motion.div>

      <Separator />

      {/* Activity timeline */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.2 }}
      >
        {activities.length === 0 ? (
          <Card className="border-border">
            <CardContent className="p-12 flex flex-col items-center justify-center text-center space-y-4">
              <div className="p-3 rounded-full bg-muted">
                <AlertTriangle className="h-8 w-8 text-muted-foreground" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground">No Activities Found</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {entityFilter || actionFilter || search
                    ? 'Try adjusting your filters to see more results.'
                    : 'Activities will appear here as users interact with the system.'}
                </p>
              </div>
              {(entityFilter || actionFilter || search) && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEntityFilter('')
                    setActionFilter('')
                    setSearchInput('')
                    setSearch('')
                    setPagination((prev) => ({ ...prev, page: 1 }))
                  }}
                >
                  Clear Filters
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="relative">
            {activities.map((activity, index) => {
              const IconComponent = entityIcons[activity.entity] || FileText
              const iconColor = entityIconColors[activity.entity] || 'text-gray-500 bg-gray-500/10'
              const badgeColor = actionBadgeColors[activity.action] || 'bg-gray-500/10 text-gray-400 border-gray-500/20'
              const isLast = index === activities.length - 1

              return (
                <motion.div
                  key={activity.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25, delay: index * 0.04 }}
                  className="flex gap-4 group"
                >
                  {/* Timeline connector */}
                  <div className="flex flex-col items-center shrink-0">
                    <div
                      className={cn(
                        'h-10 w-10 rounded-full flex items-center justify-center shrink-0 transition-transform group-hover:scale-110',
                        iconColor
                      )}
                    >
                      <IconComponent className="h-5 w-5" />
                    </div>
                    {!isLast && (
                      <div className="w-0.5 flex-1 bg-border mt-2 min-h-[24px]" />
                    )}
                  </div>

                  {/* Content */}
                  <div className={cn('flex-1 pb-6', isLast && 'pb-0')}>
                    <Card className="border-border hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge className={cn('text-[11px] border', badgeColor)}>
                                {actionLabel(activity.action)}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                on
                              </span>
                              <Badge variant="outline" className="text-[11px]">
                                {entityLabel(activity.entity)}
                              </Badge>
                            </div>
                            <p className="text-sm text-foreground">
                              {activity.details || `${actionLabel(activity.action)} ${entityLabel(activity.entity)}`}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
                            <Clock className="h-3 w-3" />
                            <span title={formatDate(activity.createdAt)}>
                              {formatRelativeTime(activity.createdAt)}
                            </span>
                          </div>
                        </div>

                        {/* User info */}
                        {activity.user && (
                          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border/50">
                            <Avatar className="h-6 w-6">
                              <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                                {getInitials(activity.user.name)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-xs font-medium text-foreground">
                              {activity.user.name}
                            </span>
                            <Badge
                              className={cn(
                                'text-[10px] border',
                                ROLE_BADGE_COLORS[activity.user.role] || 'bg-gray-500/10 text-gray-400 border-gray-500/20'
                              )}
                            >
                              {ROLE_LABELS[activity.user.role] || activity.user.role}
                            </Badge>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}
      </motion.div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-muted-foreground">
            Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total activities)
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1"
              disabled={pagination.page <= 1 || loading}
              onClick={() => setPagination((prev) => ({ ...prev, page: prev.page - 1 }))}
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1"
              disabled={pagination.page >= pagination.totalPages || loading}
              onClick={() => setPagination((prev) => ({ ...prev, page: prev.page + 1 }))}
            >
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Loading overlay when paginating */}
      {loading && activities.length > 0 && (
        <div className="flex items-center justify-center py-4">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
    </div>
  )
}
