'use client'

import { useState, useEffect, useCallback } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { vendorService, type VendorData } from '@/lib/services/vendorService'
import { DataTable, type Column } from './DataTable'
import { VendorFormModal } from './VendorFormModal'
import { VendorDetailPanel } from './VendorDetailPanel'
import { StatsCard } from './StatsCard'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Plus,
  Search,
  Filter,
  MoreHorizontal,
  Edit,
  Trash2,
  Eye,
  Users,
  UserCheck,
  Star,
  Download,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { motion } from 'framer-motion'

interface VendorWithRelations extends VendorData {
  quotations?: unknown[]
  purchaseOrders?: unknown[]
  user?: { id: string; name: string; email: string }
}

export function VendorsPage() {
  const { token } = useAppStore()
  const { toast } = useToast()

  // Data state
  const [vendors, setVendors] = useState<VendorData[]>([])
  const [loading, setLoading] = useState(true)
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })

  // Filter state
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')

  // Modal state
  const [formOpen, setFormOpen] = useState(false)
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create')
  const [selectedVendor, setSelectedVendor] = useState<VendorWithRelations | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  // Fetch vendors
  const fetchVendors = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const result = await vendorService.getAll(token, {
        search,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        category: categoryFilter !== 'all' ? categoryFilter : undefined,
        page: pagination.page,
        limit: 20,
      })
      setVendors(result.vendors)
      setPagination(result.pagination)
    } catch {
      toast({ title: 'Error', description: 'Failed to load vendors', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [token, search, statusFilter, categoryFilter, pagination.page, toast])

  useEffect(() => {
    fetchVendors()
  }, [fetchVendors])

  // Search with debounce
  const [searchInput, setSearchInput] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput)
      setPagination(prev => ({ ...prev, page: 1 }))
    }, 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Computed stats (from current page data)
  const activeCount = vendors.filter(v => v.status === 'active').length
  const avgRating = vendors.length > 0
    ? vendors.reduce((sum, v) => sum + (v.rating || 0), 0) / vendors.length
    : 0

  // Handlers
  const handleCreate = () => {
    setFormMode('create')
    setSelectedVendor(null)
    setFormOpen(true)
  }

  const handleEdit = (vendor: VendorData) => {
    setFormMode('edit')
    setSelectedVendor(vendor as VendorWithRelations)
    setFormOpen(true)
    setDetailOpen(false)
  }

  const handleView = async (vendor: VendorData) => {
    if (!token) return
    try {
      const result = await vendorService.getById(token, vendor.id!)
      setSelectedVendor(result.vendor as VendorWithRelations)
      setDetailOpen(true)
    } catch {
      toast({ title: 'Error', description: 'Failed to load vendor details', variant: 'destructive' })
    }
  }

  const handleDelete = (vendor: VendorData) => {
    setSelectedVendor(vendor as VendorWithRelations)
    setDeleteOpen(true)
    setDetailOpen(false)
  }

  const confirmDelete = async () => {
    if (!token || !selectedVendor?.id) return
    try {
      await vendorService.delete(token, selectedVendor.id)
      toast({ title: 'Vendor Deleted', description: `${selectedVendor.name} has been removed.` })
      setDeleteOpen(false)
      setSelectedVendor(null)
      fetchVendors()
    } catch (error) {
      toast({
        title: 'Delete Failed',
        description: error instanceof Error ? error.message : 'Failed to delete vendor',
        variant: 'destructive',
      })
    }
  }

  const handleFormSubmit = async (data: Omit<VendorData, 'id'>) => {
    if (!token) return
    if (formMode === 'create') {
      await vendorService.create(token, data)
    } else if (selectedVendor?.id) {
      await vendorService.update(token, selectedVendor.id, data)
    }
    fetchVendors()
  }

  const handleExport = () => {
    // CSV export
    const headers = ['Name', 'Email', 'Company', 'Phone', 'Category', 'Status', 'Rating', 'City', 'State']
    const rows = vendors.map(v => [
      v.name, v.email, v.company, v.phone || '', v.category || '', v.status || '', String(v.rating || 0), v.city || '', v.state || ''
    ])
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'vendors.csv'
    a.click()
    URL.revokeObjectURL(url)
    toast({ title: 'Exported', description: 'Vendors exported as CSV' })
  }

  // Table columns
  const columns: Column<VendorData>[] = [
    {
      key: 'name',
      header: 'Vendor',
      render: (vendor) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
            {vendor.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{vendor.name}</p>
            <p className="text-xs text-muted-foreground truncate">{vendor.company}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      className: 'hidden md:table-cell',
      render: (vendor) => (
        <span className="text-sm text-muted-foreground">{vendor.email}</span>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      className: 'hidden lg:table-cell',
      render: (vendor) => (
        <Badge variant="secondary" className="text-[11px]">
          {vendor.category || 'Uncategorized'}
        </Badge>
      ),
    },
    {
      key: 'city',
      header: 'Location',
      className: 'hidden lg:table-cell',
      render: (vendor) => (
        <span className="text-sm text-muted-foreground">
          {[vendor.city, vendor.state].filter(Boolean).join(', ') || '-'}
        </span>
      ),
    },
    {
      key: 'rating',
      header: 'Rating',
      render: (vendor) => (
        <div className="flex items-center gap-1">
          <Star className={`h-3.5 w-3.5 ${vendor.rating ? 'text-amber-500 fill-amber-500' : 'text-muted-foreground/30'}`} />
          <span className="text-sm">{vendor.rating ? vendor.rating.toFixed(1) : '-'}</span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (vendor) => {
        const colors: Record<string, string> = {
          active: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
          inactive: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
          blacklisted: 'bg-red-500/10 text-red-500 border-red-500/20',
        }
        return (
          <Badge className={`text-[11px] border ${colors[vendor.status || 'active'] || colors.active}`}>
            {vendor.status || 'Active'}
          </Badge>
        )
      },
    },
  ]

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
          <h2 className="text-xl font-bold text-foreground">Vendor Management</h2>
          <p className="text-sm text-muted-foreground">Manage and track all your vendors</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4 mr-1" />
            Export
          </Button>
          <Button size="sm" onClick={handleCreate}>
            <Plus className="h-4 w-4 mr-1" />
            Add Vendor
          </Button>
        </div>
      </motion.div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatsCard title="Total Vendors" value={pagination.total} icon={Users} iconColor="text-blue-500" index={0} />
        <StatsCard title="Active Vendors" value={activeCount} icon={UserCheck} iconColor="text-emerald-500" index={1} />
        <StatsCard title="Avg. Rating" value={avgRating.toFixed(1)} icon={Star} iconColor="text-amber-500" index={2} />
      </div>

      {/* Filters */}
      <Card className="border-border">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search vendors by name, email, company..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-full sm:w-[150px]">
                <Filter className="h-4 w-4 mr-2 text-muted-foreground" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="blacklisted">Blacklisted</SelectItem>
              </SelectContent>
            </Select>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="h-9 w-full sm:w-[180px]">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                <SelectItem value="IT & Technology">IT & Technology</SelectItem>
                <SelectItem value="Office Supplies">Office Supplies</SelectItem>
                <SelectItem value="Manufacturing">Manufacturing</SelectItem>
                <SelectItem value="Logistics & Shipping">Logistics & Shipping</SelectItem>
                <SelectItem value="Consulting">Consulting</SelectItem>
                <SelectItem value="Construction">Construction</SelectItem>
                <SelectItem value="Marketing">Marketing</SelectItem>
                <SelectItem value="Healthcare">Healthcare</SelectItem>
                <SelectItem value="Food & Beverages">Food & Beverages</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Data Table */}
      <DataTable<VendorData>
        data={vendors}
        columns={columns}
        loading={loading}
        pagination={pagination}
        onPageChange={(page) => setPagination(prev => ({ ...prev, page }))}
        onRowClick={handleView}
        emptyMessage="No vendors found. Try adjusting your filters or add a new vendor."
        actions={(vendor) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleView(vendor)}>
                <Eye className="h-4 w-4 mr-2" />
                View Details
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleEdit(vendor)}>
                <Edit className="h-4 w-4 mr-2" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => handleDelete(vendor)}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      {/* Modals */}
      <VendorFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        vendor={selectedVendor}
        onSubmit={handleFormSubmit}
        mode={formMode}
      />

      <VendorDetailPanel
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        vendor={selectedVendor}
        onEdit={() => selectedVendor && handleEdit(selectedVendor)}
        onDelete={() => selectedVendor && handleDelete(selectedVendor)}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Vendor</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{selectedVendor?.name}</strong>? This action cannot be undone.
              All associated quotations and purchase orders will be affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={confirmDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
