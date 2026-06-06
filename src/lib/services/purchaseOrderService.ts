const API_BASE = '/api/purchase-orders'

function getAuthHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  }
}

export interface POItem {
  name: string
  description?: string
  quantity: number
  unit?: string
  unitPrice: number
  totalPrice: number
}

export interface PurchaseOrderData {
  id?: string
  quotationId: string
  rfqId: string
  vendorId: string
  poNumber?: string
  items?: POItem[] | string
  totalPrice: number
  status?: string
  paymentTerms?: string
  deliveryDate?: string
  approvedBy?: string | null
  createdBy?: string
  createdAt?: string
  updatedAt?: string
  quotation?: {
    id: string
    rfq?: { id: string; title: string; category?: string }
  }
  rfq?: { id: string; title: string; category?: string }
  vendor?: { id: string; name: string; company: string; rating?: number }
  user?: { id: string; name: string; email: string }
  approver?: { id: string; name: string; email: string } | null
}

export const purchaseOrderService = {
  async getAll(token: string, params?: {
    search?: string
    status?: string
    vendorId?: string
    page?: number
    limit?: number
  }) {
    const searchParams = new URLSearchParams()
    if (params?.search) searchParams.set('search', params.search)
    if (params?.status) searchParams.set('status', params.status)
    if (params?.vendorId) searchParams.set('vendorId', params.vendorId)
    if (params?.page) searchParams.set('page', String(params.page))
    if (params?.limit) searchParams.set('limit', String(params.limit))

    const res = await fetch(`${API_BASE}?${searchParams.toString()}`, {
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to fetch purchase orders')
    }

    return res.json()
  },

  async getById(token: string, id: string) {
    const res = await fetch(`${API_BASE}/${id}`, {
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to fetch purchase order')
    }

    return res.json()
  },

  async create(token: string, data: {
    quotationId: string
    rfqId: string
    vendorId: string
    items?: POItem[] | string
    totalPrice?: number
    paymentTerms?: string
    deliveryDate?: string
    status?: string
  }) {
    const res = await fetch(API_BASE, {
      method: 'POST',
      headers: getAuthHeaders(token),
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const errorData = await res.json()
      throw new Error(errorData.error || 'Failed to create purchase order')
    }

    return res.json()
  },

  async update(token: string, id: string, data: {
    status?: string
    items?: POItem[] | string
    totalPrice?: number
    paymentTerms?: string
    deliveryDate?: string
  }) {
    const res = await fetch(`${API_BASE}/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(token),
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const errorData = await res.json()
      throw new Error(errorData.error || 'Failed to update purchase order')
    }

    return res.json()
  },
}
