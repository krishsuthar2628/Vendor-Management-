'use client'

import { useState, useEffect, useCallback } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { rfqService, type RFQData } from '@/lib/services/rfqService'
import { DataTable, type Column } from './DataTable'
import { RFQFormModal } from './RFQFormModal'
import { RFQDetailView } from './RFQDetailView'
import { StatsCard } from './StatsCard'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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
  Plus, Search, Filter, MoreHorizontal, Eye, Edit, Trash2,
  FileText, Send, CheckCircle2, Clock, AlertCircle,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { motion } from 'framer-motion'

const statusColors: Record<string, string> = {
  draft: 'bg-gray-500/10 text-gray-500 border-gray-500/20',
  published: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  in_review: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
  approved: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  rejected: 'bg-red-500/10 text-red-500 border-red-500/20',
  cancelled: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
}

export function RFQsPage() {
  const { token, user } = useAppStore()
  const { toast } = useToast()

  const [rfqs, setRfqs] = useState<RFQData[]>([])
  const [loading, setLoading] = useState(true)
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')

  const [formOpen, setFormOpen] = useState(false)
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create')
  const [selectedRFQ, setSelectedRFQ] = useState<RFQData | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const fetchRFQs = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const result = await rfqService.getAll(token, {
        search,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        category: categoryFilter !== 'all' ? categoryFilter : undefined,
        page: pagination.page,
        limit: 20,
      })
      setRfqs(result.rfqs)
      setPagination(result.pagination)
    } catch {
      toast({ title: 'Error', description: 'Failed to load RFQs', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [token, search, statusFilter, categoryFilter, pagination.page, toast])

  useEffect(() => { fetchRFQs() }, [fetchRFQs])

  const [searchInput, setSearchInput] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput)
      setPagination(prev => ({ ...prev, page: 1 }))
    }, 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Stats
  const draftCount = rfqs.filter(r => r.status === 'draft').length
  const publishedCount = rfqs.filter(r => r.status === 'published' || r.status === 'in_review').length
  const approvedCount = rfqs.filter(r => r.status === 'approved').length

  // Handlers
  const handleCreate = () => {
    setFormMode('create')
    setSelectedRFQ(null)
    setFormOpen(true)
  }

  const handleEdit = (rfq: RFQData) => {
    setFormMode('edit')
    setSelectedRFQ(rfq)
    setFormOpen(true)
  }

  const handleView = (rfq: RFQData) => {
    setDetailId(rfq.id!)
  }

  const handleDelete = (rfq: RFQData) => {
    setSelectedRFQ(rfq)
    setDeleteOpen(true)
  }

  const confirmDelete = async () => {
    if (!token || !selectedRFQ?.id) return
    try {
      await rfqService.delete(token, selectedRFQ.id)
      toast({ title: 'RFQ Deleted', description: `${selectedRFQ.title} has been removed.` })
      setDeleteOpen(false)
      setSelectedRFQ(null)
      fetchRFQs()
    } catch (error) {
      toast({ title: 'Delete Failed', description: error instanceof Error ? error.message : 'Failed', variant: 'destructive' })
    }
  }

  const handleFormSubmit = async (data: Omit<RFQData, 'id'>) => {
    if (!token) return
    if (formMode === 'create') {
      await rfqService.create(token, data)
    } else if (selectedRFQ?.id) {
      await rfqService.update(token, selectedRFQ.id, data)
    }
    fetchRFQs()
  }

  // Detail view
  if (detailId) {
    return (
      <RFQDetailView
        rfqId={detailId}
        onBack={() => { setDetailId(null); fetchRFQs() }}
        onEdit={(rfq) => { setDetailId(null); handleEdit(rfq) }}
        onNavigate={() => {}}
      />
    )
  }

  const columns: Column<RFQData>[] = [
    {
      key: 'title',
      header: 'RFQ',
      render: (rfq) => (
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{rfq.title}</p>
          <p className="text-xs text-muted-foreground truncate">{rfq.category || 'No category'}</p>
        </div>
      ),
    },
    {
      key: 'budget',
      header: 'Budget',
      className: 'hidden md:table-cell',
      render: (rfq) => (
        <span className="text-sm text-foreground">{rfq.budget ? `₹${rfq.budget.toLocaleString('en-IN')}` : '-'}</span>
      ),
    },
    {
      key: 'deadline',
      header: 'Deadline',
      className: 'hidden lg:table-cell',
      render: (rfq) => (
        <span className="text-sm text-muted-foreground">
          {rfq.deadline ? new Date(rfq.deadline).toLocaleDateString('en-IN') : 'No deadline'}
        </span>
      ),
    },
    {
      key: 'quotations',
      header: 'Quotes',
      render: (rfq) => {
        const quotes = (rfq.quotations as unknown[]) || []
        const submitted = quotes.filter((q: Record<string, unknown>) => (q as Record<string, unknown>).status !== 'pending').length
        return (
          <Badge variant="secondary" className="text-[11px]">
            {submitted} / {quotes.length}
          </Badge>
        )
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (rfq) => (
        <Badge className={`text-[11px] border ${statusColors[rfq.status || 'draft'] || statusColors.draft}`}>
          {(rfq.status || 'draft').replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
        </Badge>
      ),
    },
    {
      key: 'user',
      header: 'Created By',
      className: 'hidden lg:table-cell',
      render: (rfq) => (
        <span className="text-sm text-muted-foreground">{rfq.user?.name || 'Unknown'}</span>
      ),
    },
  ]

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">Request for Quotations</h2>
          <p className="text-sm text-muted-foreground">Create and manage RFQs for procurement</p>
        </div>
        {(user?.role === 'admin' || user?.role === 'procurement_officer') && (
          <Button size="sm" onClick={handleCreate}>
            <Plus className="h-4 w-4 mr-1" /> New RFQ
          </Button>
        )}
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <StatsCard title="Total RFQs" value={pagination.total} icon={FileText} iconColor="text-blue-500" index={0} />
        <StatsCard title="Draft" value={draftCount} icon={Edit} iconColor="text-gray-500" index={1} />
        <StatsCard title="Published / In Review" value={publishedCount} icon={Send} iconColor="text-amber-500" index={2} />
        <StatsCard title="Approved" value={approvedCount} icon={CheckCircle2} iconColor="text-emerald-500" index={3} />
      </div>

      {/* Filters */}
      <Card className="border-border">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search RFQs..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} className="pl-9 h-9" />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-full sm:w-[150px]">
                <Filter className="h-4 w-4 mr-2 text-muted-foreground" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="in_review">In Review</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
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
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <DataTable<RFQData>
        data={rfqs}
        columns={columns}
        loading={loading}
        pagination={pagination}
        onPageChange={(page) => setPagination(prev => ({ ...prev, page }))}
        onRowClick={handleView}
        emptyMessage="No RFQs found. Create a new RFQ to get started."
        actions={(rfq) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleView(rfq)}><Eye className="h-4 w-4 mr-2" />View Details</DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleEdit(rfq)}><Edit className="h-4 w-4 mr-2" />Edit</DropdownMenuItem>
              <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => handleDelete(rfq)}><Trash2 className="h-4 w-4 mr-2" />Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      {/* Modals */}
      <RFQFormModal open={formOpen} onClose={() => setFormOpen(false)} rfq={selectedRFQ} onSubmit={handleFormSubmit} mode={formMode} />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete RFQ</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to delete <strong>{selectedRFQ?.title}</strong>? All associated quotations will also be removed.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={confirmDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
