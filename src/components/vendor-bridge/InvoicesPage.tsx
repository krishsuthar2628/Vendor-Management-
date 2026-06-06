'use client'

import { useState, useEffect, useCallback } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { invoiceService, type InvoiceData } from '@/lib/services/invoiceService'
import { purchaseOrderService, type PurchaseOrderData } from '@/lib/services/purchaseOrderService'
import { DataTable, type Column } from './DataTable'
import { StatsCard } from './StatsCard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from '@/components/ui/sheet'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import {
  FileText, Eye, MoreVertical, IndianRupee, Clock, CheckCircle,
  AlertTriangle, XCircle, Plus, Loader2, ArrowRight, Calendar,
  CreditCard, Building2, Receipt,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

// ─── Status Badge Colors ───────────────────────────────────────────────────────
const invoiceStatusColors: Record<string, string> = {
  pending: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
  approved: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  paid: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  overdue: 'bg-red-500/10 text-red-500 border-red-500/20',
  disputed: 'bg-orange-500/10 text-orange-500 border-orange-500/20',
  cancelled: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
}

// ─── Status Labels ─────────────────────────────────────────────────────────────
const statusLabel = (s: string) =>
  (s || 'pending').replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())

// ─── Tab config ────────────────────────────────────────────────────────────────
const TABS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'paid', label: 'Paid' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'disputed', label: 'Disputed' },
  { key: 'cancelled', label: 'Cancelled' },
]

// ─── Format helpers ────────────────────────────────────────────────────────────
const formatDate = (date?: string | null) =>
  date
    ? new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—'

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount)

// ─── Status Transitions ────────────────────────────────────────────────────────
const STATUS_TRANSITIONS: Record<string, string[]> = {
  pending: ['approved', 'overdue', 'disputed', 'cancelled'],
  approved: ['paid', 'overdue', 'disputed', 'cancelled'],
  paid: ['disputed'],
  overdue: ['paid', 'disputed', 'cancelled'],
  disputed: ['approved', 'cancelled'],
  cancelled: [],
}

const nextStatuses = (current: string): string[] => {
  return STATUS_TRANSITIONS[current] || []
}

