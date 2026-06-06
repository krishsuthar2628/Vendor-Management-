'use client'

import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { VendorData } from '@/lib/services/vendorService'
import {
  Mail,
  Phone,
  Building2,
  MapPin,
  Tag,
  CreditCard,
  FileText,
  Star,
  Edit,
  Trash2,
  ShoppingCart,
  Receipt,
} from 'lucide-react'

const statusColors: Record<string, string> = {
  active: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  inactive: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
  blacklisted: 'bg-red-500/10 text-red-500 border-red-500/20',
}

interface VendorDetailPanelProps {
  open: boolean
  onClose: () => void
  vendor: VendorData & { quotations?: unknown[]; purchaseOrders?: unknown[] } | null
  onEdit: () => void
  onDelete: () => void
}

export function VendorDetailPanel({ open, onClose, vendor, onEdit, onDelete }: VendorDetailPanelProps) {
  if (!vendor) return null

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={`h-4 w-4 ${i < Math.round(rating) ? 'text-amber-500 fill-amber-500' : 'text-muted-foreground/30'}`}
      />
    ))
  }

  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <SheetContent className="sm:max-w-[480px] overflow-y-auto">
        <SheetHeader className="pb-4">
          <div className="flex items-start justify-between">
            <div>
              <SheetTitle className="text-xl">{vendor.name}</SheetTitle>
              <p className="text-sm text-muted-foreground mt-1">{vendor.company}</p>
            </div>
            <Badge className={statusColors[vendor.status || 'active'] || statusColors.active}>
              {vendor.status || 'Active'}
            </Badge>
          </div>
        </SheetHeader>

        {/* Rating */}
        <div className="flex items-center gap-1 mb-6">
          {renderStars(vendor.rating || 0)}
          <span className="text-sm text-muted-foreground ml-2">
            {vendor.rating ? vendor.rating.toFixed(1) : 'No rating'}
          </span>
        </div>

        {/* Contact Info */}
        <Card className="border-border mb-4">
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-sm font-semibold">Contact Information</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-3">
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="text-sm">{vendor.email}</span>
            </div>
            {vendor.phone && (
              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-sm">{vendor.phone}</span>
              </div>
            )}
            <div className="flex items-center gap-3">
              <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="text-sm">{vendor.company}</span>
            </div>
          </CardContent>
        </Card>

        {/* Address */}
        {vendor.address && (
          <Card className="border-border mb-4">
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-semibold">Address</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p>{vendor.address}</p>
                  {(vendor.city || vendor.state || vendor.zipCode) && (
                    <p className="text-muted-foreground">
                      {[vendor.city, vendor.state, vendor.zipCode].filter(Boolean).join(', ')}
                    </p>
                  )}
                  {vendor.country && (
                    <p className="text-muted-foreground">{vendor.country}</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Business Details */}
        <Card className="border-border mb-4">
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-sm font-semibold">Business Details</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-3">
            {vendor.category && (
              <div className="flex items-center gap-3">
                <Tag className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-sm">{vendor.category}</span>
              </div>
            )}
            {vendor.paymentTerms && (
              <div className="flex items-center gap-3">
                <CreditCard className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-sm">{vendor.paymentTerms}</span>
              </div>
            )}
            {vendor.taxId && (
              <div className="flex items-center gap-3">
                <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-sm">Tax ID: {vendor.taxId}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <Card className="border-border">
            <CardContent className="p-4 text-center">
              <Receipt className="h-5 w-5 text-amber-500 mx-auto mb-1" />
              <p className="text-lg font-bold">{(vendor.quotations?.length ?? 0)}</p>
              <p className="text-xs text-muted-foreground">Quotations</p>
            </CardContent>
          </Card>
          <Card className="border-border">
            <CardContent className="p-4 text-center">
              <ShoppingCart className="h-5 w-5 text-emerald-500 mx-auto mb-1" />
              <p className="text-lg font-bold">{(vendor.purchaseOrders?.length ?? 0)}</p>
              <p className="text-xs text-muted-foreground">Purchase Orders</p>
            </CardContent>
          </Card>
        </div>

        {/* Notes */}
        {vendor.notes && (
          <Card className="border-border mb-4">
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-semibold">Notes</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{vendor.notes}</p>
            </CardContent>
          </Card>
        )}

        <Separator className="my-4" />

        {/* Actions */}
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onEdit}>
            <Edit className="h-4 w-4 mr-2" />
            Edit
          </Button>
          <Button variant="outline" className="text-destructive hover:text-destructive" onClick={onDelete}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
