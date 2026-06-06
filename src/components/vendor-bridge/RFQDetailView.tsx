'use client'

import { useState, useEffect, useCallback } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { rfqService, type RFQData, type RFQItem } from '@/lib/services/rfqService'
import { vendorService, type VendorData } from '@/lib/services/vendorService'
import { quotationService, type QuotationData, type QuotationItem } from '@/lib/services/quotationService'
import { StatsCard } from './StatsCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  ArrowLeft,
  Calendar,
  DollarSign,
  Tag,
  User,
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileText,
  Plus,
  Trash2,
  Loader2,
  Users,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { motion } from 'framer-motion'

interface RFQDetailViewProps {
  rfqId: string
  onBack: () => void
  onEdit: (rfq: RFQData) => void
  onNavigate: (view: string) => void
}

const statusConfig: Record<string, { color: string; icon: React.ReactNode }> = {
  draft: { color: 'bg-gray-500/10 text-gray-500 border-gray-500/20', icon: <FileText className="h-4 w-4" /> },
  published: { color: 'bg-blue-500/10 text-blue-500 border-blue-500/20', icon: <Send className="h-4 w-4" /> },
  in_review: { color: 'bg-amber-500/10 text-amber-500 border-amber-500/20', icon: <Clock className="h-4 w-4" /> },
  approved: { color: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20', icon: <CheckCircle2 className="h-4 w-4" /> },
  rejected: { color: 'bg-red-500/10 text-red-500 border-red-500/20', icon: <XCircle className="h-4 w-4" /> },
  cancelled: { color: 'bg-gray-500/10 text-gray-400 border-gray-500/20', icon: <AlertCircle className="h-4 w-4" /> },
}

export function RFQDetailView({ rfqId, onBack, onEdit, onNavigate }: RFQDetailViewProps) {
  const { token } = useAppStore()
  const { toast } = useToast()

  const [rfq, setRfq] = useState<RFQData | null>(null)
  const [loading, setLoading] = useState(true)
  const [vendors, setVendors] = useState<VendorData[]>([])

  // Assign vendor dialog
  const [assignOpen, setAssignOpen] = useState(false)
  const [selectedVendorIds, setSelectedVendorIds] = useState<string[]>([])
  const [assigning, setAssigning] = useState(false)

  // Submit quotation dialog
  const [quoteOpen, setQuoteOpen] = useState(false)
  const [quoteVendorId, setQuoteVendorId] = useState('')
  const [quoteItems, setQuoteItems] = useState<QuotationItem[]>([{ name: '', quantity: 1, unit: 'pcs', unitPrice: 0, totalPrice: 0 }])
  const [quoteDelivery, setQuoteDelivery] = useState('')
  const [quoteTerms, setQuoteTerms] = useState('')
  const [quoteNotes, setQuoteNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const fetchRFQ = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const result = await rfqService.getById(token, rfqId)
      setRfq(result.rfq)
    } catch {
      toast({ title: 'Error', description: 'Failed to load RFQ', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [token, rfqId, toast])

  const fetchVendors = useCallback(async () => {
    if (!token) return
    try {
      const result = await vendorService.getAll(token, { status: 'active', limit: 100 })
      setVendors(result.vendors)
    } catch {
      // Silent fail - vendors list is supplementary
    }
  }, [token])

  useEffect(() => {
    fetchRFQ()
  }, [fetchRFQ])

  useEffect(() => {
    fetchVendors()
  }, [fetchVendors])

  if (loading || !rfq) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  const parsedItems: RFQItem[] = (() => {
    try {
      const parsed = typeof rfq.items === 'string' ? JSON.parse(rfq.items) : rfq.items
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  })()

  const quotations = (rfq.quotations as QuotationData[]) || []
  const submittedQuotations = quotations.filter(q => q.status !== 'pending')
  const pendingQuotations = quotations.filter(q => q.status === 'pending')

  // Assign vendors
  const handleAssignVendors = async () => {
    if (!token || selectedVendorIds.length === 0) return
    setAssigning(true)
    try {
      await rfqService.assignVendors(token, rfqId, selectedVendorIds)
      toast({ title: 'Vendors Assigned', description: `${selectedVendorIds.length} vendor(s) assigned to this RFQ.` })
      setAssignOpen(false)
      setSelectedVendorIds([])
      fetchRFQ()
    } catch (error) {
      toast({ title: 'Error', description: error instanceof Error ? error.message : 'Failed to assign vendors', variant: 'destructive' })
    } finally {
      setAssigning(false)
    }
  }

  const toggleVendorSelection = (vendorId: string) => {
    setSelectedVendorIds(prev =>
      prev.includes(vendorId) ? prev.filter(id => id !== vendorId) : [...prev, vendorId]
    )
  }

  // Submit quotation
  const openQuoteDialog = (vendorId: string) => {
    setQuoteVendorId(vendorId)
    // Pre-fill with RFQ items
    const prefillItems: QuotationItem[] = parsedItems.map(item => ({
      name: item.name,
      description: item.description,
      quantity: item.quantity,
      unit: item.unit || 'pcs',
      unitPrice: 0,
      totalPrice: 0,
    }))
    if (prefillItems.length === 0) prefillItems.push({ name: '', quantity: 1, unit: 'pcs', unitPrice: 0, totalPrice: 0 })
    setQuoteItems(prefillItems)
    setQuoteDelivery('')
    setQuoteTerms('')
    setQuoteNotes('')
    setQuoteOpen(true)
  }

  const updateQuoteItem = (index: number, field: keyof QuotationItem, value: string | number) => {
    const updated = [...quoteItems]
    updated[index] = { ...updated[index], [field]: value }
    if (field === 'unitPrice' || field === 'quantity') {
      updated[index].totalPrice = (updated[index].quantity || 0) * (updated[index].unitPrice || 0)
    }
    setQuoteItems(updated)
  }

  const addQuoteItem = () => setQuoteItems([...quoteItems, { name: '', quantity: 1, unit: 'pcs', unitPrice: 0, totalPrice: 0 }])
  const removeQuoteItem = (index: number) => { if (quoteItems.length > 1) setQuoteItems(quoteItems.filter((_, i) => i !== index)) }

  const handleSubmitQuotation = async () => {
    if (!token) return
    setSubmitting(true)
    try {
      await quotationService.create(token, {
        rfqId,
        vendorId: quoteVendorId,
        items: quoteItems,
        totalPrice: quoteItems.reduce((sum, i) => sum + (i.totalPrice || 0), 0),
        deliveryDays: quoteDelivery ? parseInt(quoteDelivery) : undefined,
        terms: quoteTerms || undefined,
        notes: quoteNotes || undefined,
      })
      toast({ title: 'Quotation Submitted', description: 'The quotation has been submitted successfully.' })
      setQuoteOpen(false)
      fetchRFQ()
    } catch (error) {
      toast({ title: 'Error', description: error instanceof Error ? error.message : 'Failed to submit quotation', variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  const statusInfo = statusConfig[rfq.status || 'draft'] || statusConfig.draft

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <div className="flex items-center gap-3 mb-4">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold text-foreground">{rfq.title}</h2>
              <Badge className={`border ${statusInfo.color}`}>
                <span className="mr-1">{statusInfo.icon}</span>
                {(rfq.status || 'draft').replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-1">{rfq.description || 'No description provided'}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => onEdit(rfq)}>Edit RFQ</Button>
        </div>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatsCard title="Category" value={rfq.category || 'N/A'} icon={Tag} iconColor="text-blue-500" index={0} />
        <StatsCard title="Budget" value={rfq.budget ? `₹${rfq.budget.toLocaleString('en-IN')}` : 'N/A'} icon={DollarSign} iconColor="text-emerald-500" index={1} />
        <StatsCard title="Deadline" value={rfq.deadline ? new Date(rfq.deadline).toLocaleDateString('en-IN') : 'No deadline'} icon={Calendar} iconColor="text-amber-500" index={2} />
        <StatsCard title="Quotations" value={`${submittedQuotations.length} / ${quotations.length}`} icon={Users} iconColor="text-purple-500" index={3} />
      </div>

      {/* RFQ Items */}
      <Card className="border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Requested Items</CardTitle>
        </CardHeader>
        <CardContent>
          {parsedItems.length > 0 ? (
            <div className="space-y-2">
              <div className="grid grid-cols-5 gap-2 text-xs font-medium text-muted-foreground pb-1 border-b border-border">
                <span className="col-span-2">Item</span>
                <span>Qty</span>
                <span>Unit</span>
                <span className="text-right">Est. Price</span>
              </div>
              {parsedItems.map((item, i) => (
                <div key={i} className="grid grid-cols-5 gap-2 text-sm py-1.5">
                  <div className="col-span-2">
                    <p className="font-medium text-foreground">{item.name}</p>
                    {item.description && <p className="text-xs text-muted-foreground">{item.description}</p>}
                  </div>
                  <span className="text-muted-foreground">{item.quantity}</span>
                  <span className="text-muted-foreground">{item.unit || 'pcs'}</span>
                  <span className="text-right text-foreground">{item.estimatedPrice ? `₹${item.estimatedPrice.toLocaleString('en-IN')}` : '-'}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No items specified</p>
          )}
        </CardContent>
      </Card>

      {/* Vendor Assignment */}
      <Card className="border-border">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Assigned Vendors</CardTitle>
            <Button size="sm" onClick={() => setAssignOpen(true)}>
              <Plus className="h-4 w-4 mr-1" /> Assign Vendors
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {pendingQuotations.length > 0 ? (
            <div className="space-y-2">
              {pendingQuotations.map((q) => (
                <div key={q.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold">
                      {(q.vendor as { name: string })?.name?.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2) || 'V'}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{(q.vendor as { name: string })?.name || 'Unknown'}</p>
                      <p className="text-xs text-muted-foreground">{(q.vendor as { company: string })?.company || ''}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-[11px]">Pending Response</Badge>
                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openQuoteDialog((q.vendor as { id: string })?.id || '')}>
                      <Send className="h-3 w-3 mr-1" /> Submit Quote
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-4 text-center">No vendors assigned yet. Click &quot;Assign Vendors&quot; to get started.</p>
          )}
        </CardContent>
      </Card>

      {/* Submitted Quotations */}
      {submittedQuotations.length > 0 && (
        <Card className="border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Submitted Quotations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {submittedQuotations.map((q) => {
              const qItems: QuotationItem[] = (() => {
                try {
                  const parsed = typeof q.items === 'string' ? JSON.parse(q.items) : q.items
                  return Array.isArray(parsed) ? parsed : []
                } catch { return [] }
              })()
              return (
                <div key={q.id} className="p-4 rounded-lg border border-border">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold">
                        {(q.vendor as { name: string })?.name?.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2) || 'V'}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{(q.vendor as { name: string })?.name || 'Unknown'}</p>
                        <p className="text-xs text-muted-foreground">{(q.vendor as { company: string })?.company || ''}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-foreground">₹{q.totalPrice?.toLocaleString('en-IN') || '0'}</p>
                      {q.deliveryDays && <p className="text-xs text-muted-foreground">{q.deliveryDays} days delivery</p>}
                    </div>
                  </div>
                  {qItems.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {qItems.map((item, i) => (
                        <div key={i} className="flex justify-between text-xs text-muted-foreground">
                          <span>{item.name} x{item.quantity}</span>
                          <span>₹{item.totalPrice?.toLocaleString('en-IN') || '0'}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {q.terms && <p className="text-xs text-muted-foreground mt-2 border-t border-border pt-2">Terms: {q.terms}</p>}
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}

      {/* Assign Vendors Dialog */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="sm:max-w-[500px] max-h-[70vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Assign Vendors to RFQ</DialogTitle>
            <DialogDescription>Select vendors to invite for this RFQ.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            {vendors
              .filter(v => !quotations.some(q => (q.vendor as { id: string })?.id === v.id))
              .map(vendor => (
                <label key={vendor.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 cursor-pointer transition-colors">
                  <input
                    type="checkbox"
                    checked={selectedVendorIds.includes(vendor.id!)}
                    onChange={() => toggleVendorSelection(vendor.id!)}
                    className="h-4 w-4 rounded border-border"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{vendor.name}</p>
                    <p className="text-xs text-muted-foreground">{vendor.company} · {vendor.category || 'N/A'}</p>
                  </div>
                  <Badge variant="secondary" className="text-[10px]">{vendor.rating ? `${vendor.rating.toFixed(1)} ★` : 'No rating'}</Badge>
                </label>
              ))}
            {vendors.filter(v => !quotations.some(q => (q.vendor as { id: string })?.id === v.id)).length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">All active vendors have been assigned.</p>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button onClick={handleAssignVendors} disabled={assigning || selectedVendorIds.length === 0}>
              {assigning ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Assigning...</> : `Assign ${selectedVendorIds.length} Vendor(s)`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Submit Quotation Dialog */}
      <Dialog open={quoteOpen} onOpenChange={setQuoteOpen}>
        <DialogContent className="sm:max-w-[640px] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Submit Quotation</DialogTitle>
            <DialogDescription>Fill in pricing for each item and submit the quotation.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Quotation Items */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Item Pricing</Label>
              {quoteItems.map((item, index) => (
                <div key={index} className="flex gap-2 items-start p-2 rounded-lg bg-muted/50">
                  <div className="flex-1 grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <div className="col-span-2">
                      <Input placeholder="Item name" value={item.name} onChange={(e) => updateQuoteItem(index, 'name', e.target.value)} className="h-8 text-xs" />
                    </div>
                    <Input placeholder="Qty" type="number" value={item.quantity} onChange={(e) => updateQuoteItem(index, 'quantity', parseInt(e.target.value) || 0)} className="h-8 text-xs" />
                    <Input placeholder="Unit Price" type="number" value={item.unitPrice || ''} onChange={(e) => updateQuoteItem(index, 'unitPrice', parseFloat(e.target.value) || 0)} className="h-8 text-xs" />
                    <Input placeholder="Total" value={`₹${(item.totalPrice || 0).toLocaleString('en-IN')}`} readOnly className="h-8 text-xs bg-muted" />
                  </div>
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0" onClick={() => removeQuoteItem(index)} disabled={quoteItems.length <= 1}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={addQuoteItem} className="h-7 text-xs">
                <Plus className="h-3 w-3 mr-1" /> Add Item
              </Button>
            </div>
            {/* Total */}
            <div className="flex justify-between items-center p-3 rounded-lg bg-primary/5 border border-primary/20">
              <span className="text-sm font-medium">Total Quotation Value</span>
              <span className="text-lg font-bold text-primary">₹{quoteItems.reduce((sum, i) => sum + (i.totalPrice || 0), 0).toLocaleString('en-IN')}</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Delivery Days</Label>
                <Input type="number" placeholder="e.g. 15" value={quoteDelivery} onChange={(e) => setQuoteDelivery(e.target.value)} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Terms</Label>
                <Input placeholder="e.g. Net 30" value={quoteTerms} onChange={(e) => setQuoteTerms(e.target.value)} className="h-9" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Notes</Label>
              <Textarea placeholder="Additional notes..." value={quoteNotes} onChange={(e) => setQuoteNotes(e.target.value)} rows={2} className="resize-none" />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setQuoteOpen(false)}>Cancel</Button>
              <Button onClick={handleSubmitQuotation} disabled={submitting}>
                {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Submitting...</> : 'Submit Quotation'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