// ═══════════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════════
export function InvoicesPage() {
  const { token, user } = useAppStore()
  const { toast } = useToast()

  // ── State ──────────────────────────────────────────────────────────────────
  const [invoices, setInvoices] = useState<InvoiceData[]>([])
  const [loading, setLoading] = useState(true)
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })

  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [activeTab, setActiveTab] = useState('all')

  const [detailOpen, setDetailOpen] = useState(false)
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceData | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState(false)

  // Create dialog state
  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [availablePOs, setAvailablePOs] = useState<PurchaseOrderData[]>([])
  const [formPOId, setFormPOId] = useState('')
  const [formAmount, setFormAmount] = useState('')
  const [formTax, setFormTax] = useState('')
  const [formDueDate, setFormDueDate] = useState('')
  const [formStatus, setFormStatus] = useState('pending')

  // ── Debounced search ───────────────────────────────────────────────────────
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput)
      setPagination(prev => ({ ...prev, page: 1 }))
    }, 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  // ── Fetch Invoices ─────────────────────────────────────────────────────────
  const fetchInvoices = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const result = await invoiceService.getAll(token, {
        search: search || undefined,
        status: activeTab !== 'all' ? activeTab : undefined,
        page: pagination.page,
        limit: 20,
      })
      setInvoices(result.invoices)
      setPagination(result.pagination)
    } catch {
      toast({ title: 'Error', description: 'Failed to load invoices', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [token, search, activeTab, pagination.page, toast])

  useEffect(() => { fetchInvoices() }, [fetchInvoices])

  // ── Stats ──────────────────────────────────────────────────────────────────
  const pendingCount = invoices.filter(inv => inv.status === 'pending').length
  const paidCount = invoices.filter(inv => inv.status === 'paid').length
  const overdueCount = invoices.filter(inv => inv.status === 'overdue').length
  const totalAmount = invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0)

  // ── View detail ────────────────────────────────────────────────────────────
  const handleView = async (invoice: InvoiceData) => {
    if (!token || !invoice.id) return
    setDetailLoading(true)
    setDetailOpen(true)
    try {
      const result = await invoiceService.getById(token, invoice.id)
      setSelectedInvoice(result.invoice)
    } catch {
      toast({ title: 'Error', description: 'Failed to load invoice details', variant: 'destructive' })
      setDetailOpen(false)
    } finally {
      setDetailLoading(false)
    }
  }

  // ── Status update ──────────────────────────────────────────────────────────
  const handleStatusUpdate = async (invoiceId: string, newStatus: string) => {
    if (!token) return
    setUpdatingStatus(true)
    try {
      await invoiceService.update(token, invoiceId, { status: newStatus })
      toast({
        title: 'Invoice Updated',
        description: `Status changed to ${statusLabel(newStatus)}`,
      })
      // Refresh detail
      const result = await invoiceService.getById(token, invoiceId)
      setSelectedInvoice(result.invoice)
      // Refresh list
      fetchInvoices()
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to update invoice status',
        variant: 'destructive',
      })
    } finally {
      setUpdatingStatus(false)
    }
  }

  // ── Fetch available POs for create dialog ──────────────────────────────────
  const fetchAvailablePOs = useCallback(async () => {
    if (!token) return
    try {
      const result = await purchaseOrderService.getAll(token, {
        status: 'issued',
        limit: 100,
      })
      setAvailablePOs(result.purchaseOrders || [])
    } catch {
      // Silently fail — POs are optional context
    }
  }, [token])

  const handleOpenCreate = () => {
    setFormPOId('')
    setFormAmount('')
    setFormTax('')
    setFormDueDate('')
    setFormStatus('pending')
    setCreateOpen(true)
    fetchAvailablePOs()
  }

  // ── Create invoice ─────────────────────────────────────────────────────────
  const handleCreate = async () => {
    if (!token || !formPOId || !formAmount) {
      toast({ title: 'Validation Error', description: 'Please select a PO and enter the amount', variant: 'destructive' })
      return
    }
    setCreating(true)
    try {
      const amount = parseFloat(formAmount)
      const tax = formTax ? parseFloat(formTax) : 0
      const totalAmount = amount + tax

      await invoiceService.create(token, {
        purchaseOrderId: formPOId,
        amount,
        tax,
        totalAmount,
        dueDate: formDueDate || undefined,
        status: formStatus,
      })
      toast({
        title: 'Invoice Created',
        description: 'The invoice has been created successfully',
      })
      setCreateOpen(false)
      fetchInvoices()
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to create invoice',
        variant: 'destructive',
      })
    } finally {
      setCreating(false)
    }
  }

  // ── Auto-calculate total ───────────────────────────────────────────────────
  const computedTotal = (() => {
    const amount = parseFloat(formAmount) || 0
    const tax = parseFloat(formTax) || 0
    return amount + tax
  })()

  // ── Role checks ────────────────────────────────────────────────────────────
  const canCreate = user?.role === 'admin' || user?.role === 'procurement_officer'
  const canChangeStatus = user?.role === 'admin' || user?.role === 'procurement_officer' || user?.role === 'manager'

  // ── Table columns ──────────────────────────────────────────────────────────
  const columns: Column<InvoiceData>[] = [
    {
      key: 'invoiceNumber',
      header: 'Invoice Number',
      render: (inv) => (
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground font-mono">{inv.invoiceNumber || '—'}</p>
        </div>
      ),
    },
    {
      key: 'purchaseOrder',
      header: 'PO Number',
      render: (inv) => (
        <span className="text-sm text-foreground font-mono">{inv.purchaseOrder?.poNumber || '—'}</span>
      ),
    },
    {
      key: 'vendor',
      header: 'Vendor',
      className: 'hidden md:table-cell',
      render: (inv) => (
        <div className="min-w-0 max-w-[160px]">
          <p className="text-sm font-medium text-foreground truncate">{inv.purchaseOrder?.vendor?.company || inv.purchaseOrder?.vendor?.name || '—'}</p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (inv) => (
        <span className="text-sm text-foreground">{formatCurrency(inv.amount || 0)}</span>
      ),
    },
    {
      key: 'tax',
      header: 'Tax',
      className: 'hidden lg:table-cell',
      render: (inv) => (
        <span className="text-sm text-muted-foreground">{formatCurrency(inv.tax || 0)}</span>
      ),
    },
    {
      key: 'totalAmount',
      header: 'Total',
      render: (inv) => (
        <span className="text-sm font-semibold text-foreground">{formatCurrency(inv.totalAmount || 0)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (inv) => (
        <Badge className={cn('text-[11px] border', invoiceStatusColors[inv.status || 'pending'] || invoiceStatusColors.pending)}>
          {statusLabel(inv.status || 'pending')}
        </Badge>
      ),
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      className: 'hidden lg:table-cell',
      render: (inv) => (
        <span className="text-sm text-muted-foreground">{formatDate(inv.dueDate)}</span>
      ),
    },
  ]

  // ── Detail renderer ────────────────────────────────────────────────────────
  const renderDetail = () => {
    if (!selectedInvoice) return null

    const vendor = selectedInvoice.purchaseOrder?.vendor as {
      id?: string; name?: string; company?: string; email?: string;
      phone?: string; address?: string; city?: string; state?: string;
      country?: string; rating?: number;
    } | undefined
    const currentStatus = selectedInvoice.status || 'pending'
    const isCancelled = currentStatus === 'cancelled'
    const availableNext = nextStatuses(currentStatus)

    return (
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-foreground font-mono">{selectedInvoice.invoiceNumber || 'Invoice'}</h3>
            <p className="text-sm text-muted-foreground">
              {selectedInvoice.purchaseOrder?.poNumber || '—'} &middot; Created {formatDate(selectedInvoice.createdAt)}
            </p>
          </div>
          <Badge className={cn('border text-xs', invoiceStatusColors[currentStatus] || invoiceStatusColors.pending)}>
            {statusLabel(currentStatus)}
          </Badge>
        </div>

        <Separator />

        {/* Vendor Info */}
        <Card className="border-border">
          <CardHeader className="pb-2 pt-3 px-4">
            <CardTitle className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5" /> Vendor Information
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3 space-y-1">
            <p className="text-sm font-semibold text-foreground">{vendor?.company || vendor?.name || '—'}</p>
            {vendor?.name && vendor?.company && <p className="text-xs text-muted-foreground">{vendor.name}</p>}
            {vendor?.email && <p className="text-xs text-muted-foreground">{vendor.email}</p>}
            {vendor?.phone && <p className="text-xs text-muted-foreground">{vendor.phone}</p>}
            {(vendor?.address || vendor?.city) && (
              <p className="text-xs text-muted-foreground">
                {[vendor.address, vendor.city, vendor.state, vendor.country].filter(Boolean).join(', ')}
              </p>
            )}
            {vendor?.rating != null && vendor.rating > 0 && (
              <p className="text-xs text-muted-foreground">Rating: {vendor.rating}/5</p>
            )}
          </CardContent>
        </Card>

        {/* Amount Breakdown */}
        <Card className="border-border">
          <CardHeader className="pb-2 pt-3 px-4">
            <CardTitle className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
              <IndianRupee className="h-3.5 w-3.5" /> Amount Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="text-foreground">{formatCurrency(selectedInvoice.amount || 0)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Tax</span>
              <span className="text-foreground">{formatCurrency(selectedInvoice.tax || 0)}</span>
            </div>
            <Separator />
            <div className="flex justify-between text-sm font-bold">
              <span className="text-foreground">Total</span>
              <span className="text-foreground">{formatCurrency(selectedInvoice.totalAmount || 0)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Payment Info */}
        <Card className="border-border">
          <CardHeader className="pb-2 pt-3 px-4">
            <CardTitle className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
              <CreditCard className="h-3.5 w-3.5" /> Payment Information
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[10px] text-muted-foreground">Due Date</p>
                <p className="text-sm text-foreground flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-muted-foreground" />
                  {formatDate(selectedInvoice.dueDate)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">Paid Date</p>
                <p className="text-sm text-foreground flex items-center gap-1">
                  <CheckCircle className="h-3 w-3 text-muted-foreground" />
                  {formatDate(selectedInvoice.paidDate)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">PO Payment Terms</p>
                <p className="text-sm text-foreground flex items-center gap-1">
                  <CreditCard className="h-3 w-3 text-muted-foreground" />
                  {selectedInvoice.purchaseOrder?.paymentTerms || '—'}
                </p>
              </div>
              {selectedInvoice.user && (
                <div>
                  <p className="text-[10px] text-muted-foreground">Created By</p>
                  <p className="text-sm text-foreground">{selectedInvoice.user.name}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        {canChangeStatus && !isCancelled && availableNext.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">Actions</p>
              <div className="flex flex-wrap gap-2">
                {availableNext.map(next => (
                  <Button
                    key={next}
                    size="sm"
                    variant={next === 'cancelled' ? 'outline' : 'default'}
                    className={cn(
                      next === 'cancelled' && 'text-destructive hover:text-destructive border-destructive/30',
                      next === 'overdue' && 'bg-red-600 hover:bg-red-700',
                      next === 'disputed' && 'bg-orange-600 hover:bg-orange-700',
                      next === 'approved' && 'bg-blue-600 hover:bg-blue-700',
                      next === 'paid' && 'bg-emerald-600 hover:bg-emerald-700',
                    )}
                    disabled={updatingStatus}
                    onClick={() => selectedInvoice.id && handleStatusUpdate(selectedInvoice.id, next)}
                  >
                    {updatingStatus ? (
                      <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    ) : next === 'cancelled' ? (
                      <XCircle className="h-4 w-4 mr-1" />
                    ) : next === 'approved' ? (
                      <CheckCircle className="h-4 w-4 mr-1" />
                    ) : next === 'paid' ? (
                      <IndianRupee className="h-4 w-4 mr-1" />
                    ) : next === 'overdue' ? (
                      <AlertTriangle className="h-4 w-4 mr-1" />
                    ) : next === 'disputed' ? (
                      <AlertTriangle className="h-4 w-4 mr-1" />
                    ) : (
                      <ArrowRight className="h-4 w-4 mr-1" />
                    )}
                    {next === 'cancelled' ? 'Cancel Invoice' : `Mark as ${statusLabel(next)}`}
                  </Button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    )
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
          <h2 className="text-xl font-bold text-foreground">Invoices</h2>
          <p className="text-sm text-muted-foreground">Manage and track invoices</p>
        </div>
        {canCreate && (
          <Button
            size="sm"
            className="gap-1.5"
            onClick={handleOpenCreate}
          >
            <Plus className="h-4 w-4" /> Create Invoice
          </Button>
        )}
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <StatsCard title="Total Invoices" value={pagination.total} icon={Receipt} iconColor="text-violet-500" index={0} />
        <StatsCard title="Pending" value={pendingCount} icon={Clock} iconColor="text-yellow-500" index={1} />
        <StatsCard title="Paid" value={paidCount} icon={CheckCircle} iconColor="text-emerald-500" index={2} />
        <StatsCard title="Overdue" value={overdueCount} icon={AlertTriangle} iconColor="text-red-500" index={3} />
        <StatsCard
          title="Total Amount"
          value={formatCurrency(totalAmount)}
          icon={IndianRupee}
          iconColor="text-amber-500"
          index={4}
        />
      </div>

      {/* Tab filters */}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {TABS.map(tab => (
          <Button
            key={tab.key}
            variant={activeTab === tab.key ? 'default' : 'ghost'}
            size="sm"
            className={cn(
              'shrink-0 text-xs h-8 px-3',
              activeTab === tab.key
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
            onClick={() => {
              setActiveTab(tab.key)
              setPagination(prev => ({ ...prev, page: 1 }))
            }}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {/* Data Table */}
      <DataTable<InvoiceData>
        data={invoices}
        columns={columns}
        loading={loading}
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder="Search by invoice number, PO number, or vendor..."
        pagination={pagination}
        onPageChange={(page) => setPagination(prev => ({ ...prev, page }))}
        onRowClick={handleView}
        emptyMessage="No invoices found. Create a new invoice to get started."
        actions={(inv) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleView(inv)}>
                <Eye className="h-4 w-4 mr-2" /> View Details
              </DropdownMenuItem>
              {canChangeStatus && nextStatuses(inv.status || 'pending').length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  {nextStatuses(inv.status || 'pending').map(next => (
                    <DropdownMenuItem
                      key={next}
                      onClick={() => inv.id && handleStatusUpdate(inv.id, next)}
                      className={cn(next === 'cancelled' && 'text-destructive focus:text-destructive')}
                    >
                      {next === 'cancelled' ? (
                        <XCircle className="h-4 w-4 mr-2" />
                      ) : next === 'approved' ? (
                        <CheckCircle className="h-4 w-4 mr-2" />
                      ) : next === 'paid' ? (
                        <IndianRupee className="h-4 w-4 mr-2" />
                      ) : next === 'overdue' ? (
                        <AlertTriangle className="h-4 w-4 mr-2" />
                      ) : next === 'disputed' ? (
                        <AlertTriangle className="h-4 w-4 mr-2" />
                      ) : (
                        <ArrowRight className="h-4 w-4 mr-2" />
                      )}
                      {next === 'cancelled' ? 'Cancel Invoice' : `Mark as ${statusLabel(next)}`}
                    </DropdownMenuItem>
                  ))}
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      {/* Detail Sheet */}
      <Sheet open={detailOpen} onOpenChange={setDetailOpen}>
        <SheetContent className="sm:max-w-[540px] overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-primary" />
              Invoice Details
            </SheetTitle>
            <SheetDescription>View and manage invoice information</SheetDescription>
          </SheetHeader>
          <div className="mt-4">
            {detailLoading ? (
              <div className="space-y-4 py-4">
                <div className="h-6 w-48 bg-muted rounded animate-pulse" />
                <div className="h-20 bg-muted rounded animate-pulse" />
                <div className="h-40 bg-muted rounded animate-pulse" />
                <div className="h-24 bg-muted rounded animate-pulse" />
              </div>
            ) : (
              renderDetail()
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Create Invoice Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Create Invoice
            </DialogTitle>
            <DialogDescription>Create a new invoice linked to a purchase order</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Select PO */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Purchase Order *</label>
              <Select value={formPOId} onValueChange={setFormPOId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select a purchase order" />
                </SelectTrigger>
                <SelectContent>
                  {availablePOs.length === 0 ? (
                    <SelectItem value="_none" disabled>No purchase orders available</SelectItem>
                  ) : (
                    availablePOs.map(po => (
                      <SelectItem key={po.id} value={po.id!}>
                        <span className="font-mono">{po.poNumber || '—'}</span>
                        {po.vendor?.company ? ` · ${po.vendor.company}` : ''}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* Amount */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Amount (INR) *</label>
              <Input
                type="number"
                placeholder="Enter amount"
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                min="0"
                step="0.01"
              />
            </div>

            {/* Tax */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Tax (INR)</label>
              <Input
                type="number"
                placeholder="Enter tax amount"
                value={formTax}
                onChange={(e) => setFormTax(e.target.value)}
                min="0"
                step="0.01"
              />
            </div>

            {/* Auto-calculated Total */}
            <div className="flex items-center justify-between rounded-md border border-border bg-muted/50 p-3">
              <span className="text-sm font-medium text-muted-foreground">Total Amount</span>
              <span className="text-sm font-bold text-foreground">{formatCurrency(computedTotal)}</span>
            </div>

            {/* Due Date */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Due Date</label>
              <Input
                type="date"
                value={formDueDate}
                onChange={(e) => setFormDueDate(e.target.value)}
              />
            </div>

            {/* Status */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Initial Status</label>
              <Select value={formStatus} onValueChange={setFormStatus}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={creating || !formPOId || !formAmount}>
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" /> Creating...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-1" /> Create Invoice
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
