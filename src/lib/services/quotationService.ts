const API_BASE = '/api/quotations'

function getAuthHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  }
}

export interface QuotationItem {
  name: string
  description?: string
  quantity: number
  unit?: string
  unitPrice: number
  totalPrice: number
}

export interface QuotationData {
  id?: string
  rfqId: string
  vendorId: string
  items?: QuotationItem[] | string
  totalPrice: number
  deliveryDays?: number
  validUntil?: string
  terms?: string
  notes?: string
  status?: string
  createdBy?: string
  createdAt?: string
  updatedAt?: string
  rfq?: { id: string; title: string; category?: string; deadline?: string }
  vendor?: { id: string; name: string; company: string; rating?: number }
  user?: { id: string; name: string }
}

export const quotationService = {
  async getAll(token: string, params?: {
    rfqId?: string
    vendorId?: string
    status?: string
    page?: number
    limit?: number
  }) {
    const searchParams = new URLSearchParams()
    if (params?.rfqId) searchParams.set('rfqId', params.rfqId)
    if (params?.vendorId) searchParams.set('vendorId', params.vendorId)
    if (params?.status) searchParams.set('status', params.status)
    if (params?.page) searchParams.set('page', String(params.page))
    if (params?.limit) searchParams.set('limit', String(params.limit))

    const res = await fetch(`${API_BASE}?${searchParams.toString()}`, {
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to fetch quotations')
    }

    return res.json()
  },

  async getById(token: string, id: string) {
    const res = await fetch(`${API_BASE}/${id}`, {
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to fetch quotation')
    }

    return res.json()
  },

  async create(token: string, data: Omit<QuotationData, 'id'>) {
    const res = await fetch(API_BASE, {
      method: 'POST',
      headers: getAuthHeaders(token),
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const errorData = await res.json()
      throw new Error(errorData.error || 'Failed to create quotation')
    }

    return res.json()
  },

  async update(token: string, id: string, data: Partial<QuotationData>) {
    const res = await fetch(`${API_BASE}/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(token),
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const errorData = await res.json()
      throw new Error(errorData.error || 'Failed to update quotation')
    }

    return res.json()
  },
}
