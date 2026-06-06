'use client'

import { useState, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import type { RFQData, RFQItem } from '@/lib/services/rfqService'

const RFQ_CATEGORIES = [
  'IT & Technology',
  'Office Supplies',
  'Manufacturing',
  'Logistics & Shipping',
  'Consulting',
  'Construction',
  'Marketing',
  'Healthcare',
  'Food & Beverages',
  'Other',
]

const RFQ_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'in_review', label: 'In Review' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
]

interface RFQFormModalProps {
  open: boolean
  onClose: () => void
  rfq?: RFQData | null
  onSubmit: (data: Omit<RFQData, 'id'>) => Promise<void>
  mode: 'create' | 'edit'
}

const emptyItem = (): RFQItem => ({ name: '', description: '', quantity: 1, unit: 'pcs', estimatedPrice: 0 })

export function RFQFormModal({ open, onClose, rfq, onSubmit, mode }: RFQFormModalProps) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [deadline, setDeadline] = useState('')
  const [budget, setBudget] = useState('')
  const [status, setStatus] = useState('draft')
  const [items, setItems] = useState<RFQItem[]>([emptyItem()])

  useEffect(() => {
    if (rfq && mode === 'edit') {
      setTitle(rfq.title || '')
      setDescription(rfq.description || '')
      setCategory(rfq.category || '')
      setDeadline(rfq.deadline ? new Date(rfq.deadline).toISOString().split('T')[0] : '')
      setBudget(rfq.budget ? String(rfq.budget) : '')
      setStatus(rfq.status || 'draft')
      try {
        const parsed = typeof rfq.items === 'string' ? JSON.parse(rfq.items) : rfq.items
        setItems(Array.isArray(parsed) && parsed.length > 0 ? parsed : [emptyItem()])
      } catch {
        setItems([emptyItem()])
      }
    } else {
      setTitle('')
      setDescription('')
      setCategory('')
      setDeadline('')
      setBudget('')
      setStatus('draft')
      setItems([emptyItem()])
    }
  }, [rfq, mode, open])

  const addItem = () => setItems([...items, emptyItem()])
  const removeItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index))
    }
  }
  const updateItem = (index: number, field: keyof RFQItem, value: string | number) => {
    const updated = [...items]
    updated[index] = { ...updated[index], [field]: value }
    setItems(updated)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title) {
      toast({ title: 'Validation Error', description: 'Title is required.', variant: 'destructive' })
      return
    }

    setLoading(true)
    try {
      await onSubmit({
        title,
        description: description || undefined,
        category: category || undefined,
        deadline: deadline || undefined,
        budget: budget ? parseFloat(budget) : undefined,
        items,
        status,
      })
      toast({
        title: mode === 'create' ? 'RFQ Created' : 'RFQ Updated',
        description: `${title} has been ${mode === 'create' ? 'created' : 'updated'} successfully.`,
      })
      onClose()
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Something went wrong',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-[720px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{mode === 'create' ? 'Create New RFQ' : 'Edit RFQ'}</DialogTitle>
          <DialogDescription>
            {mode === 'create' ? 'Create a Request for Quotation to send to vendors.' : 'Update the RFQ details below.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Basic Info */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Basic Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="rfq-title" className="text-xs">Title *</Label>
                <Input id="rfq-title" placeholder="RFQ title" value={title} onChange={(e) => setTitle(e.target.value)} className="h-9" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="rfq-desc" className="text-xs">Description</Label>
                <Textarea id="rfq-desc" placeholder="Describe the procurement requirement..." value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="resize-none" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="h-9"><SelectValue placeholder="Select category" /></SelectTrigger>
                  <SelectContent>
                    {RFQ_CATEGORIES.map((cat) => (<SelectItem key={cat} value={cat}>{cat}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rfq-deadline" className="text-xs">Deadline</Label>
                <Input id="rfq-deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rfq-budget" className="text-xs">Estimated Budget (₹)</Label>
                <Input id="rfq-budget" type="number" placeholder="0" value={budget} onChange={(e) => setBudget(e.target.value)} className="h-9" />
              </div>
              {mode === 'edit' && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Status</Label>
                  <Select value={status} onValueChange={setStatus}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {RFQ_STATUSES.map((s) => (<SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">Line Items</h3>
              <Button type="button" variant="outline" size="sm" onClick={addItem} className="h-7 text-xs">
                <Plus className="h-3 w-3 mr-1" /> Add Item
              </Button>
            </div>
            <div className="space-y-2">
              {items.map((item, index) => (
                <div key={index} className="flex gap-2 items-start p-2 rounded-lg bg-muted/50">
                  <div className="flex-1 grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <div className="col-span-2 sm:col-span-2">
                      <Input placeholder="Item name" value={item.name} onChange={(e) => updateItem(index, 'name', e.target.value)} className="h-8 text-xs" />
                    </div>
                    <Input placeholder="Qty" type="number" value={item.quantity} onChange={(e) => updateItem(index, 'quantity', parseInt(e.target.value) || 0)} className="h-8 text-xs" />
                    <Input placeholder="Unit" value={item.unit || ''} onChange={(e) => updateItem(index, 'unit', e.target.value)} className="h-8 text-xs" />
                    <Input placeholder="Est. Price" type="number" value={item.estimatedPrice || ''} onChange={(e) => updateItem(index, 'estimatedPrice', parseFloat(e.target.value) || 0)} className="h-8 text-xs" />
                  </div>
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0" onClick={() => removeItem(index)} disabled={items.length <= 1}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button type="submit" disabled={loading}>
              {loading ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" />{mode === 'create' ? 'Creating...' : 'Updating...'}</>) : (mode === 'create' ? 'Create RFQ' : 'Update RFQ')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
