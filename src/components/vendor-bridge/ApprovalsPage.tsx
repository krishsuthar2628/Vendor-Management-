'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { approvalService, type ApprovalData } from '@/lib/services/approvalService'
import { rfqService, type RFQItem } from '@/lib/services/rfqService'
import { StatsCard } from './StatsCard'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import {
  CheckSquare,
  Clock,
  CheckCircle,
  XCircle,
  Eye,
  MessageSquare,
  AlertCircle,
  ChevronRight,
  Loader2,
  Send,
  ThumbsUp,
  ThumbsDown,
  FileText,
  IndianRupee,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { motion, AnimatePresence } from 'framer-motion'

// Status badge color mapping
const approvalStatusColors: Record<string, string> = {
  pending: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
  approved: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  rejected: 'bg-red-500/10 text-red-500 border-red-500/20',
}

// Status icons
const statusIcons: Record<string, typeof Clock> = {
  pending: Clock,
  approved: CheckCircle,
  rejected: XCircle,
}

// Format date Indian style
function formatDate(date: string | undefined | null): string {
  if (!date) return '-'
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// Format currency INR
function formatCurrency(amount: number | undefined | null): string {
  if (amount == null) return '-'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

// Detail approval type with quotations
interface ApprovalDetail extends ApprovalData {
  rfq?: ApprovalData['rfq'] & {
    deadline?: string
    items?: string
    description?: string
    quotations?: {
      id: string
      totalPrice: number
      deliveryDays?: number | null
      status: string
      vendor: { id: string; name: string; company: string; rating: number }
    }[]
  }
}

export function ApprovalsPage() {
  const { token, user } = useAppStore()
  const { toast } = useToast()

  // Data state
  const [approvals, setApprovals] = useState<ApprovalData[]>([])
  const [loading, setLoading] = useState(true)
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })

  // Filter state
  const [activeTab, setActiveTab] = useState('all')

  // Detail sheet state
  const [selectedApproval, setSelectedApproval] = useState<ApprovalDetail | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)

  // Approve/Reject dialog state
  const [actionDialogOpen, setActionDialogOpen] = useState(false)
  const [actionType, setActionType] = useState<'approve' | 'reject'>('approve')
  const [actionTarget, setActionTarget] = useState<ApprovalData | null>(null)
  const [actionComments, setActionComments] = useState('')
  const [actionSubmitting, setActionSubmitting] = useState(false)

  // Check if user can approve/reject
  const canApprove = user?.role === 'admin' || user?.role === 'manager'

  // Fetch approvals
  const fetchApprovals = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const result = await approvalService.getAll(token, {
        status: activeTab !== 'all' ? activeTab : undefined,
        page: pagination.page,
        limit: 20,
      })
      setApprovals(result.approvals)
      setPagination(result.pagination)
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to load approvals',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [token, activeTab, pagination.page, toast])

  useEffect(() => {
    fetchApprovals()
  }, [fetchApprovals])

  // Reset page when tab changes
  useEffect(() => {
    setPagination((prev) => ({ ...prev, page: 1 }))
  }, [activeTab])

  // Stats
  const stats = useMemo(() => {
    const pending = approvals.filter((a) => a.status === 'pending').length
    const approved = approvals.filter((a) => a.status === 'approved').length
    const rejected = approvals.filter((a) => a.status === 'rejected').length
    const totalProcessed = approved + rejected
    return { pending, approved, rejected, totalProcessed }
  }, [approvals])

  // Open detail sheet
  const handleViewDetail = async (approval: ApprovalData) => {
    if (!token) return
    setDetailLoading(true)
    setDetailOpen(true)
    try {
      const result = await approvalService.getById(token, approval.id!)
      setSelectedApproval(result.approval as ApprovalDetail)
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to load approval details',
        variant: 'destructive',
      })
      setDetailOpen(false)
    } finally {
      setDetailLoading(false)
    }
  }

  // Open approve/reject dialog
  const handleActionClick = (approval: ApprovalData, type: 'approve' | 'reject') => {
    setActionTarget(approval)
    setActionType(type)
    setActionComments('')
    setActionDialogOpen(true)
  }

  // Submit approve/reject
  const handleActionSubmit = async () => {
    if (!token || !actionTarget) return
    setActionSubmitting(true)
    try {
      if (actionType === 'approve') {
        await approvalService.approve(token, actionTarget.id!, actionComments || undefined)
        toast({
          title: 'Approved',
          description: `Approval for "${actionTarget.rfq?.title || 'RFQ'}" has been granted`,
        })
      } else {
        await approvalService.reject(token, actionTarget.id!, actionComments || undefined)
        toast({
          title: 'Rejected',
          description: `Approval for "${actionTarget.rfq?.title || 'RFQ'}" has been rejected`,
          variant: 'destructive',
        })
      }
      setActionDialogOpen(false)
      fetchApprovals()
      // Refresh detail if open
      if (detailOpen && selectedApproval?.id === actionTarget.id) {
        const result = await approvalService.getById(token, actionTarget.id!)
        setSelectedApproval(result.approval as ApprovalDetail)
      }
    } catch (error) {
      toast({
        title: 'Error',
        description:
          error instanceof Error ? error.message : `Failed to ${actionType} approval`,
        variant: 'destructive',
      })
    } finally {
      setActionSubmitting(false)
    }
  }

  // Get quotation stats for an approval (from loaded data)
  const getQuotationStats = (approval: ApprovalDetail) => {
    const quotations = approval.rfq &&
      'quotations' in approval.rfq &&
      Array.isArray((approval.rfq as Record<string, unknown>).quotations)
      ? ((approval.rfq as Record<string, unknown>).quotations as { totalPrice: number; status: string }[])
      : []

    const submittedQuotes = quotations.filter((q) =>
      ['submitted', 'accepted', 'under_review'].includes(q.status)
    )
    const lowestQuote =
      submittedQuotes.length > 0
        ? Math.min(...submittedQuotes.map((q) => q.totalPrice))
        : null

    return {
      total: quotations.length,
      submitted: submittedQuotes.length,
      lowestQuote,
    }
  }

  // Render status badge
  const renderStatusBadge = (status: string) => {
    const color = approvalStatusColors[status] || approvalStatusColors.pending
    const label = status.charAt(0).toUpperCase() + status.slice(1)
    const Icon = statusIcons[status] || Clock
    return (
      <Badge className={`text-[11px] border ${color} gap-1`}>
        <Icon className="h-3 w-3" />
        {label}
      </Badge>
    )
  }

  // Render loading skeleton for cards
  const renderLoadingSkeleton = () => (
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <Card key={i} className="border-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="space-y-2 flex-1">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
              <div className="flex items-center gap-2">
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-8 w-8" />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )

  // Render approval card
  const renderApprovalCard = (approval: ApprovalData, index: number) => {
    const StatusIcon = statusIcons[approval.status || 'pending'] || Clock

    return (
      <motion.div
        key={approval.id}
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: index * 0.05 }}
      >
        <Card className="border-border hover:shadow-md transition-shadow group">
          <CardContent className="p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Left: Main info */}
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="mt-0.5 p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-foreground truncate">
                      {approval.rfq?.title || 'Unknown RFQ'}
                    </h3>
                    {renderStatusBadge(approval.status || 'pending')}
                  </div>
                  <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Send className="h-3 w-3" />
                      {approval.user?.name || 'Unknown'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDate(approval.createdAt)}
                    </span>
                    {approval.rfq?.budget != null && (
                      <span className="flex items-center gap-1">
                        <IndianRupee className="h-3 w-3" />
                        {formatCurrency(approval.rfq.budget)}
                      </span>
                    )}
                  </div>
                  {approval.comments && (
                    <p className="text-xs text-muted-foreground mt-1 truncate max-w-md">
                      <MessageSquare className="h-3 w-3 inline mr-1" />
                      {approval.comments}
                    </p>
                  )}
                </div>
              </div>

              {/* Right: Actions */}
              <div className="flex items-center gap-2 shrink-0 sm:ml-4">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 text-muted-foreground hover:text-foreground"
                  onClick={() => handleViewDetail(approval)}
                >
                  <Eye className="h-4 w-4 mr-1" />
                  View
                </Button>
                {canApprove && approval.status === 'pending' && (
                  <>
                    <Button
                      size="sm"
                      className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white"
                      onClick={() => handleActionClick(approval, 'approve')}
                    >
                      <ThumbsUp className="h-3.5 w-3.5 mr-1" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-red-500 border-red-500/30 hover:bg-red-500/10 hover:text-red-500"
                      onClick={() => handleActionClick(approval, 'reject')}
                    >
                      <ThumbsDown className="h-3.5 w-3.5 mr-1" />
                      Reject
                    </Button>
                  </>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    )
  }

  // Render detail sheet content
  const renderDetailContent = () => {
    if (detailLoading) {
      return (
        <div className="space-y-4 mt-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-32" />
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      )
    }

    if (!selectedApproval) return null

    const rfq = selectedApproval.rfq
    const quoteStats = getQuotationStats(selectedApproval)
    const quotations = rfq && 'quotations' in rfq && Array.isArray((rfq as Record<string, unknown>).quotations)
      ? ((rfq as Record<string, unknown>).quotations as {
          id: string
          totalPrice: number
          deliveryDays?: number | null
          status: string
          vendor: { id: string; name: string; company: string; rating: number }
        }[])
      : []

    // Parse RFQ items
    const rfqItems: RFQItem[] = (() => {
      try {
        if (!rfq || !('items' in rfq)) return []
        const raw = (rfq as Record<string, unknown>).items
        if (typeof raw === 'string') return JSON.parse(raw)
        if (Array.isArray(raw)) return raw
        return []
      } catch {
        return []
      }
    })()

    return (
      <ScrollArea className="h-[calc(100vh-120px)]">
        <div className="space-y-5 mt-4 pr-2 pb-8">
          {/* Header */}
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-bold text-foreground">
                {rfq?.title || 'Unknown RFQ'}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {rfq?.category || 'Uncategorized'} &middot; ID: {selectedApproval.rfqId?.slice(-8)}
              </p>
            </div>
            {renderStatusBadge(selectedApproval.status || 'pending')}
          </div>

          <Separator />

          {/* Quick stats grid */}
          <div className="grid grid-cols-3 gap-3">
            <Card className="border-border">
              <CardContent className="p-3 text-center">
                <IndianRupee className="h-4 w-4 text-emerald-500 mx-auto mb-1" />
                <p className="text-sm font-bold text-foreground">
                  {rfq?.budget != null ? formatCurrency(rfq.budget) : '-'}
                </p>
                <p className="text-[10px] text-muted-foreground">RFQ Budget</p>
              </CardContent>
            </Card>
            <Card className="border-border">
              <CardContent className="p-3 text-center">
                <FileText className="h-4 w-4 text-blue-500 mx-auto mb-1" />
                <p className="text-sm font-bold text-foreground">{quoteStats.total}</p>
                <p className="text-[10px] text-muted-foreground">Quotations</p>
              </CardContent>
            </Card>
            <Card className="border-border">
              <CardContent className="p-3 text-center">
                <IndianRupee className="h-4 w-4 text-amber-500 mx-auto mb-1" />
                <p className="text-sm font-bold text-foreground">
                  {quoteStats.lowestQuote != null ? formatCurrency(quoteStats.lowestQuote) : '-'}
                </p>
                <p className="text-[10px] text-muted-foreground">Lowest Quote</p>
              </CardContent>
            </Card>
          </div>

          {/* Request info */}
          <Card className="border-border">
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm">Request Details</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Requested By</span>
                <span className="font-medium text-foreground">
                  {selectedApproval.user?.name || 'Unknown'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Request Date</span>
                <span className="font-medium text-foreground">
                  {formatDate(selectedApproval.createdAt)}
                </span>
              </div>
              {(rfq as Record<string, unknown>)?.deadline && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">RFQ Deadline</span>
                  <span className="font-medium text-foreground">
                    {formatDate((rfq as Record<string, unknown>).deadline as string)}
                  </span>
                </div>
              )}
              {selectedApproval.approver && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Processed By</span>
                  <span className="font-medium text-foreground">
                    {selectedApproval.approver.name}
                  </span>
                </div>
              )}
              {selectedApproval.comments && (
                <div className="pt-1">
                  <span className="text-xs text-muted-foreground block mb-1">Comments</span>
                  <p className="text-xs text-foreground bg-muted/50 rounded-md p-2">
                    {selectedApproval.comments}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* RFQ Items */}
          {rfqItems.length > 0 && (
            <Card className="border-border">
              <CardHeader className="pb-2 pt-3 px-4">
                <CardTitle className="text-sm">RFQ Items</CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-3">
                <div className="rounded-md border border-border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableHead className="text-[11px] h-8">Item</TableHead>
                        <TableHead className="text-[11px] h-8 text-center">Qty</TableHead>
                        <TableHead className="text-[11px] h-8 text-right">Est. Price</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rfqItems.map((item, i) => (
                        <TableRow key={i}>
                          <TableCell className="text-xs py-1.5">
                            <span className="font-medium text-foreground">{item.name}</span>
                            {item.description && (
                              <span className="text-muted-foreground block text-[10px]">
                                {item.description}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-center text-muted-foreground py-1.5">
                            {item.quantity} {item.unit || ''}
                          </TableCell>
                          <TableCell className="text-xs text-right text-foreground py-1.5">
                            {item.estimatedPrice != null
                              ? formatCurrency(item.estimatedPrice)
                              : '-'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Submitted Quotations */}
          {quotations.length > 0 && (
            <Card className="border-border">
              <CardHeader className="pb-2 pt-3 px-4">
                <CardTitle className="text-sm">Submitted Quotations</CardTitle>
                <CardDescription className="text-[11px]">
                  {quotations.length} quotation{quotations.length !== 1 ? 's' : ''} received
                </CardDescription>
              </CardHeader>
              <CardContent className="px-4 pb-3 space-y-2">
                {quotations.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/30 hover:bg-muted/50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-foreground truncate">
                        {q.vendor.name}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {q.vendor.company}
                        {q.deliveryDays ? ` • ${q.deliveryDays} days delivery` : ''}
                      </p>
                    </div>
                    <div className="text-right ml-3 shrink-0">
                      <p className="text-xs font-bold text-foreground">
                        {formatCurrency(q.totalPrice)}
                      </p>
                      <Badge
                        className={`text-[9px] border mt-0.5 ${
                          q.status === 'accepted'
                            ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                            : q.status === 'rejected'
                            ? 'bg-red-500/10 text-red-500 border-red-500/20'
                            : 'bg-blue-500/10 text-blue-500 border-blue-500/20'
                        }`}
                      >
                        {q.status.replace('_', ' ')}
                      </Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Approval History */}
          <Card className="border-border">
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm">Approval History</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="space-y-3">
                {/* Created step */}
                <div className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className="w-7 h-7 rounded-full bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
                      <Send className="h-3.5 w-3.5" />
                    </div>
                    <div className="w-px flex-1 bg-border mt-1" />
                  </div>
                  <div className="pb-3">
                    <p className="text-xs font-medium text-foreground">Approval Requested</p>
                    <p className="text-[10px] text-muted-foreground">
                      by {selectedApproval.user?.name || 'Unknown'} &middot;{' '}
                      {formatDate(selectedApproval.createdAt)}
                    </p>
                  </div>
                </div>

                {/* Approved/Rejected step */}
                {(selectedApproval.status === 'approved' ||
                  selectedApproval.status === 'rejected') && (
                  <div className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                          selectedApproval.status === 'approved'
                            ? 'bg-emerald-500/10 text-emerald-500'
                            : 'bg-red-500/10 text-red-500'
                        }`}
                      >
                        {selectedApproval.status === 'approved' ? (
                          <CheckCircle className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-foreground">
                        {selectedApproval.status === 'approved' ? 'Approved' : 'Rejected'}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        by {selectedApproval.approver?.name || 'System'} &middot;{' '}
                        {formatDate(selectedApproval.updatedAt)}
                      </p>
                      {selectedApproval.comments && (
                        <p className="text-[10px] text-muted-foreground mt-0.5 bg-muted/50 rounded px-2 py-1">
                          "{selectedApproval.comments}"
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Pending step */}
                {selectedApproval.status === 'pending' && (
                  <div className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div className="w-7 h-7 rounded-full bg-yellow-500/10 text-yellow-500 flex items-center justify-center shrink-0">
                        <Clock className="h-3.5 w-3.5" />
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-yellow-500">Awaiting Decision</p>
                      <p className="text-[10px] text-muted-foreground">
                        Pending review by manager/admin
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Actions in detail */}
          {canApprove && selectedApproval.status === 'pending' && (
            <>
              <Separator />
              <div className="flex gap-3">
                <Button
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => {
                    setDetailOpen(false)
                    setTimeout(() => handleActionClick(selectedApproval, 'approve'), 200)
                  }}
                >
                  <ThumbsUp className="h-4 w-4 mr-2" />
                  Approve
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 text-red-500 border-red-500/30 hover:bg-red-500/10 hover:text-red-500"
                  onClick={() => {
                    setDetailOpen(false)
                    setTimeout(() => handleActionClick(selectedApproval, 'reject'), 200)
                  }}
                >
                  <ThumbsDown className="h-4 w-4 mr-2" />
                  Reject
                </Button>
              </div>
            </>
          )}
        </div>
      </ScrollArea>
    )
  }

  // Empty state per tab
  const getEmptyMessage = () => {
    switch (activeTab) {
      case 'pending':
        return 'No pending approvals. All requests have been processed.'
      case 'approved':
        return 'No approved requests yet.'
      case 'rejected':
        return 'No rejected requests.'
      default:
        return 'No approval requests found. Approval requests will appear here when RFQs are submitted for review.'
    }
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <CheckSquare className="h-5 w-5 text-primary" />
            Approvals
          </h2>
          <p className="text-sm text-muted-foreground">
            Review and manage RFQ approval requests
          </p>
        </div>
        {pagination.total > 0 && (
          <div className="text-xs text-muted-foreground">
            Showing {approvals.length} of {pagination.total} request{pagination.total !== 1 ? 's' : ''}
          </div>
        )}
      </motion.div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Pending Approvals"
          value={stats.pending}
          icon={Clock}
          iconColor="text-yellow-500"
          index={0}
          change="Requires attention"
          changeType="negative"
        />
        <StatsCard
          title="Approved"
          value={stats.approved}
          icon={CheckCircle}
          iconColor="text-emerald-500"
          index={1}
          change="Successfully processed"
          changeType="positive"
        />
        <StatsCard
          title="Rejected"
          value={stats.rejected}
          icon={XCircle}
          iconColor="text-red-500"
          index={2}
        />
        <StatsCard
          title="Total Processed"
          value={stats.totalProcessed}
          icon={CheckSquare}
          iconColor="text-blue-500"
          index={3}
        />
      </div>

      {/* Tabs + Content */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => {
          setActiveTab(val)
        }}
      >
        <div className="flex items-center justify-between gap-4">
          <TabsList>
            <TabsTrigger value="all" className="gap-1.5">
              All
            </TabsTrigger>
            <TabsTrigger value="pending" className="gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              Pending
              {stats.pending > 0 && (
                <span className="ml-1 bg-yellow-500/20 text-yellow-500 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                  {stats.pending}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="approved" className="gap-1.5">
              <CheckCircle className="h-3.5 w-3.5" />
              Approved
            </TabsTrigger>
            <TabsTrigger value="rejected" className="gap-1.5">
              <XCircle className="h-3.5 w-3.5" />
              Rejected
            </TabsTrigger>
          </TabsList>
        </div>

        {/* All tabs share the same content, filtered by activeTab state */}
        <TabsContent value={activeTab} className="mt-4">
          {loading ? (
            renderLoadingSkeleton()
          ) : approvals.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-16"
            >
              <div className="p-4 rounded-2xl bg-muted/50 mb-4">
                <AlertCircle className="h-8 w-8 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium text-foreground mb-1">No Approvals Found</p>
              <p className="text-xs text-muted-foreground text-center max-w-sm">
                {getEmptyMessage()}
              </p>
            </motion.div>
          ) : (
            <div className="space-y-3">
              <AnimatePresence mode="popLayout">
                {approvals.map((approval, index) => renderApprovalCard(approval, index))}
              </AnimatePresence>
            </div>
          )}

          {/* Pagination */}
          {!loading && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between mt-4">
              <p className="text-sm text-muted-foreground">
                Page {pagination.page} of {pagination.totalPages}
              </p>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8"
                  onClick={() => setPagination((prev) => ({ ...prev, page: 1 }))}
                  disabled={pagination.page <= 1}
                >
                  First
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8"
                  onClick={() =>
                    setPagination((prev) => ({ ...prev, page: prev.page - 1 }))
                  }
                  disabled={pagination.page <= 1}
                >
                  Prev
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8"
                  onClick={() =>
                    setPagination((prev) => ({ ...prev, page: prev.page + 1 }))
                  }
                  disabled={pagination.page >= pagination.totalPages}
                >
                  Next
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8"
                  onClick={() =>
                    setPagination((prev) => ({ ...prev, page: prev.totalPages }))
                  }
                  disabled={pagination.page >= pagination.totalPages}
                >
                  Last
                </Button>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Detail Sheet */}
      <Sheet open={detailOpen} onOpenChange={setDetailOpen}>
        <SheetContent className="sm:max-w-[520px] overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-primary" />
              Approval Details
            </SheetTitle>
            <SheetDescription>
              Review the full RFQ details, quotations, and approval history
            </SheetDescription>
          </SheetHeader>
          {renderDetailContent()}
        </SheetContent>
      </Sheet>

      {/* Approve/Reject Dialog */}
      <Dialog open={actionDialogOpen} onOpenChange={setActionDialogOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {actionType === 'approve' ? (
                <>
                  <ThumbsUp className="h-5 w-5 text-emerald-500" />
                  Approve Request
                </>
              ) : (
                <>
                  <ThumbsDown className="h-5 w-5 text-red-500" />
                  Reject Request
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              {actionType === 'approve'
                ? 'You are about to approve this RFQ approval request. This action will change the RFQ status to approved.'
                : 'You are about to reject this RFQ approval request. This action will change the RFQ status to rejected.'}
            </DialogDescription>
          </DialogHeader>

          {actionTarget && (
            <div className="bg-muted/50 rounded-lg p-3 space-y-1">
              <p className="text-sm font-medium text-foreground">
                {actionTarget.rfq?.title || 'Unknown RFQ'}
              </p>
              <p className="text-xs text-muted-foreground">
                Requested by {actionTarget.user?.name || 'Unknown'} &middot;{' '}
                {formatDate(actionTarget.createdAt)}
              </p>
              {actionTarget.rfq?.budget != null && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <IndianRupee className="h-3 w-3" />
                  Budget: {formatCurrency(actionTarget.rfq.budget)}
                </p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="action-comments" className="text-sm font-medium">
              Comments <span className="text-muted-foreground font-normal">(optional)</span>
            </Label>
            <Textarea
              id="action-comments"
              placeholder={
                actionType === 'approve'
                  ? 'Add any notes about this approval...'
                  : 'Provide a reason for rejection...'
              }
              value={actionComments}
              onChange={(e) => setActionComments(e.target.value)}
              className="min-h-[80px] resize-none"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setActionDialogOpen(false)}
              disabled={actionSubmitting}
            >
              Cancel
            </Button>
            <Button
              className={
                actionType === 'approve'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-red-600 hover:bg-red-700 text-white'
              }
              onClick={handleActionSubmit}
              disabled={actionSubmitting}
            >
              {actionSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : actionType === 'approve' ? (
                <>
                  <ThumbsUp className="h-4 w-4 mr-2" />
                  Confirm Approval
                </>
              ) : (
                <>
                  <ThumbsDown className="h-4 w-4 mr-2" />
                  Confirm Rejection
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
