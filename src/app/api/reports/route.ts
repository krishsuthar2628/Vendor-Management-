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

    if (payload.role !== 'admin' && payload.role !== 'manager') {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') || 'procurement-summary'

    switch (type) {
      case 'procurement-summary': {
        const [rfqs, pos, invoices] = await Promise.all([
          db.rfq.findMany({
            select: { id: true, title: true, category: true, budget: true, status: true, createdAt: true, deadline: true },
            orderBy: { createdAt: 'desc' },
            take: 50,
          }),
          db.purchaseOrder.findMany({
            select: {
              id: true, poNumber: true, totalPrice: true, status: true, createdAt: true,
              vendor: { select: { name: true, company: true } },
              rfq: { select: { title: true, category: true } },
            },
            orderBy: { createdAt: 'desc' },
            take: 50,
          }),
          db.invoice.findMany({
            select: {
              id: true, invoiceNumber: true, amount: true, tax: true, totalAmount: true, status: true, dueDate: true, paidDate: true, createdAt: true,
              purchaseOrder: { select: { poNumber: true, vendor: { select: { company: true } } } },
            },
            orderBy: { createdAt: 'desc' },
            take: 50,
          }),
        ])

        const totalBudget = rfqs.reduce((sum, r) => sum + (r.budget || 0), 0)
        const totalPOValue = pos.reduce((sum, p) => sum + p.totalPrice, 0)
        const totalInvoicePaid = invoices.filter(i => i.status === 'paid').reduce((sum, i) => sum + i.totalAmount, 0)
        const totalInvoicePending = invoices.filter(i => i.status === 'pending' || i.status === 'approved').reduce((sum, i) => sum + i.totalAmount, 0)
        const savings = totalBudget - totalPOValue

        return NextResponse.json({
          type: 'procurement-summary',
          generatedAt: new Date().toISOString(),
          summary: {
            totalRFQs: rfqs.length,
            totalPOs: pos.length,
            totalInvoices: invoices.length,
            totalBudget,
            totalPOValue,
            totalInvoicePaid,
            totalInvoicePending,
            savings: savings > 0 ? savings : 0,
            savingsPercent: totalBudget > 0 ? Math.round((Math.max(savings, 0) / totalBudget) * 100) : 0,
          },
          rfqs,
          purchaseOrders: pos,
          invoices,
        })
      }

      case 'vendor-spend': {
        const vendorData = await db.purchaseOrder.findMany({
          select: {
            totalPrice: true,
            status: true,
            vendor: { select: { id: true, name: true, company: true, category: true, rating: true } },
          },
        })

        const vendorMap: Record<string, { name: string; company: string; category: string; rating: number; totalSpend: number; poCount: number; completedPOs: number }> = {}
        vendorData.forEach(po => {
          const vId = po.vendor.id
          if (!vendorMap[vId]) {
            vendorMap[vId] = {
              name: po.vendor.name,
              company: po.vendor.company,
              category: po.vendor.category || 'Uncategorized',
              rating: po.vendor.rating,
              totalSpend: 0,
              poCount: 0,
              completedPOs: 0,
            }
          }
          vendorMap[vId].totalSpend += po.totalPrice
          vendorMap[vId].poCount += 1
          if (po.status === 'completed' || po.status === 'delivered') {
            vendorMap[vId].completedPOs += 1
          }
        })

        const vendors = Object.values(vendorMap).sort((a, b) => b.totalSpend - a.totalSpend)
        const totalSpend = vendors.reduce((sum, v) => sum + v.totalSpend, 0)

        return NextResponse.json({
          type: 'vendor-spend',
          generatedAt: new Date().toISOString(),
          totalSpend,
          vendorCount: vendors.length,
          vendors,
        })
      }

      case 'invoice-aging': {
        const invoices = await db.invoice.findMany({
          where: { status: { in: ['pending', 'approved', 'overdue'] } },
          select: {
            id: true,
            invoiceNumber: true,
            totalAmount: true,
            status: true,
            dueDate: true,
            createdAt: true,
            purchaseOrder: {
              select: {
                poNumber: true,
                vendor: { select: { name: true, company: true } },
              },
            },
          },
          orderBy: { dueDate: 'asc' },
        })

        const now = new Date()
        const aging = invoices.map(inv => {
          const dueDate = inv.dueDate ? new Date(inv.dueDate) : null
          const daysOverdue = dueDate ? Math.max(0, Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24))) : 0
          const daysUntilDue = dueDate ? Math.max(0, Math.floor((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))) : null

          let agingBucket = 'current'
          if (daysOverdue > 90) agingBucket = '91+ days'
          else if (daysOverdue > 60) agingBucket = '61-90 days'
          else if (daysOverdue > 30) agingBucket = '31-60 days'
          else if (daysOverdue > 0) agingBucket = '1-30 days'

          return {
            ...inv,
            daysOverdue,
            daysUntilDue,
            agingBucket,
          }
        })

        const agingSummary: Record<string, { count: number; total: number }> = {
          'current': { count: 0, total: 0 },
          '1-30 days': { count: 0, total: 0 },
          '31-60 days': { count: 0, total: 0 },
          '61-90 days': { count: 0, total: 0 },
          '91+ days': { count: 0, total: 0 },
        }

        aging.forEach(inv => {
          if (agingSummary[inv.agingBucket]) {
            agingSummary[inv.agingBucket].count += 1
            agingSummary[inv.agingBucket].total += inv.totalAmount
          }
        })

        return NextResponse.json({
          type: 'invoice-aging',
          generatedAt: new Date().toISOString(),
          totalOutstanding: aging.reduce((sum, i) => sum + i.totalAmount, 0),
          agingSummary,
          invoices: aging,
        })
      }

      default:
        return NextResponse.json({ error: 'Unknown report type' }, { status: 400 })
    }
  } catch (error) {
    console.error('Get reports error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
