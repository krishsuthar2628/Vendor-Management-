const API_BASE = '/api/invoices'

function getAuthHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  }
}

export interface InvoiceData {
  id?: string
  purchaseOrderId: string
  invoiceNumber?: string
  amount: number
  tax?: number
  totalAmount?: number
  status?: string
  dueDate?: string | null
  paidDate?: string | null
  createdBy?: string
  createdAt?: string
  updatedAt?: string
  purchaseOrder?: {
    id: string
    poNumber: string
    vendor?: { id: string; name: string; company: string; rating?: number }
    rfq?: { id: string; title: string; category?: string }
    items?: string
    totalPrice?: number
    paymentTerms?: string
    deliveryDate?: string
    status?: string
  }
  user?: { id: string; name: string; email: string }
}

export const invoiceService = {
  async getAll(token: string, params?: {
    search?: string
    status?: string
    purchaseOrderId?: string
    page?: number
    limit?: number
  }) {
    const searchParams = new URLSearchParams()
    if (params?.search) searchParams.set('search', params.search)
    if (params?.status) searchParams.set('status', params.status)
    if (params?.purchaseOrderId) searchParams.set('purchaseOrderId', params.purchaseOrderId)
    if (params?.page) searchParams.set('page', String(params.page))
    if (params?.limit) searchParams.set('limit', String(params.limit))

    const res = await fetch(`${API_BASE}?${searchParams.toString()}`, {
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to fetch invoices')
    }

    return res.json()
  },

  async getById(token: string, id: string) {
    const res = await fetch(`${API_BASE}/${id}`, {
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to fetch invoice')
    }

    return res.json()
  },

  async create(token: string, data: {
    purchaseOrderId: string
    amount: number
    tax?: number
    totalAmount?: number
    dueDate?: string
    status?: string
  }) {
    const res = await fetch(API_BASE, {
      method: 'POST',
      headers: getAuthHeaders(token),
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const errorData = await res.json()
      throw new Error(errorData.error || 'Failed to create invoice')
    }

    return res.json()
  },

  async update(token: string, id: string, data: {
    status?: string
    amount?: number
    tax?: number
    totalAmount?: number
    dueDate?: string | null
  }) {
    const res = await fetch(`${API_BASE}/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(token),
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const errorData = await res.json()
      throw new Error(errorData.error || 'Failed to update invoice')
    }

    return res.json()
  },
}
