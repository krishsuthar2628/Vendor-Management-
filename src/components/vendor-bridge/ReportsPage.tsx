'use client'

import { useState } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { analyticsService, type ReportData } from '@/lib/services/analyticsService'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from '@/components/ui/tabs'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import {
  FileText, Users, FileSpreadsheet, Loader2, X, BarChart3,
  IndianRupee, ShoppingCart, Clock, TrendingUp, Star,
  CheckCircle, AlertTriangle, Building2,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)

const formatDate = (date?: string | null) =>
  date
    ? new Date(date).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—'

const statusLabel = (s: string) =>
  (s || 'pending').replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())

const statusColors: Record<string, string> = {
  draft: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
  pending: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
  open: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  submitted: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  under_review: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
  approved: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  accepted: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  rejected: 'bg-red-500/10 text-red-500 border-red-500/20',
  declined: 'bg-red-500/10 text-red-500 border-red-500/20',
  cancelled: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
  issued: 'bg-cyan-500/10 text-cyan-500 border-cyan-500/20',
  delivered: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  completed: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  paid: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  overdue: 'bg-red-500/10 text-red-500 border-red-500/20',
  disputed: 'bg-orange-500/10 text-orange-500 border-orange-500/20',
}

// ─── Report card configs ──────────────────────────────────────────────────────

const REPORT_CARDS = [
  {
    type: 'procurement-summary' as const,
    title: 'Procurement Summary Report',
    description: 'Overview of all procurement activities, budgets, and spending',
    icon: FileText,
    iconColor: 'text-blue-500',
    iconBg: 'bg-blue-500/10',
  },
  {
    type: 'vendor-spend' as const,
    title: 'Vendor Spend Report',
    description: 'Vendor-wise spending analysis and performance metrics',
    icon: Users,
    iconColor: 'text-emerald-500',
    iconBg: 'bg-emerald-500/10',
  },
  {
    type: 'invoice-aging' as const,
    title: 'Invoice Aging Report',
    description: 'Outstanding invoices by aging buckets and payment status',
    icon: FileSpreadsheet,
    iconColor: 'text-rose-500',
    iconBg: 'bg-rose-500/10',
  },
]

// ═══════════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════════

