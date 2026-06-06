'use client'

import { useState, useEffect, useCallback } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { purchaseOrderService, type PurchaseOrderData, type POItem } from '@/lib/services/purchaseOrderService'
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
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import {
  ShoppingCart, Eye, MoreVertical, FileText, IndianRupee, Truck,
  CheckCircle, Clock, Package, XCircle, ChevronRight, Loader2,
  ArrowRight, Calendar, CreditCard, Building2,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

// ─── Status Badge Colors ───────────────────────────────────────────────────────
const poStatusColors: Record<string, string> = {
  draft: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
  issued: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  accepted: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  in_progress: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
  delivered: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  completed: 'bg-green-500/10 text-green-600 border-green-500/20',
  cancelled: 'bg-red-500/10 text-red-500 border-red-500/20',
}

// ─── Status Labels ─────────────────────────────────────────────────────────────
const statusLabel = (s: string) =>
  (s || 'draft').replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())

// ─── Status Flow ───────────────────────────────────────────────────────────────
const STATUS_FLOW = ['draft', 'issued', 'accepted', 'in_progress', 'delivered', 'completed']

const nextStatuses = (current: string): string[] => {
  if (current === 'cancelled') return []
  const idx = STATUS_FLOW.indexOf(current)
  if (idx === -1) return ['cancelled']
  if (current === 'completed') return ['cancelled']
  return [STATUS_FLOW[idx + 1], 'cancelled'].filter(Boolean)
}

// ─── Format helpers ────────────────────────────────────────────────────────────
const formatDate = (date?: string | null) =>
  date
    ? new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—'

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount)

