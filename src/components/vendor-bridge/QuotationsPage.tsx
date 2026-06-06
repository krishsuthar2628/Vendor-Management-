'use client'

import { useState, useEffect, useCallback } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { quotationService, type QuotationData, type QuotationItem } from '@/lib/services/quotationService'
import { DataTable, type Column } from './DataTable'
import { StatsCard } from './StatsCard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Separator } from '@/components/ui/separator'
import {
  Search, Filter, Receipt, Send, CheckCircle2, Clock,
  XCircle, DollarSign, Calendar, FileText,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { motion } from 'framer-motion'

const quoteStatusColors: Record<string, string> = {
  pending: 'bg-gray-500/10 text-gray-500 border-gray-500/20',
  submitted: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  under_review: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
  accepted: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  rejected: 'bg-red-500/10 text-red-500 border-red-500/20',
  withdrawn: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
}

export function QuotationsPage() {
  const { token, user } = useAppStore()
  const { toast } = useToast()

  const [quotations, setQuotations] = useState<QuotationData[]>([])
  const [loading, setLoading] = useState(true)
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })

  const [statusFilter, setStatusFilter] = useState('all')
  const [rfqFilter, setRfqFilter] = useState('')

  const [selectedQuote, setSelectedQuote] = useState<QuotationData | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  const fetchQuotations = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const result = await quotationService.getAll(token, {
        status: statusFilter !== 'all' ? statusFilter : undefined,
        rfqId: rfqFilter || undefined,
        page: pagination.page,
        limit: 20,
      })
      setQuotations(result.quotations)
      setPagination(result.pagination)
    } catch {
      toast({ title: 'Error', description: 'Failed to load quotations', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [token, statusFilter, rfqFilter, pagination.page, toast])

  useEffect(() => { fetchQuotations() }, [fetchQuotations])

  // Stats
  const submittedCount = quotations.filter(q => q.status === 'submitted').length
  const acceptedCount = quotations.filter(q => q.status === 'accepted').length
  const totalValue = quotations.reduce((sum, q) => sum + (q.totalPrice || 0), 0)

  // View detail
  const handleView = async (quote: QuotationData) => {
    if (!token) return
    try {
      const result = await quotationService.getById(token, quote.id!)
      setSelectedQuote(result.quotation)
      setDetailOpen(true)
    } catch {
      toast({ title: 'Error', description: 'Failed to load quotation details', variant: 'destructive' })
    }
  }

  // Update quotation status
  const handleStatusUpdate = async (quoteId: string, status: string) => {
    if (!token) return
    try {
      await quotationService.update(token, quoteId, { status })
      toast({ title: 'Quotation Updated', description: `Status changed to ${status.replace('_', ' ')}` })
      setDetailOpen(false)
      fetchQuotations()
    } catch (error) {
      toast({ title: 'Error', description: error instanceof Error ? error.message : 'Failed to update', variant: 'destructive' })
    }
  }

  const columns: Column<QuotationData>[] = [
    {
      key: 'rfq',
      header: 'RFQ',
      render: (quote) => (
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{quote.rfq?.title || 'Unknown RFQ'}</p>
          <p className="text-xs text-muted-foreground">{quote.rfq?.category || ''}</p>
        </div>
      ),
    },
    {
      key: 'vendor',
      header: 'Vendor',
      render: (quote) => (
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{quote.vendor?.name || 'Unknown'}</p>
          <p className="text-xs text-muted-foreground">{quote.vendor?.company || ''}</p>
        </div>
      ),
    },
    {
      key: 'totalPrice',
      header: 'Amount',
      render: (quote) => (
        <span className="text-sm font-semibold text-foreground">₹{(quote.totalPrice || 0).toLocaleString('en-IN')}</span>
      ),
    },
    {
      key: 'deliveryDays',
      header: 'Delivery',
      className: 'hidden md:table-cell',
      render: (quote) => (
        <span className="text-sm text-muted-foreground">{quote.deliveryDays ? `${quote.deliveryDays} days` : '-'}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (quote) => (
        <Badge className={`text-[11px] border ${quoteStatusColors[quote.status || 'submitted'] || quoteStatusColors.submitted}`}>
          {(quote.status || 'submitted').replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
        </Badge>
      ),
    },
  ]

  // Detail view for the sheet
  const renderDetail = () => {
    if (!selectedQuote) return null
    const qItems: QuotationItem[] = (() => {
      try {
        const parsed = typeof selectedQuote.items === 'string' ? JSON.parse(selectedQuote.items) : selectedQuote.items
        return Array.isArray(parsed) ? parsed : []
      } catch { return [] }
    })()
    const vendor = selectedQuote.vendor as { name: string; company: string; rating?: number; email?: string; phone?: string } | undefined

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm font-semibold">
            {vendor?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'V'}
          </div>
          <div>
            <p className="font-semibold text-foreground">{vendor?.name || 'Unknown Vendor'}</p>
            <p className="text-xs text-muted-foreground">{vendor?.company || ''}</p>
          </div>
          <Badge className={`ml-auto border ${quoteStatusColors[selectedQuote.status || 'submitted']}`}>
            {(selectedQuote.status || 'submitted').replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
          </Badge>
        </div>

        <Separator />

        <div className="grid grid-cols-2 gap-3">
          <Card className="border-border"><CardContent className="p-3 text-center">
            <DollarSign className="h-4 w-4 text-emerald-500 mx-auto mb-1" />
            <p className="text-lg font-bold">₹{(selectedQuote.totalPrice || 0).toLocaleString('en-IN')}</p>
            <p className="text-[10px] text-muted-foreground">Total Amount</p>
          </CardContent></Card>
          <Card className="border-border"><CardContent className="p-3 text-center">
            <Calendar className="h-4 w-4 text-amber-500 mx-auto mb-1" />
            <p className="text-lg font-bold">{selectedQuote.deliveryDays || '-'} {selectedQuote.deliveryDays ? 'days' : ''}</p>
            <p className="text-[10px] text-muted-foreground">Delivery Time</p>
          </CardContent></Card>
        </div>

        {/* Items */}
        {qItems.length > 0 && (
          <Card className="border-border">
            <CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm">Quoted Items</CardTitle></CardHeader>
            <CardContent className="px-4 pb-3 space-y-1.5">
              <div className="grid grid-cols-4 gap-1 text-[10px] font-medium text-muted-foreground pb-1 border-b border-border">
                <span className="col-span-2">Item</span><span>Qty</span><span className="text-right">Amount</span>
              </div>
              {qItems.map((item, i) => (
                <div key={i} className="grid grid-cols-4 gap-1 text-xs">
                  <span className="col-span-2 text-foreground">{item.name}</span>
                  <span className="text-muted-foreground">{item.quantity}</span>
                  <span className="text-right text-foreground">₹{(item.totalPrice || 0).toLocaleString('en-IN')}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {selectedQuote.terms && (
          <div><p className="text-xs font-medium text-muted-foreground mb-1">Terms</p><p className="text-sm text-foreground">{selectedQuote.terms}</p></div>
        )}
        {selectedQuote.notes && (
          <div><p className="text-xs font-medium text-muted-foreground mb-1">Notes</p><p className="text-sm text-muted-foreground">{selectedQuote.notes}</p></div>
        )}

        {/* Actions */}
        {(user?.role === 'admin' || user?.role === 'procurement_officer' || user?.role === 'manager') && selectedQuote.status === 'submitted' && (
          <>
            <Separator />
            <div className="flex gap-2">
              <Button size="sm" className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={() => handleStatusUpdate(selectedQuote.id!, 'accepted')}>
                <CheckCircle2 className="h-4 w-4 mr-1" /> Accept
              </Button>
              <Button size="sm" variant="outline" className="flex-1 text-destructive hover:text-destructive" onClick={() => handleStatusUpdate(selectedQuote.id!, 'rejected')}>
                <XCircle className="h-4 w-4 mr-1" /> Reject
              </Button>
            </div>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">Quotations</h2>
          <p className="text-sm text-muted-foreground">Review and manage vendor quotations</p>
        </div>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <StatsCard title="Total Quotations" value={pagination.total} icon={Receipt} iconColor="text-blue-500" index={0} />
        <StatsCard title="Submitted" value={submittedCount} icon={Send} iconColor="text-amber-500" index={1} />
        <StatsCard title="Accepted" value={acceptedCount} icon={CheckCircle2} iconColor="text-emerald-500" index={2} />
        <StatsCard title="Total Value" value={`₹${totalValue.toLocaleString('en-IN')}`} icon={DollarSign} iconColor="text-purple-500" index={3} />
      </div>

      {/* Filters */}
      <Card className="border-border">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-full sm:w-[160px]">
                <Filter className="h-4 w-4 mr-2 text-muted-foreground" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="submitted">Submitted</SelectItem>
                <SelectItem value="under_review">Under Review</SelectItem>
                <SelectItem value="accepted">Accepted</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="withdrawn">Withdrawn</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <DataTable<QuotationData>
        data={quotations}
        columns={columns}
        loading={loading}
        pagination={pagination}
        onPageChange={(page) => setPagination(prev => ({ ...prev, page }))}
        onRowClick={handleView}
        emptyMessage="No quotations found. Quotations will appear here when vendors respond to RFQs."
      />

      {/* Detail Sheet */}
      <Sheet open={detailOpen} onOpenChange={setDetailOpen}>
        <SheetContent className="sm:max-w-[480px] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Quotation Details</SheetTitle>
            <SheetDescription>Review the quotation submitted by the vendor</SheetDescription>
          </SheetHeader>
          <div className="mt-4">
            {renderDetail()}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
