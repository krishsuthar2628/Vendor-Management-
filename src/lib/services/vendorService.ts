const API_BASE = '/api/vendors'

function getAuthHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  }
}

export interface VendorData {
  id?: string
  name: string
  email: string
  phone?: string
  company: string
  address?: string
  city?: string
  state?: string
  country?: string
  zipCode?: string
  taxId?: string
  category?: string
  rating?: number
  status?: string
  paymentTerms?: string
  notes?: string
}

export interface VendorListResponse {
  vendors: VendorData[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export const vendorService = {
  async getAll(token: string, params?: {
    search?: string
    status?: string
    category?: string
    page?: number
    limit?: number
  }): Promise<VendorListResponse> {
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
      throw new Error(data.error || 'Failed to fetch vendors')
    }

    return res.json()
  },

  async getById(token: string, id: string): Promise<{ vendor: VendorData & { quotations: unknown[]; purchaseOrders: unknown[] } }> {
    const res = await fetch(`${API_BASE}/${id}`, {
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to fetch vendor')
    }

    return res.json()
  },

  async create(token: string, data: Omit<VendorData, 'id'>): Promise<{ vendor: VendorData }> {
    const res = await fetch(API_BASE, {
      method: 'POST',
      headers: getAuthHeaders(token),
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const errorData = await res.json()
      throw new Error(errorData.error || 'Failed to create vendor')
    }

    return res.json()
  },

  async update(token: string, id: string, data: Partial<VendorData>): Promise<{ vendor: VendorData }> {
    const res = await fetch(`${API_BASE}/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(token),
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const errorData = await res.json()
      throw new Error(errorData.error || 'Failed to update vendor')
    }

    return res.json()
  },

  async delete(token: string, id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to delete vendor')
    }
  },
}
