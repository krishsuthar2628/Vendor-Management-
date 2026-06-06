const API_BASE = '/api/analytics'
const REPORTS_BASE = '/api/reports'

function getAuthHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  }
}

export interface AnalyticsOverview {
  totalVendors: number
  activeVendors: number
  totalRFQs: number
  totalQuotations: number
  totalPOs: number
  totalInvoices: number
  totalSpend: number
  paidInvoices: number
  pendingInvoices: number
  overdueInvoices: number
  avgResponseDays: number
}

export interface CategorySpend {
  name: string
  value: number
}

export interface MonthlySpend {
  month: string
  amount: number
}

export interface VendorPerformance {
  name: string
  company: string
  totalValue: number
  poCount: number
  rating: number
}

export interface StatusDistribution {
  status: string
  count: number
  value?: number
}

export interface MonthlyTrend {
  month: string
  count: number
  value?: number
}

export interface AnalyticsData {
  overview: AnalyticsOverview
  categorySpend: CategorySpend[]
  monthlySpend: MonthlySpend[]
  vendorPerformance: VendorPerformance[]
  rfqStatusDistribution: StatusDistribution[]
  poStatusDistribution: StatusDistribution[]
  invoiceStatusDistribution: StatusDistribution[]
  monthlyRFQTrend: MonthlyTrend[]
  monthlyPOTrend: MonthlyTrend[]
}

export interface ReportData {
  type: string
  generatedAt: string
  [key: string]: unknown
}

export const analyticsService = {
  async getAnalytics(token: string, period?: string): Promise<AnalyticsData> {
    const params = new URLSearchParams()
    if (period) params.set('period', period)

    const res = await fetch(`${API_BASE}?${params.toString()}`, {
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to fetch analytics')
    }

    return res.json()
  },

  async getReport(token: string, type: string): Promise<ReportData> {
    const params = new URLSearchParams()
    params.set('type', type)

    const res = await fetch(`${REPORTS_BASE}?${params.toString()}`, {
      headers: getAuthHeaders(token),
    })

    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'Failed to fetch report')
    }

    return res.json()
  },
}
