import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyToken } from '@/lib/auth'

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.split(' ')[1]
    const payload = verifyToken(token)
    if (!payload) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    // Only admin and manager can view analytics
    if (payload.role !== 'admin' && payload.role !== 'manager') {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const period = searchParams.get('period') || '6months'

    // Calculate date range based on period
    const now = new Date()
    let startDate: Date
    switch (period) {
      case '3months':
        startDate = new Date(now.getFullYear(), now.getMonth() - 3, 1)
        break
      case '12months':
        startDate = new Date(now.getFullYear() - 1, now.getMonth(), 1)
        break
      case '6months':
      default:
        startDate = new Date(now.getFullYear(), now.getMonth() - 6, 1)
        break
    }

    // 1. Overview stats - use simple count queries
    const totalVendors = await db.vendor.count()
    const activeVendors = await db.vendor.count({ where: { status: 'active' } })
    const totalRFQs = await db.rfq.count()
    const totalQuotations = await db.quotation.count()
    const totalPOs = await db.purchaseOrder.count()
    const totalInvoices = await db.invoice.count()
    const paidInvoices = await db.invoice.count({ where: { status: 'paid' } })
    const pendingInvoices = await db.invoice.count({ where: { status: 'pending' } })
    const overdueInvoices = await db.invoice.count({ where: { status: 'overdue' } })

    // Total spend from paid invoices
    const paidInvoiceData = await db.invoice.findMany({
      where: { status: 'paid' },
      select: { totalAmount: true },
    })
    const totalSpend = paidInvoiceData.reduce((sum, inv) => sum + inv.totalAmount, 0)

    // 2. Spend by category
    const rfqs = await db.rfq.findMany({
      where: { createdAt: { gte: startDate } },
      select: { category: true, budget: true },
    })
    const categorySpend: Record<string, number> = {}
    rfqs.forEach(rfq => {
      const cat = rfq.category || 'Uncategorized'
      categorySpend[cat] = (categorySpend[cat] || 0) + (rfq.budget || 0)
    })

    // 3. Monthly spend trend (from paid invoices)
    const paidInvoicesWithDates = await db.invoice.findMany({
      where: {
        status: 'paid',
        paidDate: { gte: startDate },
      },
      select: { totalAmount: true, paidDate: true },
    })
    const monthlySpend: Record<string, number> = {}
    paidInvoicesWithDates.forEach(inv => {
      if (inv.paidDate) {
        const key = `${inv.paidDate.getFullYear()}-${String(inv.paidDate.getMonth() + 1).padStart(2, '0')}`
        monthlySpend[key] = (monthlySpend[key] || 0) + inv.totalAmount
      }
    })

    // 4. Vendor performance - top vendors by PO value
    const vendorPOData = await db.purchaseOrder.findMany({
      where: { createdAt: { gte: startDate }, status: { in: ['completed', 'delivered'] } },
      select: {
        vendor: { select: { id: true, name: true, company: true, rating: true } },
        totalPrice: true,
      },
    })
    const vendorPerformance: Record<string, { name: string; company: string; totalValue: number; poCount: number; rating: number }> = {}
    vendorPOData.forEach(po => {
      const vId = po.vendor.id
      if (!vendorPerformance[vId]) {
        vendorPerformance[vId] = {
          name: po.vendor.name,
          company: po.vendor.company,
          totalValue: 0,
          poCount: 0,
          rating: po.vendor.rating,
        }
      }
      vendorPerformance[vId].totalValue += po.totalPrice
      vendorPerformance[vId].poCount += 1
    })

    // 5. RFQ status distribution - use findMany instead of groupBy
    const allRFQs = await db.rfq.findMany({ select: { status: true } })
    const rfqStatusMap: Record<string, number> = {}
    allRFQs.forEach(r => { rfqStatusMap[r.status] = (rfqStatusMap[r.status] || 0) + 1 })
    const rfqStatusDistribution = Object.entries(rfqStatusMap).map(([status, count]) => ({ status, count }))

    // 6. PO status distribution
    const allPOs = await db.purchaseOrder.findMany({ select: { status: true, totalPrice: true } })
    const poStatusMap: Record<string, { count: number; value: number }> = {}
    allPOs.forEach(p => {
      if (!poStatusMap[p.status]) poStatusMap[p.status] = { count: 0, value: 0 }
      poStatusMap[p.status].count += 1
      poStatusMap[p.status].value += p.totalPrice
    })
    const poStatusDistribution = Object.entries(poStatusMap).map(([status, data]) => ({ status, count: data.count, value: data.value }))

    // 7. Invoice status distribution
    const allInvoices = await db.invoice.findMany({ select: { status: true, totalAmount: true } })
    const invoiceStatusMap: Record<string, { count: number; value: number }> = {}
    allInvoices.forEach(i => {
      if (!invoiceStatusMap[i.status]) invoiceStatusMap[i.status] = { count: 0, value: 0 }
      invoiceStatusMap[i.status].count += 1
      invoiceStatusMap[i.status].value += i.totalAmount
    })
    const invoiceStatusDistribution = Object.entries(invoiceStatusMap).map(([status, data]) => ({ status, count: data.count, value: data.value }))

    // 8. Monthly RFQ trend
    const rfqTrendData = await db.rfq.findMany({
      where: { createdAt: { gte: startDate } },
      select: { createdAt: true },
    })
    const monthlyRFQs: Record<string, number> = {}
    rfqTrendData.forEach(rfq => {
      const key = `${rfq.createdAt.getFullYear()}-${String(rfq.createdAt.getMonth() + 1).padStart(2, '0')}`
      monthlyRFQs[key] = (monthlyRFQs[key] || 0) + 1
    })

    // 9. Monthly PO trend
    const poTrendData = await db.purchaseOrder.findMany({
      where: { createdAt: { gte: startDate } },
      select: { createdAt: true, totalPrice: true },
    })
    const monthlyPOs: Record<string, { count: number; value: number }> = {}
    poTrendData.forEach(po => {
      const key = `${po.createdAt.getFullYear()}-${String(po.createdAt.getMonth() + 1).padStart(2, '0')}`
      if (!monthlyPOs[key]) monthlyPOs[key] = { count: 0, value: 0 }
      monthlyPOs[key].count += 1
      monthlyPOs[key].value += po.totalPrice
    })

    // 10. Average quotation response time (in days)
    const quotationsWithDates = await db.quotation.findMany({
      where: { createdAt: { gte: startDate } },
      select: { rfq: { select: { createdAt: true } }, createdAt: true },
    })
    let totalResponseDays = 0
    let responseCount = 0
    quotationsWithDates.forEach(q => {
      const days = (q.createdAt.getTime() - q.rfq.createdAt.getTime()) / (1000 * 60 * 60 * 24)
      if (days >= 0) {
        totalResponseDays += days
        responseCount += 1
      }
    })
    const avgResponseDays = responseCount > 0 ? Math.round((totalResponseDays / responseCount) * 10) / 10 : 0

    return NextResponse.json({
      overview: {
        totalVendors,
        activeVendors,
        totalRFQs,
        totalQuotations,
        totalPOs,
        totalInvoices,
        totalSpend,
        paidInvoices,
        pendingInvoices,
        overdueInvoices,
        avgResponseDays,
      },
      categorySpend: Object.entries(categorySpend).map(([name, value]) => ({ name, value })),
      monthlySpend: Object.entries(monthlySpend)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, amount]) => ({ month, amount })),
      vendorPerformance: Object.values(vendorPerformance)
        .sort((a, b) => b.totalValue - a.totalValue)
        .slice(0, 10),
      rfqStatusDistribution,
      poStatusDistribution,
      invoiceStatusDistribution,
      monthlyRFQTrend: Object.entries(monthlyRFQs)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, count]) => ({ month, count })),
      monthlyPOTrend: Object.entries(monthlyPOs)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, data]) => ({ month, count: data.count, value: data.value })),
    })
  } catch (error) {
    console.error('Get analytics error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
