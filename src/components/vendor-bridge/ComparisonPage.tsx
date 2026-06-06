'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { rfqService, type RFQData } from '@/lib/services/rfqService'
import { purchaseOrderService } from '@/lib/services/purchaseOrderService'
import { type QuotationItem } from '@/lib/services/quotationService'
import { StatsCard } from './StatsCard'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  GitCompareArrows,
  Trophy,
  TrendingDown,
  ShoppingCart,
  CheckCircle,
  Clock,
  Star,
  ArrowRight,
  Loader2,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { motion } from 'framer-motion'

// ---- Types ----

interface QuotationWithVendor {
  id: string
  rfqId: string
  vendorId: string
  items: string | QuotationItem[]
  totalPrice: number
  deliveryDays?: number | null
  validUntil?: string | null
  terms?: string | null
  notes?: string | null
  status: string
  vendor?: {
    id: string
    name: string
    company: string
    rating?: number
  }
}

interface ComparisonItem {
  name: string
  quantity: number
  unit: string
  prices: Record<string, { unitPrice: number; totalPrice: number }>
  lowestVendorId: string
}

interface VendorSummary {
  vendorId: string
  vendorName: string
  company: string
  rating: number
  deliveryDays: number | null
  total: number
  isBestValue: boolean
  quotationId: string
}

// ---- Helper: Parse quotation items ----

