const API_BASE = '/api/activities'

function getAuthHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  }
}

export interface ActivityData {
  id: string
  userId: string
  action: string
  entity: string
  entityId?: string
  details?: string
  createdAt: string
  user?: { id: string; name: string; email: string; role: string }
}

export const activityService = {
  async getAll(token: string, params?: {
    entity?: string
    action?: string
    page?: number
    limit?: number
  }) {
    const searchParams = new URLSearchParams()
    if (params?.entity) searchParams.set('entity', params.entity)
    if (params?.action) searchParams.set('action', params.action)
    if (params?.page) searchParams.set('page', String(params.page))
    if (params?.limit) searchParams.set('limit', String(params.limit))

    const res = await fetch(`${API_BASE}?${searchParams.toString()}`, {
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to fetch activities')
    }

    return res.json()
  },
}
