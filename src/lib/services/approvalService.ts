const API_BASE = '/api/approvals'

function getAuthHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  }
}

export interface ApprovalData {
  id?: string
  rfqId: string
  type?: string
  status?: string
  comments?: string
  approvedBy?: string | null
  createdBy?: string
  createdAt?: string
  updatedAt?: string
  rfq?: {
    id: string
    title: string
    category?: string
    budget?: number
    status?: string
  }
  user?: { id: string; name: string; email: string; role?: string }
  approver?: { id: string; name: string; email: string } | null
}

export const approvalService = {
  async getAll(token: string, params?: {
    status?: string
    type?: string
    rfqId?: string
    page?: number
    limit?: number
  }) {
    const searchParams = new URLSearchParams()
    if (params?.status) searchParams.set('status', params.status)
    if (params?.type) searchParams.set('type', params.type)
    if (params?.rfqId) searchParams.set('rfqId', params.rfqId)
    if (params?.page) searchParams.set('page', String(params.page))
    if (params?.limit) searchParams.set('limit', String(params.limit))

    const res = await fetch(`${API_BASE}?${searchParams.toString()}`, {
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to fetch approvals')
    }

    return res.json()
  },

  async getById(token: string, id: string) {
    const res = await fetch(`${API_BASE}/${id}`, {
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to fetch approval')
    }

    return res.json()
  },

  async create(token: string, data: { rfqId: string; type?: string; comments?: string }) {
    const res = await fetch(API_BASE, {
      method: 'POST',
      headers: getAuthHeaders(token),
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const errorData = await res.json()
      throw new Error(errorData.error || 'Failed to create approval')
    }

    return res.json()
  },

  async approve(token: string, id: string, comments?: string) {
    const res = await fetch(`${API_BASE}/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(token),
      body: JSON.stringify({ status: 'approved', comments }),
    })

    if (!res.ok) {
      const errorData = await res.json()
      throw new Error(errorData.error || 'Failed to approve')
    }

    return res.json()
  },

  async reject(token: string, id: string, comments?: string) {
    const res = await fetch(`${API_BASE}/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(token),
      body: JSON.stringify({ status: 'rejected', comments }),
    })

    if (!res.ok) {
      const errorData = await res.json()
      throw new Error(errorData.error || 'Failed to reject')
    }

    return res.json()
  },
}
