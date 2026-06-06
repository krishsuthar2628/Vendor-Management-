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
import { Loader2 } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import type { VendorData } from '@/lib/services/vendorService'

const VENDOR_CATEGORIES = [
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

const PAYMENT_TERMS = [
  'Net 15',
  'Net 30',
  'Net 45',
  'Net 60',
  'Due on Receipt',
  '2/10 Net 30',
]

interface VendorFormModalProps {
  open: boolean
  onClose: () => void
  vendor?: VendorData | null
  onSubmit: (data: Omit<VendorData, 'id'>) => Promise<void>
  mode: 'create' | 'edit'
}

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  company: '',
  address: '',
  city: '',
  state: '',
  country: '',
  zipCode: '',
  taxId: '',
  category: '',
  paymentTerms: '',
  notes: '',
  status: 'active',
}

export function VendorFormModal({ open, onClose, vendor, onSubmit, mode }: VendorFormModalProps) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState(emptyForm)

  useEffect(() => {
    if (vendor && mode === 'edit') {
      setForm({
        name: vendor.name || '',
        email: vendor.email || '',
        phone: vendor.phone || '',
        company: vendor.company || '',
        address: vendor.address || '',
        city: vendor.city || '',
        state: vendor.state || '',
        country: vendor.country || '',
        zipCode: vendor.zipCode || '',
        taxId: vendor.taxId || '',
        category: vendor.category || '',
        paymentTerms: vendor.paymentTerms || '',
        notes: vendor.notes || '',
        status: vendor.status || 'active',
      })
    } else {
      setForm(emptyForm)
    }
  }, [vendor, mode, open])

  const handleChange = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name || !form.email || !form.company) {
      toast({ title: 'Validation Error', description: 'Name, email, and company are required.', variant: 'destructive' })
      return
    }

    setLoading(true)
    try {
      await onSubmit(form)
      toast({
        title: mode === 'create' ? 'Vendor Created' : 'Vendor Updated',
        description: `${form.name} has been ${mode === 'create' ? 'added' : 'updated'} successfully.`,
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
      <DialogContent className="sm:max-w-[640px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{mode === 'create' ? 'Add New Vendor' : 'Edit Vendor'}</DialogTitle>
          <DialogDescription>
            {mode === 'create' ? 'Fill in the details to add a new vendor.' : 'Update the vendor information below.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Basic Info */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Basic Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="v-name" className="text-xs">Vendor Name *</Label>
                <Input
                  id="v-name"
                  placeholder="Full name"
                  value={form.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-company" className="text-xs">Company *</Label>
                <Input
                  id="v-company"
                  placeholder="Company name"
                  value={form.company}
                  onChange={(e) => handleChange('company', e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-email" className="text-xs">Email *</Label>
                <Input
                  id="v-email"
                  type="email"
                  placeholder="vendor@company.com"
                  value={form.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-phone" className="text-xs">Phone</Label>
                <Input
                  id="v-phone"
                  placeholder="+91 98765 43210"
                  value={form.phone}
                  onChange={(e) => handleChange('phone', e.target.value)}
                  className="h-9"
                />
              </div>
            </div>
          </div>

          {/* Category & Payment */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Category & Payment</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Category</Label>
                <Select value={form.category} onValueChange={(val) => handleChange('category', val)}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {VENDOR_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Payment Terms</Label>
                <Select value={form.paymentTerms} onValueChange={(val) => handleChange('paymentTerms', val)}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Select terms" />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_TERMS.map((term) => (
                      <SelectItem key={term} value={term}>{term}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-taxid" className="text-xs">Tax ID / GST</Label>
                <Input
                  id="v-taxid"
                  placeholder="GST number"
                  value={form.taxId}
                  onChange={(e) => handleChange('taxId', e.target.value)}
                  className="h-9"
                />
              </div>
              {mode === 'edit' && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Status</Label>
                  <Select value={form.status} onValueChange={(val) => handleChange('status', val)}>
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                      <SelectItem value="blacklisted">Blacklisted</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>

          {/* Address */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Address</h3>
            <div className="space-y-1.5">
              <Label htmlFor="v-address" className="text-xs">Street Address</Label>
              <Input
                id="v-address"
                placeholder="Street address"
                value={form.address}
                onChange={(e) => handleChange('address', e.target.value)}
                className="h-9"
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="v-city" className="text-xs">City</Label>
                <Input
                  id="v-city"
                  placeholder="City"
                  value={form.city}
                  onChange={(e) => handleChange('city', e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-state" className="text-xs">State</Label>
                <Input
                  id="v-state"
                  placeholder="State"
                  value={form.state}
                  onChange={(e) => handleChange('state', e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-country" className="text-xs">Country</Label>
                <Input
                  id="v-country"
                  placeholder="Country"
                  value={form.country}
                  onChange={(e) => handleChange('country', e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-zip" className="text-xs">ZIP Code</Label>
                <Input
                  id="v-zip"
                  placeholder="ZIP"
                  value={form.zipCode}
                  onChange={(e) => handleChange('zipCode', e.target.value)}
                  className="h-9"
                />
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="v-notes" className="text-xs">Notes</Label>
            <Textarea
              id="v-notes"
              placeholder="Additional notes about this vendor..."
              value={form.notes}
              onChange={(e) => handleChange('notes', e.target.value)}
              rows={3}
              className="resize-none"
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {mode === 'create' ? 'Creating...' : 'Updating...'}
                </>
              ) : (
                mode === 'create' ? 'Create Vendor' : 'Update Vendor'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