export function ReportsPage() {
  const { token } = useAppStore()
  const { toast } = useToast()

  const [activeReport, setActiveReport] = useState<string | null>(null)
  const [reportData, setReportData] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)

  // ── Generate report ────────────────────────────────────────────────────────
  const handleGenerate = async (type: string) => {
    if (!token) return
    setActiveReport(type)
    setLoading(true)
    setDialogOpen(true)
    setReportData(null)

    try {
      const result = await analyticsService.getReport(token, type)
      setReportData(result)
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to generate report',
        variant: 'destructive',
      })
      setDialogOpen(false)
      setActiveReport(null)
    } finally {
      setLoading(false)
    }
  }

  // ── Close dialog ───────────────────────────────────────────────────────────
  const handleClose = () => {
    setDialogOpen(false)
    // Delay clearing data so the dialog close animation can finish
    setTimeout(() => {
      setReportData(null)
      setActiveReport(null)
    }, 200)
  }

  // ── Render procurement summary ─────────────────────────────────────────────
  const renderProcurementSummary = (data: ReportData) => {
    const summary = data.summary as {
      totalRFQs: number
      totalPOs: number
      totalInvoices: number
      totalBudget: number
      totalPOValue: number
      totalInvoicePaid: number
      totalInvoicePending: number
      savings: number
      savingsPercent: number
    }
    const rfqs = (data.rfqs as Array<{
      id: string; title: string; category?: string; budget?: number; status: string; createdAt: string; deadline?: string
    }>) || []
    const purchaseOrders = (data.purchaseOrders as Array<{
      id: string; poNumber: string; totalPrice: number; status: string; createdAt: string;
      vendor?: { name: string; company: string }; rfq?: { title: string; category?: string }
    }>) || []
    const invoices = (data.invoices as Array<{
      id: string; invoiceNumber: string; amount: number; tax: number; totalAmount: number; status: string; dueDate?: string; paidDate?: string; createdAt: string;
      purchaseOrder?: { poNumber: string; vendor?: { company: string } }
    }>) || []

    const summaryStats = [
      { label: 'Total RFQs', value: summary.totalRFQs, icon: FileText, color: 'text-blue-500' },
      { label: 'Total POs', value: summary.totalPOs, icon: ShoppingCart, color: 'text-cyan-500' },
      { label: 'Total Invoices', value: summary.totalInvoices, icon: FileSpreadsheet, color: 'text-violet-500' },
      { label: 'Total Budget', value: formatCurrency(summary.totalBudget), icon: IndianRupee, color: 'text-amber-500' },
      { label: 'Total PO Value', value: formatCurrency(summary.totalPOValue), icon: TrendingUp, color: 'text-emerald-500' },
      { label: 'Total Paid', value: formatCurrency(summary.totalInvoicePaid), icon: CheckCircle, color: 'text-green-500' },
      { label: 'Total Pending', value: formatCurrency(summary.totalInvoicePending), icon: Clock, color: 'text-yellow-500' },
      { label: 'Savings', value: formatCurrency(summary.savings), icon: TrendingUp, color: 'text-emerald-500' },
      { label: 'Savings %', value: `${summary.savingsPercent}%`, icon: TrendingUp, color: 'text-emerald-500' },
    ]

    return (
      <div className="space-y-6">
        {/* Summary stats grid */}
        <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-3 gap-3">
          {summaryStats.map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: i * 0.05 }}
            >
              <Card className="border-border">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <stat.icon className={cn('h-4 w-4', stat.color)} />
                    <span className="text-[11px] text-muted-foreground font-medium">{stat.label}</span>
                  </div>
                  <p className="text-lg font-bold text-foreground">{stat.value}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <Separator />

        {/* RFQ Table */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <FileText className="h-4 w-4 text-blue-500" />
            Top RFQs
          </h4>
          <div className="rounded-md border border-border overflow-x-auto max-h-72 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Title</TableHead>
                  <TableHead className="text-xs hidden sm:table-cell">Category</TableHead>
                  <TableHead className="text-xs">Budget</TableHead>
                  <TableHead className="text-xs">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rfqs.slice(0, 10).map((rfq) => (
                  <TableRow key={rfq.id}>
                    <TableCell className="text-xs font-medium">{rfq.title}</TableCell>
                    <TableCell className="text-xs text-muted-foreground hidden sm:table-cell">
                      {rfq.category || '—'}
                    </TableCell>
                    <TableCell className="text-xs">{formatCurrency(rfq.budget || 0)}</TableCell>
                    <TableCell>
                      <Badge className={cn('text-[10px] border', statusColors[rfq.status] || statusColors.pending)}>
                        {statusLabel(rfq.status)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {rfqs.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-xs text-muted-foreground py-6">
                      No RFQs found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* PO Table */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-cyan-500" />
            Top Purchase Orders
          </h4>
          <div className="rounded-md border border-border overflow-x-auto max-h-72 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">PO Number</TableHead>
                  <TableHead className="text-xs hidden sm:table-cell">Vendor</TableHead>
                  <TableHead className="text-xs">Total</TableHead>
                  <TableHead className="text-xs">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {purchaseOrders.slice(0, 10).map((po) => (
                  <TableRow key={po.id}>
                    <TableCell className="text-xs font-mono font-medium">{po.poNumber}</TableCell>
                    <TableCell className="text-xs text-muted-foreground hidden sm:table-cell">
                      {po.vendor?.company || '—'}
                    </TableCell>
                    <TableCell className="text-xs">{formatCurrency(po.totalPrice)}</TableCell>
                    <TableCell>
                      <Badge className={cn('text-[10px] border', statusColors[po.status] || statusColors.pending)}>
                        {statusLabel(po.status)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {purchaseOrders.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-xs text-muted-foreground py-6">
                      No purchase orders found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Invoice Table */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-violet-500" />
            Top Invoices
          </h4>
          <div className="rounded-md border border-border overflow-x-auto max-h-72 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Invoice #</TableHead>
                  <TableHead className="text-xs hidden sm:table-cell">Vendor</TableHead>
                  <TableHead className="text-xs">Total</TableHead>
                  <TableHead className="text-xs">Status</TableHead>
                  <TableHead className="text-xs hidden lg:table-cell">Due Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.slice(0, 10).map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="text-xs font-mono font-medium">{inv.invoiceNumber}</TableCell>
                    <TableCell className="text-xs text-muted-foreground hidden sm:table-cell">
                      {inv.purchaseOrder?.vendor?.company || '—'}
                    </TableCell>
                    <TableCell className="text-xs">{formatCurrency(inv.totalAmount)}</TableCell>
                    <TableCell>
                      <Badge className={cn('text-[10px] border', statusColors[inv.status] || statusColors.pending)}>
                        {statusLabel(inv.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground hidden lg:table-cell">
                      {formatDate(inv.dueDate)}
                    </TableCell>
                  </TableRow>
                ))}
                {invoices.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-6">
                      No invoices found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    )
  }

  // ── Render vendor spend ────────────────────────────────────────────────────
  const renderVendorSpend = (data: ReportData) => {
    const totalSpend = data.totalSpend as number
    const vendorCount = data.vendorCount as number
    const vendors = (data.vendors as Array<{
      name: string; company: string; category: string; rating: number;
      totalSpend: number; poCount: number; completedPOs: number
    }>) || []

    return (
      <div className="space-y-6">
        {/* Summary */}
        <div className="grid grid-cols-2 gap-4">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            <Card className="border-border">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <IndianRupee className="h-4 w-4 text-emerald-500" />
                  <span className="text-[11px] text-muted-foreground font-medium">Total Spend</span>
                </div>
                <p className="text-lg font-bold text-foreground">{formatCurrency(totalSpend)}</p>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.05 }}
          >
            <Card className="border-border">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Building2 className="h-4 w-4 text-blue-500" />
                  <span className="text-[11px] text-muted-foreground font-medium">Vendor Count</span>
                </div>
                <p className="text-lg font-bold text-foreground">{vendorCount}</p>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        <Separator />

        {/* Vendor table */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Users className="h-4 w-4 text-emerald-500" />
            Vendor-wise Spending
          </h4>
          <div className="rounded-md border border-border overflow-x-auto max-h-96 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Vendor</TableHead>
                  <TableHead className="text-xs hidden sm:table-cell">Category</TableHead>
                  <TableHead className="text-xs">Total Spend</TableHead>
                  <TableHead className="text-xs hidden md:table-cell">POs</TableHead>
                  <TableHead className="text-xs hidden md:table-cell">Completed</TableHead>
                  <TableHead className="text-xs">Rating</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vendors.map((vendor, i) => (
                  <TableRow key={i}>
                    <TableCell>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-foreground truncate max-w-[140px]">
                          {vendor.company}
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate">{vendor.name}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground hidden sm:table-cell">
                      {vendor.category}
                    </TableCell>
                    <TableCell className="text-xs font-medium">{formatCurrency(vendor.totalSpend)}</TableCell>
                    <TableCell className="text-xs hidden md:table-cell">{vendor.poCount}</TableCell>
                    <TableCell className="text-xs hidden md:table-cell">{vendor.completedPOs}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Star className="h-3 w-3 text-amber-500 fill-amber-500" />
                        <span className="text-xs font-medium">{vendor.rating.toFixed(1)}</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {vendors.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-xs text-muted-foreground py-6">
                      No vendor spending data available
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    )
  }

  // ── Render invoice aging ───────────────────────────────────────────────────
  const renderInvoiceAging = (data: ReportData) => {
    const totalOutstanding = data.totalOutstanding as number
    const agingSummary = data.agingSummary as Record<string, { count: number; total: number }>
    const invoices = (data.invoices as Array<{
      id: string; invoiceNumber: string; totalAmount: number; status: string; dueDate?: string; createdAt: string;
      daysOverdue: number; daysUntilDue: number | null; agingBucket: string;
      purchaseOrder?: { poNumber: string; vendor?: { name: string; company: string } }
    }>) || []

    const bucketColors: Record<string, string> = {
      'current': 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
      '1-30 days': 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
      '31-60 days': 'bg-orange-500/10 text-orange-500 border-orange-500/20',
      '61-90 days': 'bg-red-500/10 text-red-400 border-red-500/20',
      '91+ days': 'bg-red-700/10 text-red-600 border-red-700/20',
    }

    return (
      <div className="space-y-6">
        {/* Total outstanding */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          <Card className="border-border">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <span className="text-[11px] text-muted-foreground font-medium">Total Outstanding</span>
              </div>
              <p className="text-2xl font-bold text-foreground">{formatCurrency(totalOutstanding)}</p>
            </CardContent>
          </Card>
        </motion.div>

        {/* Aging summary table */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-500" />
            Aging Summary
          </h4>
          <div className="rounded-md border border-border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Bucket</TableHead>
                  <TableHead className="text-xs text-right">Count</TableHead>
                  <TableHead className="text-xs text-right">Total Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Object.entries(agingSummary || {}).map(([bucket, info]) => (
                  <TableRow key={bucket}>
                    <TableCell>
                      <Badge className={cn('text-[10px] border', bucketColors[bucket] || 'bg-gray-500/10 text-gray-400 border-gray-500/20')}>
                        {bucket === 'current' ? 'Current' : bucket}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-right font-medium">{info.count}</TableCell>
                    <TableCell className="text-xs text-right font-medium">{formatCurrency(info.total)}</TableCell>
                  </TableRow>
                ))}
                {Object.keys(agingSummary || {}).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-xs text-muted-foreground py-6">
                      No aging data available
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        <Separator />

        {/* Detailed invoice list */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-rose-500" />
            Detailed Invoice List
          </h4>
          <div className="rounded-md border border-border overflow-x-auto max-h-80 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Invoice #</TableHead>
                  <TableHead className="text-xs hidden sm:table-cell">Vendor</TableHead>
                  <TableHead className="text-xs">Amount</TableHead>
                  <TableHead className="text-xs">Bucket</TableHead>
                  <TableHead className="text-xs hidden md:table-cell">Days Overdue</TableHead>
                  <TableHead className="text-xs">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="text-xs font-mono font-medium">{inv.invoiceNumber}</TableCell>
                    <TableCell className="text-xs text-muted-foreground hidden sm:table-cell">
                      {inv.purchaseOrder?.vendor?.company || '—'}
                    </TableCell>
                    <TableCell className="text-xs font-medium">{formatCurrency(inv.totalAmount)}</TableCell>
                    <TableCell>
                      <Badge className={cn('text-[10px] border', bucketColors[inv.agingBucket] || 'bg-gray-500/10 text-gray-400 border-gray-500/20')}>
                        {inv.agingBucket === 'current' ? 'Current' : inv.agingBucket}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground hidden md:table-cell">
                      {inv.daysOverdue > 0 ? `${inv.daysOverdue}d` : '—'}
                    </TableCell>
                    <TableCell>
                      <Badge className={cn('text-[10px] border', statusColors[inv.status] || statusColors.pending)}>
                        {statusLabel(inv.status)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {invoices.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-xs text-muted-foreground py-6">
                      No outstanding invoices
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    )
  }

  // ── Report dialog content ──────────────────────────────────────────────────
  const renderReportContent = () => {
    if (loading) {
      return (
        <div className="space-y-4 py-6">
          <div className="grid grid-cols-3 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-48 rounded-lg" />
          <Skeleton className="h-48 rounded-lg" />
        </div>
      )
    }

    if (!reportData) return null

    switch (reportData.type) {
      case 'procurement-summary':
        return renderProcurementSummary(reportData)
      case 'vendor-spend':
        return renderVendorSpend(reportData)
      case 'invoice-aging':
        return renderInvoiceAging(reportData)
      default:
        return (
          <div className="py-8 text-center text-sm text-muted-foreground">
            Unknown report type
          </div>
        )
    }
  }

  // ── Get report title ───────────────────────────────────────────────────────
  const getActiveReportTitle = () => {
    const card = REPORT_CARDS.find((c) => c.type === activeReport)
    return card?.title || 'Report'
  }

  const getActiveReportIcon = () => {
    const card = REPORT_CARDS.find((c) => c.type === activeReport)
    return card?.icon || FileText
  }

  // ── Main render ────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <BarChart3 className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground">Reports</h2>
            <p className="text-sm text-muted-foreground">Generate and view procurement reports</p>
          </div>
        </div>
      </motion.div>

      {/* Report cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {REPORT_CARDS.map((card, index) => {
          const IconComponent = card.icon
          const isActive = activeReport === card.type && loading

          return (
            <motion.div
              key={card.type}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
            >
              <Card className="border-border hover:shadow-lg transition-all h-full">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className={cn('p-2.5 rounded-xl', card.iconBg)}>
                      <IconComponent className={cn('h-6 w-6', card.iconColor)} />
                    </div>
                    <Badge variant="secondary" className="text-[10px]">
                      Report
                    </Badge>
                  </div>
                  <CardTitle className="text-base mt-3">{card.title}</CardTitle>
                  <CardDescription className="text-xs">{card.description}</CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <Button
                    className="w-full gap-2"
                    size="sm"
                    disabled={isActive}
                    onClick={() => handleGenerate(card.type)}
                  >
                    {isActive ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Generating...
                      </>
                    ) : (
                      <>
                        <BarChart3 className="h-4 w-4" /> Generate Report
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          )
        })}
      </div>

      {/* Report dialog */}
      <Dialog open={dialogOpen} onOpenChange={(open) => { if (!open) handleClose() }}>
        <DialogContent className="sm:max-w-[900px] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {(() => {
                const RIcon = getActiveReportIcon()
                return <RIcon className="h-5 w-5 text-primary" />
              })()}
              {getActiveReportTitle()}
            </DialogTitle>
            <DialogDescription>
              {reportData
                ? `Generated on ${formatDate(reportData.generatedAt)}`
                : 'Generating report...'}
            </DialogDescription>
          </DialogHeader>

          {/* Report content */}
          <div className="mt-2">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeReport + (loading ? '-loading' : '-loaded')}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                {renderReportContent()}
              </motion.div>
            </AnimatePresence>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
