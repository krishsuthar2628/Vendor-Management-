const API_BASE = '/api/rfqs'

function getAuthHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  }
}

export interface RFQItem {
  name: string
  description?: string
  quantity: number
  unit?: string
  estimatedPrice?: number
}

export interface RFQData {
  id?: string
  title: string
  description?: string
  category?: string
  deadline?: string
  budget?: number
  items?: RFQItem[] | string
  status?: string
  createdBy?: string
  createdAt?: string
  updatedAt?: string
  user?: { id: string; name: string; email: string }
  quotations?: unknown[]
  approvals?: unknown[]
}

export const rfqService = {
  async getAll(token: string, params?: {
    search?: string
    status?: string
    category?: string
    page?: number
    limit?: number
  }) {
    const searchParams = new URLSearchParams()
    if (params?.search) searchParams.set('search', params.search)
    if (params?.status) searchParams.set('status', params.status)
    if (params?.category) searchParams.set('category', params.category)
    if (params?.page) searchParams.set('page', String(params.page))
    if (params?.limit) searchParams.set('limit', String(params.limit))

    const res = await fetch(`${API_BASE}?${searchParams.toString()}`, {
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to fetch RFQs')
    }

    return res.json()
  },

  async getById(token: string, id: string) {
    const res = await fetch(`${API_BASE}/${id}`, {
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to fetch RFQ')
    }

    return res.json()
  },

  async create(token: string, data: Omit<RFQData, 'id'>) {
    const res = await fetch(API_BASE, {
      method: 'POST',
      headers: getAuthHeaders(token),
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const errorData = await res.json()
      throw new Error(errorData.error || 'Failed to create RFQ')
    }

    return res.json()
  },

  async update(token: string, id: string, data: Partial<RFQData>) {
    const res = await fetch(`${API_BASE}/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(token),
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const errorData = await res.json()
      throw new Error(errorData.error || 'Failed to update RFQ')
    }

    return res.json()
  },

  async delete(token: string, id: string) {
    const res = await fetch(`${API_BASE}/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to delete RFQ')
    }
  },

  async assignVendors(token: string, rfqId: string, vendorIds: string[]) {
    const res = await fetch(`${API_BASE}/${rfqId}/assign`, {
      method: 'POST',
      headers: getAuthHeaders(token),
      body: JSON.stringify({ vendorIds }),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to assign vendors')
    }

    return res.json()
  },
}