function parseQuotationItems(items: string | QuotationItem[] | undefined): QuotationItem[] {
  if (!items) return []
  try {
    const parsed = typeof items === 'string' ? JSON.parse(items) : items
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

// ---- Component ----

export function ComparisonPage() {
  const { token } = useAppStore()
  const { toast } = useToast()

  // RFQ list state
  const [rfqs, setRfqs] = useState<RFQData[]>([])
  const [rfqsLoading, setRfqsLoading] = useState(true)

  // Selected RFQ state
  const [selectedRfqId, setSelectedRfqId] = useState<string>('')
  const [rfqDetail, setRfqDetail] = useState<RFQData | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  // PO generation state
  const [poDialogOpen, setPoDialogOpen] = useState(false)
  const [poVendor, setPoVendor] = useState<VendorSummary | null>(null)
  const [poPaymentTerms, setPoPaymentTerms] = useState('Net 30')
  const [poDeliveryDate, setPoDeliveryDate] = useState('')
  const [poNotes, setPoNotes] = useState('')
  const [poCreating, setPoCreating] = useState(false)
  const [poSuccess, setPoSuccess] = useState(false)

  // Error state
  const [error, setError] = useState<string | null>(null)

  // ---- Fetch RFQs with quotations ----
  const fetchRfqs = useCallback(async () => {
    if (!token) return
    setRfqsLoading(true)
    setError(null)
    try {
      // Fetch all RFQs (no status filter) and filter client-side
      const result = await rfqService.getAll(token, { limit: 50 })
      const rfqList = result.rfqs || result.data || []
      // Filter to RFQs that have submitted (non-pending) quotations
      const withQuotes = (rfqList as RFQData[]).filter((rfq: RFQData) => {
        const quotes = (rfq.quotations as { status: string }[] | undefined) || []
        const submittedQuotes = quotes.filter(q => q.status !== 'pending')
        return submittedQuotes.length > 0
      })
      setRfqs(withQuotes)
    } catch (err) {
      console.error('Failed to fetch RFQs:', err)
      setError('Failed to load RFQs. Please try again.')
    } finally {
      setRfqsLoading(false)
    }
  }, [token])

  useEffect(() => {
    fetchRfqs()
  }, [fetchRfqs])

  // ---- Fetch RFQ detail when selected ----
  useEffect(() => {
    if (!token || !selectedRfqId) {
      setRfqDetail(null)
      return
    }

    const fetchDetail = async () => {
      setDetailLoading(true)
      setError(null)
      try {
        const result = await rfqService.getById(token, selectedRfqId)
        setRfqDetail(result.rfq)
      } catch (err) {
        console.error('Failed to fetch RFQ detail:', err)
        setError('Failed to load RFQ details. Please try again.')
        setRfqDetail(null)
      } finally {
        setDetailLoading(false)
      }
    }

    fetchDetail()
  }, [token, selectedRfqId])

  // ---- Build comparison data ----
  const { comparisonItems, vendorSummaries, vendorColumns } = useMemo(() => {
    if (!rfqDetail || !rfqDetail.quotations || (rfqDetail.quotations as unknown[]).length === 0) {
      return { comparisonItems: [] as ComparisonItem[], vendorSummaries: [] as VendorSummary[], vendorColumns: [] as VendorSummary[] }
    }

    const quotations = rfqDetail.quotations as QuotationWithVendor[]

    // Build vendor columns
    const vendors: VendorSummary[] = quotations.map((q) => ({
      vendorId: q.vendorId,
      vendorName: q.vendor?.name || 'Unknown',
      company: q.vendor?.company || '',
      rating: q.vendor?.rating || 0,
      deliveryDays: q.deliveryDays ?? null,
      total: q.totalPrice || 0,
      isBestValue: false,
      quotationId: q.id,
    }))

    // Build item-name-indexed map of prices per vendor
    const itemMap = new Map<string, ComparisonItem>()

    quotations.forEach((q) => {
      const items = parseQuotationItems(q.items)
      items.forEach((item) => {
        const key = item.name.toLowerCase().trim()
        if (!itemMap.has(key)) {
          itemMap.set(key, {
            name: item.name,
            quantity: item.quantity,
            unit: item.unit || 'pcs',
            prices: {},
            lowestVendorId: '',
          })
        }
        const entry = itemMap.get(key)!
        entry.prices[q.vendorId] = {
          unitPrice: item.unitPrice || 0,
          totalPrice: item.totalPrice || 0,
        }
      })
    })

    // Determine lowest vendor per item
    const items = Array.from(itemMap.values())
    items.forEach((item) => {
      const vendorIds = Object.keys(item.prices)
      if (vendorIds.length === 0) return
      let lowestId = vendorIds[0]
      let lowestPrice = item.prices[vendorIds[0]].unitPrice
      vendorIds.forEach((vid) => {
        if (item.prices[vid].unitPrice < lowestPrice) {
          lowestPrice = item.prices[vid].unitPrice
          lowestId = vid
        }
      })
      item.lowestVendorId = lowestId
    })

    // Determine best value vendor (lowest total)
    if (vendors.length > 0) {
      const minTotal = Math.min(...vendors.map((v) => v.total))
      vendors.forEach((v) => {
        v.isBestValue = v.total === minTotal
      })
    }

    return {
      comparisonItems: items,
      vendorSummaries: vendors,
      vendorColumns: vendors,
    }
  }, [rfqDetail])

  // ---- Stats ----
  const stats = useMemo(() => {
    const totalRfqsWithQuotes = rfqs.length

    // Average savings: difference between highest and lowest vendor total, averaged across selected RFQ
    let avgSavings = 0
    if (vendorSummaries.length >= 2) {
      const totals = vendorSummaries.map((v) => v.total)
      const maxTotal = Math.max(...totals)
      const minTotal = Math.min(...totals)
      avgSavings = maxTotal - minTotal
    }

    const bestValueVendor = vendorSummaries.find((v) => v.isBestValue)

    return {
      totalRfqsWithQuotes,
      avgSavings,
      bestValueVendor,
    }
  }, [rfqs, vendorSummaries])

  // ---- Generate PO ----
  const handleOpenPODialog = (vendor: VendorSummary) => {
    setPoVendor(vendor)
    setPoPaymentTerms('Net 30')
    setPoDeliveryDate('')
    setPoNotes('')
    setPoSuccess(false)
    setPoDialogOpen(true)
  }

  const handleGeneratePO = async () => {
    if (!token || !poVendor || !rfqDetail) return
    setPoCreating(true)
    try {
      // Find the quotation for this vendor
      const quotation = (rfqDetail.quotations as QuotationWithVendor[]).find(
        (q) => q.vendorId === poVendor.vendorId
      )
      if (!quotation) {
        throw new Error('Quotation not found for this vendor')
      }

      const poData = {
        quotationId: quotation.id,
        rfqId: rfqDetail.id!,
        vendorId: poVendor.vendorId,
        items: quotation.items,
        totalPrice: quotation.totalPrice,
        paymentTerms: poPaymentTerms,
        deliveryDate: poDeliveryDate || undefined,
        status: 'draft',
      }

      await purchaseOrderService.create(token, poData)
      setPoSuccess(true)
      toast({
        title: 'Purchase Order Created',
        description: `PO generated for ${poVendor.company}`,
      })
    } catch (err) {
      console.error('Failed to create PO:', err)
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to create purchase order',
        variant: 'destructive',
      })
    } finally {
      setPoCreating(false)
    }
  }

  // ---- Format currency ----
  const formatCurrency = (amount: number) => {
    return `₹${amount.toLocaleString('en-IN')}`
  }

  // ---- Render star rating ----
  const renderStars = (rating: number) => {
    const full = Math.floor(rating)
    const partial = rating % 1 >= 0.5
    const stars = []
    for (let i = 0; i < full; i++) stars.push(<Star key={i} className="h-3 w-3 fill-amber-500 text-amber-500" />)
    if (partial) stars.push(<Star key="half" className="h-3 w-3 fill-amber-500/50 text-amber-500" />)
    for (let i = stars.length; i < 5; i++) stars.push(<Star key={`e${i}`} className="h-3 w-3 text-muted-foreground/30" />)
    return <div className="flex items-center gap-0.5">{stars}</div>
  }

  // ---- Skeleton ----
  const renderSkeleton = () => (
    <div className="space-y-6 p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-52 bg-muted animate-pulse rounded" />
          <div className="h-4 w-72 bg-muted animate-pulse rounded" />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[88px] bg-muted animate-pulse rounded-xl" />
        ))}
      </div>
      <div className="h-10 w-64 bg-muted animate-pulse rounded" />
      <div className="h-64 bg-muted animate-pulse rounded-xl" />
    </div>
  )

  if (rfqsLoading) return renderSkeleton()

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
            <GitCompareArrows className="h-5 w-5 text-primary" />
            Quote Comparison
          </h2>
          <p className="text-sm text-muted-foreground">
            Compare vendor quotations side-by-side and generate purchase orders
          </p>
        </div>
      </motion.div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatsCard
          title="RFQs with Quotes"
          value={stats.totalRfqsWithQuotes}
          icon={GitCompareArrows}
          iconColor="text-primary"
          index={0}
        />
        <StatsCard
          title="Potential Savings"
          value={stats.avgSavings > 0 ? formatCurrency(stats.avgSavings) : '-'}
          change={stats.avgSavings > 0 ? 'vs highest quote' : undefined}
          changeType={stats.avgSavings > 0 ? 'positive' : 'neutral'}
          icon={TrendingDown}
          iconColor="text-emerald-500"
          index={1}
        />
        <StatsCard
          title="Best Value Vendor"
          value={stats.bestValueVendor?.company || '-'}
          change={stats.bestValueVendor ? `${stats.bestValueVendor.vendorName} · ${formatCurrency(stats.bestValueVendor.total)}` : undefined}
          changeType="positive"
          icon={Trophy}
          iconColor="text-amber-500"
          index={2}
        />
      </div>

      {/* Error */}
      {error && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="p-4">
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" size="sm" className="mt-2" onClick={fetchRfqs}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* RFQ Selector */}
      <Card className="border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Select RFQ to Compare</CardTitle>
          <CardDescription className="text-sm">
            Choose an RFQ that has received quotations from vendors
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Select
            value={selectedRfqId}
            onValueChange={setSelectedRfqId}
          >
            <SelectTrigger className="w-full sm:w-[400px]">
              <SelectValue placeholder="Select an RFQ..." />
            </SelectTrigger>
            <SelectContent>
              {rfqs.length === 0 ? (
                <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                  No RFQs with quotations found
                </div>
              ) : (
                rfqs.map((rfq) => (
                  <SelectItem key={rfq.id} value={rfq.id!}>
                    <span className="truncate">{rfq.title}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      ({(rfq.quotations as unknown[])?.length || 0} quotes)
                    </span>
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Loading detail */}
      {detailLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="ml-3 text-muted-foreground">Loading quotations...</span>
        </div>
      )}

      {/* No selection state */}
      {!selectedRfqId && !detailLoading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-16"
        >
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
            <GitCompareArrows className="h-8 w-8 text-primary" />
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-1">Select an RFQ</h3>
          <p className="text-sm text-muted-foreground text-center max-w-md">
            Choose an RFQ from the dropdown above to compare vendor quotations side-by-side and find the best value.
          </p>
        </motion.div>
      )}

      {/* Comparison Table */}
      {selectedRfqId && !detailLoading && rfqDetail && comparisonItems.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="space-y-4"
        >
          {/* RFQ Info */}
          <Card className="border-border">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-semibold text-foreground">{rfqDetail.title}</h3>
                  {rfqDetail.description && (
                    <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">{rfqDetail.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {rfqDetail.category && (
                    <Badge variant="outline" className="text-xs border-border">
                      {rfqDetail.category}
                    </Badge>
                  )}
                  {rfqDetail.budget && (
                    <Badge variant="outline" className="text-xs border-border">
                      Budget: {formatCurrency(rfqDetail.budget)}
                    </Badge>
                  )}
                  <Badge variant="outline" className="text-xs border-border capitalize">
                    {rfqDetail.status?.replace('_', ' ')}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Vendor Info Badges */}
          <div className="flex flex-wrap gap-3">
            {vendorColumns.map((vendor) => (
              <Card
                key={vendor.vendorId}
                className={`border-border flex-1 min-w-[200px] ${vendor.isBestValue ? 'ring-2 ring-emerald-500/40' : ''}`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground truncate">{vendor.vendorName}</p>
                      <p className="text-xs text-muted-foreground truncate">{vendor.company}</p>
                    </div>
                    {vendor.isBestValue && (
                      <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-[10px] ml-2 shrink-0">
                        <Trophy className="h-3 w-3 mr-1" /> Best Value
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    {renderStars(vendor.rating)}
                    <span className="text-xs text-muted-foreground">{vendor.rating.toFixed(1)}</span>
                  </div>
                  <div className="flex items-center gap-3 mt-2">
                    {vendor.deliveryDays !== null && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {vendor.deliveryDays} days
                      </div>
                    )}
                    <div className="text-xs text-muted-foreground">
                      Total: <span className="font-semibold text-foreground">{formatCurrency(vendor.total)}</span>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    className="w-full mt-3 bg-primary hover:bg-primary/90"
                    onClick={() => handleOpenPODialog(vendor)}
                  >
                    <ShoppingCart className="h-3.5 w-3.5 mr-1.5" />
                    Generate PO
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Comparison Table */}
          <Card className="border-border overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <GitCompareArrows className="h-4 w-4 text-primary" />
                Price Comparison
              </CardTitle>
              <CardDescription className="text-sm">
                Green highlighted cells indicate the lowest price for each item
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="w-full">
                <div className="min-w-[600px]">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-[240px] sticky left-0 bg-card z-10 border-r border-border">
                          Item
                        </TableHead>
                        <TableHead className="w-[80px] text-center">Qty</TableHead>
                        {vendorColumns.map((vendor) => (
                          <TableHead key={vendor.vendorId} className="text-center min-w-[140px]">
                            <div className="flex flex-col items-center gap-0.5">
                              <span className="truncate max-w-[120px]">{vendor.company}</span>
                              <span className="text-[10px] text-muted-foreground font-normal">
                                {formatCurrency(vendor.total)}
                              </span>
                            </div>
                          </TableHead>
                        ))}
                        <TableHead className="text-center min-w-[120px]">
                          <span className="flex items-center justify-center gap-1">
                            <TrendingDown className="h-3 w-3 text-emerald-500" />
                            Lowest
                          </span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {comparisonItems.map((item, idx) => {
                        const lowestPrice = Math.min(
                          ...Object.values(item.prices).map((p) => p.unitPrice)
                        )
                        return (
                          <TableRow key={idx} className="hover:bg-muted/50">
                            <TableCell className="font-medium text-foreground sticky left-0 bg-card z-10 border-r border-border">
                              <div>
                                <p className="text-sm">{item.name}</p>
                              </div>
                            </TableCell>
                            <TableCell className="text-center text-sm text-muted-foreground">
                              {item.quantity} {item.unit}
                            </TableCell>
                            {vendorColumns.map((vendor) => {
                              const priceData = item.prices[vendor.vendorId]
                              const isLowest = priceData && priceData.unitPrice === lowestPrice
                              return (
                                <TableCell
                                  key={vendor.vendorId}
                                  className={`text-center text-sm ${
                                    isLowest
                                      ? 'bg-emerald-500/10 text-emerald-500 font-semibold'
                                      : priceData
                                      ? 'text-foreground'
                                      : 'text-muted-foreground/50'
                                  }`}
                                >
                                  {priceData ? (
                                    <div className="flex flex-col items-center">
                                      <span>{formatCurrency(priceData.unitPrice)}</span>
                                      {isLowest && (
                                        <CheckCircle className="h-3 w-3 mt-0.5 text-emerald-500" />
                                      )}
                                    </div>
                                  ) : (
                                    <span>-</span>
                                  )}
                                </TableCell>
                              )
                            })}
                            <TableCell className="text-center text-sm font-semibold text-emerald-500">
                              {formatCurrency(lowestPrice)}
                            </TableCell>
                          </TableRow>
                        )
                      })}

                      {/* Total Row */}
                      <TableRow className="border-t-2 border-border bg-muted/30 hover:bg-muted/30">
                        <TableCell className="font-bold text-foreground sticky left-0 bg-muted/30 z-10 border-r border-border">
                          Total
                        </TableCell>
                        <TableCell className="text-center text-sm text-muted-foreground">-</TableCell>
                        {vendorColumns.map((vendor) => (
                          <TableCell
                            key={vendor.vendorId}
                            className={`text-center font-bold ${
                              vendor.isBestValue
                                ? 'bg-emerald-500/10 text-emerald-500'
                                : 'text-foreground'
                            }`}
                          >
                            <div className="flex flex-col items-center gap-0.5">
                              <span>{formatCurrency(vendor.total)}</span>
                              {vendor.isBestValue && (
                                <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-[9px] px-1.5 py-0">
                                  <Trophy className="h-2.5 w-2.5 mr-0.5" /> Best
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                        ))}
                        <TableCell className="text-center font-bold text-emerald-500">
                          {formatCurrency(Math.min(...vendorSummaries.map((v) => v.total)))}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Savings breakdown */}
          {vendorSummaries.length >= 2 && stats.avgSavings > 0 && (
            <Card className="border-border">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-emerald-500/10">
                    <TrendingDown className="h-5 w-5 text-emerald-500" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">Potential Savings</p>
                    <p className="text-xs text-muted-foreground">
                      By choosing the best value vendor over the highest quote, you can save{' '}
                      <span className="text-emerald-500 font-semibold">{formatCurrency(stats.avgSavings)}</span>{' '}
                      ({((stats.avgSavings / Math.max(...vendorSummaries.map((v) => v.total))) * 100).toFixed(1)}%)
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </motion.div>
      )}

      {/* Selected RFQ but no quotations */}
      {selectedRfqId && !detailLoading && rfqDetail && comparisonItems.length === 0 && (
        <Card className="border-border">
          <CardContent className="p-8">
            <div className="flex flex-col items-center justify-center text-center">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center mb-3">
                <Clock className="h-6 w-6 text-amber-500" />
              </div>
              <h3 className="text-base font-semibold text-foreground mb-1">No Comparable Quotations</h3>
              <p className="text-sm text-muted-foreground max-w-md">
                This RFQ doesn&apos;t have enough quotation data to build a comparison. Ask vendors to submit their quotations.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* PO Generation Dialog */}
      <Dialog open={poDialogOpen} onOpenChange={setPoDialogOpen}>
        <DialogContent className="sm:max-w-[480px]">
          {poSuccess ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-emerald-500" />
                  Purchase Order Created
                </DialogTitle>
                <DialogDescription>
                  The purchase order has been successfully generated.
                </DialogDescription>
              </DialogHeader>
              <div className="py-4 space-y-3">
                <Card className="border-border">
                  <CardContent className="p-4">
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Vendor</span>
                        <span className="font-medium text-foreground">{poVendor?.company}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">RFQ</span>
                        <span className="font-medium text-foreground">{rfqDetail?.title}</span>
                      </div>
                      <Separator className="bg-border" />
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Total Amount</span>
                        <span className="font-bold text-foreground">{formatCurrency(poVendor?.total || 0)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
              <DialogFooter>
                <Button onClick={() => setPoDialogOpen(false)} className="bg-primary hover:bg-primary/90">
                  Done
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5 text-primary" />
                  Generate Purchase Order
                </DialogTitle>
                <DialogDescription>
                  Create a purchase order from the selected vendor&apos;s quotation
                </DialogDescription>
              </DialogHeader>
              <div className="py-2 space-y-4">
                {/* Vendor summary */}
                {poVendor && (
                  <Card className="border-border">
                    <CardContent className="p-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">
                          {poVendor.company.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-foreground truncate">{poVendor.vendorName}</p>
                          <p className="text-xs text-muted-foreground">{poVendor.company}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold text-foreground">{formatCurrency(poVendor.total)}</p>
                          {poVendor.deliveryDays !== null && (
                            <p className="text-xs text-muted-foreground">{poVendor.deliveryDays} days</p>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="po-payment-terms" className="text-sm">Payment Terms</Label>
                    <Select value={poPaymentTerms} onValueChange={setPoPaymentTerms}>
                      <SelectTrigger id="po-payment-terms">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Net 15">Net 15</SelectItem>
                        <SelectItem value="Net 30">Net 30</SelectItem>
                        <SelectItem value="Net 45">Net 45</SelectItem>
                        <SelectItem value="Net 60">Net 60</SelectItem>
                        <SelectItem value="Immediate">Immediate</SelectItem>
                        <SelectItem value="On Delivery">On Delivery</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="po-delivery-date" className="text-sm">Expected Delivery Date</Label>
                    <Input
                      id="po-delivery-date"
                      type="date"
                      value={poDeliveryDate}
                      onChange={(e) => setPoDeliveryDate(e.target.value)}
                      className="h-9"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="po-notes" className="text-sm">Notes</Label>
                    <Textarea
                      id="po-notes"
                      value={poNotes}
                      onChange={(e) => setPoNotes(e.target.value)}
                      placeholder="Any additional notes for this PO..."
                      className="resize-none"
                      rows={3}
                    />
                  </div>
                </div>
              </div>
              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setPoDialogOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleGeneratePO}
                  disabled={poCreating}
                  className="bg-primary hover:bg-primary/90"
                >
                  {poCreating ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <ArrowRight className="h-4 w-4 mr-1.5" />
                      Generate PO
                    </>
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