// ─── Parse PO items safely ────────────────────────────────────────────────────
function parseItems(items: POItem[] | string | undefined): POItem[] {
  if (!items) return []
  try {
    const parsed = typeof items === 'string' ? JSON.parse(items) : items
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

// ─── Tab config ────────────────────────────────────────────────────────────────
const TABS = [
  { key: 'all', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'issued', label: 'Issued' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
]

// ═══════════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════════
export function PurchaseOrdersPage() {
  const { token, user } = useAppStore()
  const { toast } = useToast()

  // ── State ──────────────────────────────────────────────────────────────────
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderData[]>([])
  const [loading, setLoading] = useState(true)
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })

  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [activeTab, setActiveTab] = useState('all')

  const [detailOpen, setDetailOpen] = useState(false)
  const [selectedPO, setSelectedPO] = useState<PurchaseOrderData | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState(false)

  // ── Debounced search ───────────────────────────────────────────────────────
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput)
      setPagination(prev => ({ ...prev, page: 1 }))
    }, 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  // ── Fetch POs ──────────────────────────────────────────────────────────────
  const fetchPOs = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const result = await purchaseOrderService.getAll(token, {
        search: search || undefined,
        status: activeTab !== 'all' ? activeTab : undefined,
        page: pagination.page,
        limit: 20,
      })
      setPurchaseOrders(result.purchaseOrders)
      setPagination(result.pagination)
    } catch {
      toast({ title: 'Error', description: 'Failed to load purchase orders', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [token, search, activeTab, pagination.page, toast])

  useEffect(() => { fetchPOs() }, [fetchPOs])

  // ── Stats ──────────────────────────────────────────────────────────────────
  const draftCount = purchaseOrders.filter(po => po.status === 'draft').length
  const issuedCount = purchaseOrders.filter(po => po.status === 'issued' || po.status === 'accepted').length
  const completedCount = purchaseOrders.filter(po => po.status === 'completed').length
  const totalValue = purchaseOrders.reduce((sum, po) => sum + (po.totalPrice || 0), 0)

  // ── View detail ────────────────────────────────────────────────────────────
  const handleView = async (po: PurchaseOrderData) => {
    if (!token || !po.id) return
    setDetailLoading(true)
    setDetailOpen(true)
    try {
      const result = await purchaseOrderService.getById(token, po.id)
      setSelectedPO(result.purchaseOrder)
    } catch {
      toast({ title: 'Error', description: 'Failed to load PO details', variant: 'destructive' })
      setDetailOpen(false)
    } finally {
      setDetailLoading(false)
    }
  }

  // ── Status update ──────────────────────────────────────────────────────────
  const handleStatusUpdate = async (poId: string, newStatus: string) => {
    if (!token) return
    setUpdatingStatus(true)
    try {
      await purchaseOrderService.update(token, poId, { status: newStatus })
      toast({
        title: 'PO Updated',
        description: `Status changed to ${statusLabel(newStatus)}`,
      })
      // Refresh detail
      const result = await purchaseOrderService.getById(token, poId)
      setSelectedPO(result.purchaseOrder)
      // Refresh list
      fetchPOs()
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to update PO status',
        variant: 'destructive',
      })
    } finally {
      setUpdatingStatus(false)
    }
  }

  // ── Table columns ──────────────────────────────────────────────────────────
  const columns: Column<PurchaseOrderData>[] = [
    {
      key: 'poNumber',
      header: 'PO Number',
      render: (po) => (
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground font-mono">{po.poNumber || '—'}</p>
        </div>
      ),
    },
    {
      key: 'rfq',
      header: 'RFQ Title',
      className: 'hidden md:table-cell',
      render: (po) => (
        <div className="min-w-0 max-w-[200px]">
          <p className="text-sm text-foreground truncate">{po.rfq?.title || po.quotation?.rfq?.title || '—'}</p>
          <p className="text-xs text-muted-foreground truncate">{po.rfq?.category || po.quotation?.rfq?.category || ''}</p>
        </div>
      ),
    },
    {
      key: 'vendor',
      header: 'Vendor',
      render: (po) => (
        <div className="min-w-0 max-w-[160px]">
          <p className="text-sm font-medium text-foreground truncate">{po.vendor?.company || po.vendor?.name || '—'}</p>
          <p className="text-xs text-muted-foreground truncate">{po.vendor?.name && po.vendor?.company ? po.vendor.name : ''}</p>
        </div>
      ),
    },
    {
      key: 'totalPrice',
      header: 'Total Price',
      render: (po) => (
        <span className="text-sm font-semibold text-foreground">{formatCurrency(po.totalPrice || 0)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (po) => (
        <Badge className={cn('text-[11px] border', poStatusColors[po.status || 'draft'] || poStatusColors.draft)}>
          {statusLabel(po.status)}
        </Badge>
      ),
    },
    {
      key: 'paymentTerms',
      header: 'Payment Terms',
      className: 'hidden lg:table-cell',
      render: (po) => (
        <span className="text-sm text-muted-foreground">{po.paymentTerms || '—'}</span>
      ),
    },
    {
      key: 'deliveryDate',
      header: 'Delivery Date',
      className: 'hidden lg:table-cell',
      render: (po) => (
        <span className="text-sm text-muted-foreground">{formatDate(po.deliveryDate)}</span>
      ),
    },
  ]

  // ── Detail renderer ────────────────────────────────────────────────────────
  const renderDetail = () => {
    if (!selectedPO) return null

    const poItems = parseItems(selectedPO.items)
    const vendor = selectedPO.vendor as {
      id?: string; name?: string; company?: string; email?: string;
      phone?: string; address?: string; city?: string; state?: string;
      country?: string; rating?: number; paymentTerms?: string;
    } | undefined
    const rfq = selectedPO.rfq || selectedPO.quotation?.rfq
    const currentStatus = selectedPO.status || 'draft'
    const currentIdx = STATUS_FLOW.indexOf(currentStatus)
    const isCancelled = currentStatus === 'cancelled'
    const canChangeStatus = user?.role === 'admin' || user?.role === 'procurement_officer' || user?.role === 'manager'
    const availableNext = nextStatuses(currentStatus)

    return (
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-foreground font-mono">{selectedPO.poNumber || 'PO'}</h3>
            <p className="text-sm text-muted-foreground">
              {rfq?.title || '—'} &middot; Created {formatDate(selectedPO.createdAt)}
            </p>
          </div>
          <Badge className={cn('border text-xs', poStatusColors[currentStatus] || poStatusColors.draft)}>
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

        {/* Items Table */}
        {poItems.length > 0 && (
          <Card className="border-border">
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Package className="h-3.5 w-3.5" /> Order Items
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3 p-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-border">
                    <TableHead className="text-[11px] h-8">Item</TableHead>
                    <TableHead className="text-[11px] h-8 text-right">Qty</TableHead>
                    <TableHead className="text-[11px] h-8 text-right hidden sm:table-cell">Unit Price</TableHead>
                    <TableHead className="text-[11px] h-8 text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {poItems.map((item, i) => (
                    <TableRow key={i} className="border-border">
                      <TableCell className="text-xs py-2">
                        <p className="font-medium text-foreground">{item.name}</p>
                        {item.description && <p className="text-[10px] text-muted-foreground">{item.description}</p>}
                      </TableCell>
                      <TableCell className="text-xs py-2 text-right text-muted-foreground">
                        {item.quantity} {item.unit || ''}
                      </TableCell>
                      <TableCell className="text-xs py-2 text-right text-muted-foreground hidden sm:table-cell">
                        {formatCurrency(item.unitPrice || 0)}
                      </TableCell>
                      <TableCell className="text-xs py-2 text-right font-medium text-foreground">
                        {formatCurrency(item.totalPrice || 0)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Summary */}
        <Card className="border-border">
          <CardContent className="p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="text-foreground">{formatCurrency(selectedPO.totalPrice || 0)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Tax</span>
              <span className="text-muted-foreground">Included</span>
            </div>
            <Separator />
            <div className="flex justify-between text-sm font-bold">
              <span className="text-foreground">Total</span>
              <span className="text-foreground">{formatCurrency(selectedPO.totalPrice || 0)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Payment & Delivery */}
        <Card className="border-border">
          <CardHeader className="pb-2 pt-3 px-4">
            <CardTitle className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
              <CreditCard className="h-3.5 w-3.5" /> Payment &amp; Delivery
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[10px] text-muted-foreground">Payment Terms</p>
                <p className="text-sm text-foreground flex items-center gap-1">
                  <CreditCard className="h-3 w-3 text-muted-foreground" />
                  {selectedPO.paymentTerms || '—'}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">Delivery Date</p>
                <p className="text-sm text-foreground flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-muted-foreground" />
                  {formatDate(selectedPO.deliveryDate)}
                </p>
              </div>
              {selectedPO.approver && (
                <div className="col-span-2">
                  <p className="text-[10px] text-muted-foreground">Approved By</p>
                  <p className="text-sm text-foreground">{selectedPO.approver.name}</p>
                </div>
              )}
              {selectedPO.user && (
                <div className="col-span-2">
                  <p className="text-[10px] text-muted-foreground">Created By</p>
                  <p className="text-sm text-foreground">{selectedPO.user.name}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Status Timeline */}
        <Card className="border-border">
          <CardHeader className="pb-2 pt-3 px-4">
            <CardTitle className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" /> Status Timeline
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3">
            <div className="flex items-center gap-0 overflow-x-auto pb-1">
              {STATUS_FLOW.map((step, idx) => {
                const isPast = isCancelled ? false : idx <= currentIdx
                const isCurrent = isCancelled ? false : idx === currentIdx
                const isFuture = isCancelled ? true : idx > currentIdx
                return (
                  <div key={step} className="flex items-center shrink-0">
                    <div className="flex flex-col items-center gap-1">
                      <div
                        className={cn(
                          'w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold border-2 transition-colors',
                          isPast && !isCancelled && 'bg-green-600 border-green-600 text-white',
                          isCurrent && 'bg-green-600 border-green-600 text-white ring-2 ring-green-600/30',
                          isFuture && 'bg-muted border-border text-muted-foreground',
                          isCancelled && 'bg-muted border-border text-muted-foreground',
                        )}
                      >
                        {isPast && !isCancelled ? (
                          <CheckCircle className="h-3.5 w-3.5" />
                        ) : (
                          idx + 1
                        )}
                      </div>
                      <span
                        className={cn(
                          'text-[9px] font-medium leading-tight text-center max-w-[52px]',
                          isPast && !isCancelled && 'text-green-600',
                          isCurrent && 'text-green-600 font-bold',
                          isFuture && 'text-muted-foreground',
                          isCancelled && 'text-muted-foreground',
                        )}
                      >
                        {statusLabel(step)}
                      </span>
                    </div>
                    {idx < STATUS_FLOW.length - 1 && (
                      <div
                        className={cn(
                          'w-4 h-0.5 mx-0.5',
                          idx < currentIdx && !isCancelled ? 'bg-green-600' : 'bg-border',
                        )}
                      />
                    )}
                  </div>
                )
              })}
              {isCancelled && (
                <>
                  <div className="w-4 h-0.5 mx-0.5 bg-red-500" />
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <div className="w-7 h-7 rounded-full flex items-center justify-center bg-red-600 border-2 border-red-600 text-white text-[10px] font-bold">
                      <XCircle className="h-3.5 w-3.5" />
                    </div>
                    <span className="text-[9px] font-bold text-red-500 text-center">Cancelled</span>
                  </div>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        {canChangeStatus && availableNext.length > 0 && (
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
                      next !== 'cancelled' && 'bg-emerald-600 hover:bg-emerald-700',
                    )}
                    disabled={updatingStatus}
                    onClick={() => selectedPO.id && handleStatusUpdate(selectedPO.id, next)}
                  >
                    {updatingStatus ? (
                      <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    ) : next === 'cancelled' ? (
                      <XCircle className="h-4 w-4 mr-1" />
                    ) : next === 'issued' ? (
                      <ArrowRight className="h-4 w-4 mr-1" />
                    ) : next === 'delivered' ? (
                      <Truck className="h-4 w-4 mr-1" />
                    ) : next === 'completed' ? (
                      <CheckCircle className="h-4 w-4 mr-1" />
                    ) : (
                      <ArrowRight className="h-4 w-4 mr-1" />
                    )}
                    {next === 'cancelled' ? 'Cancel PO' : `Mark as ${statusLabel(next)}`}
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
          <h2 className="text-xl font-bold text-foreground">Purchase Orders</h2>
          <p className="text-sm text-muted-foreground">Manage and track purchase orders</p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={() => {
            toast({ title: 'Create PO', description: 'Purchase orders are created from the Quote Comparison page when a quotation is accepted.' })
          }}
        >
          <ShoppingCart className="h-4 w-4" /> Create PO
        </Button>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <StatsCard title="Total POs" value={pagination.total} icon={ShoppingCart} iconColor="text-violet-500" index={0} />
        <StatsCard title="Draft" value={draftCount} icon={FileText} iconColor="text-gray-400" index={1} />
        <StatsCard title="Issued / Active" value={issuedCount} icon={Clock} iconColor="text-blue-400" index={2} />
        <StatsCard title="Completed" value={completedCount} icon={CheckCircle} iconColor="text-green-500" index={3} />
        <StatsCard
          title="Total Value"
          value={formatCurrency(totalValue)}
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
      <DataTable<PurchaseOrderData>
        data={purchaseOrders}
        columns={columns}
        loading={loading}
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder="Search by PO number or RFQ title..."
        pagination={pagination}
        onPageChange={(page) => setPagination(prev => ({ ...prev, page }))}
        onRowClick={handleView}
        emptyMessage="No purchase orders found. POs are created when quotations are accepted from the comparison page."
        actions={(po) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleView(po)}>
                <Eye className="h-4 w-4 mr-2" /> View Details
              </DropdownMenuItem>
              {(user?.role === 'admin' || user?.role === 'procurement_officer' || user?.role === 'manager') && (
                <>
                  <DropdownMenuSeparator />
                  {nextStatuses(po.status || 'draft').map(next => (
                    <DropdownMenuItem
                      key={next}
                      onClick={() => po.id && handleStatusUpdate(po.id, next)}
                      className={cn(next === 'cancelled' && 'text-destructive focus:text-destructive')}
                    >
                      {next === 'cancelled' ? (
                        <XCircle className="h-4 w-4 mr-2" />
                      ) : (
                        <ArrowRight className="h-4 w-4 mr-2" />
                      )}
                      {next === 'cancelled' ? 'Cancel PO' : `Mark as ${statusLabel(next)}`}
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
              <ShoppingCart className="h-5 w-5 text-primary" />
              Purchase Order Details
            </SheetTitle>
            <SheetDescription>View and manage purchase order information</SheetDescription>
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
    </div>
  )
}
