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

    // Run all count queries in parallel
    const [
      totalVendors,
      activeVendors,
      totalRFQs,
      activeRFQs,
      totalQuotations,
      pendingQuotations,
      totalPOs,
      openPOs,
      totalInvoices,
      pendingInvoices,
      overdueInvoices,
      paidInvoices,
      pendingApprovals,
      recentActivities,
      totalSpendResult,
      poValueResult,
    ] = await Promise.all([
      db.vendor.count(),
      db.vendor.count({ where: { status: 'active' } }),
      db.rfq.count(),
      db.rfq.count({ where: { status: { in: ['published', 'in_review'] } } }),
      db.quotation.count(),
      db.quotation.count({ where: { status: 'submitted' } }),
      db.purchaseOrder.count(),
      db.purchaseOrder.count({ where: { status: { in: ['draft', 'issued', 'in_progress'] } } }),
      db.invoice.count(),
      db.invoice.count({ where: { status: { in: ['pending', 'approved'] } } }),
      db.invoice.count({ where: { status: 'overdue' } }),
      db.invoice.count({ where: { status: 'paid' } }),
      db.approval.count({ where: { status: 'pending' } }),

      // Recent 8 activities with user info
      db.activity.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { name: true, role: true } } },
      }),

      // Total spend from paid invoices
      db.invoice.findMany({
        where: { status: 'paid' },
        select: { totalAmount: true },
      }),

      // Total PO value
      db.purchaseOrder.findMany({
        select: { totalPrice: true },
      }),
    ])

    const totalSpend = totalSpendResult.reduce((sum, i) => sum + i.totalAmount, 0)
    const totalPOValue = poValueResult.reduce((sum, p) => sum + p.totalPrice, 0)

    // Pending approvals with RFQ details
    const pendingApprovalItems = await db.approval.findMany({
      where: { status: 'pending' },
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        rfq: { select: { title: true, budget: true, category: true } },
        user: { select: { name: true } },
      },
    })

    // Workflow status counts
    const [rfqDraft, rfqPublished, rfqInReview, rfqApproved, rfqCompleted] = await Promise.all([
      db.rfq.count({ where: { status: 'draft' } }),
      db.rfq.count({ where: { status: 'published' } }),
      db.rfq.count({ where: { status: 'in_review' } }),
      db.rfq.count({ where: { status: 'approved' } }),
      db.rfq.count({ where: { status: 'completed' } }),
    ])

    const [poDraft, poIssued, poInProgress, poDelivered, poCompleted] = await Promise.all([
      db.purchaseOrder.count({ where: { status: 'draft' } }),
      db.purchaseOrder.count({ where: { status: 'issued' } }),
      db.purchaseOrder.count({ where: { status: 'in_progress' } }),
      db.purchaseOrder.count({ where: { status: 'delivered' } }),
      db.purchaseOrder.count({ where: { status: 'completed' } }),
    ])

    // RFQ budget total for cost savings calc
    const rfqBudgetResult = await db.rfq.findMany({ select: { budget: true } })
    const totalBudget = rfqBudgetResult.reduce((sum, r) => sum + (r.budget || 0), 0)
    const costSavings = totalBudget > totalPOValue ? totalBudget - totalPOValue : 0

    // Avg quotation response days
    const quotationDates = await db.quotation.findMany({
      select: { createdAt: true, rfq: { select: { createdAt: true } } },
    })
    let totalResponseDays = 0
    let responseCount = 0
    quotationDates.forEach(q => {
      const days = (q.createdAt.getTime() - q.rfq.createdAt.getTime()) / (1000 * 60 * 60 * 24)
      if (days >= 0) {
        totalResponseDays += days
        responseCount += 1
      }
    })
    const avgResponseDays = responseCount > 0 ? Math.round((totalResponseDays / responseCount) * 10) / 10 : 0

    // Format recent activities
    const formattedActivities = recentActivities.map(a => ({
      id: a.id,
      action: a.action,
      entity: a.entity,
      entityId: a.entityId,
      details: a.details,
      createdAt: a.createdAt,
      user: a.user,
    }))

    return NextResponse.json({
      stats: {
        totalVendors,
        activeVendors,
        totalRFQs,
        activeRFQs,
        totalQuotations,
        pendingQuotations,
        totalPOs,
        openPOs,
        totalInvoices,
        pendingInvoices,
        overdueInvoices,
        paidInvoices,
        pendingApprovals,
      },
      summary: {
        totalSpend,
        totalPOValue,
        totalBudget,
        costSavings,
        costSavingsPercent: totalBudget > 0 ? Math.round((costSavings / totalBudget) * 100) : 0,
        avgResponseDays,
      },
      recentActivities: formattedActivities,
      pendingApprovals: pendingApprovalItems.map(a => ({
        id: a.id,
        title: a.rfq?.title || 'Unknown RFQ',
        requestedBy: a.user?.name || 'Unknown',
        amount: a.rfq?.budget || 0,
        urgency: a.rfq?.budget && a.rfq.budget > 1000000 ? 'high' : 'medium',
        createdAt: a.createdAt,
      })),
      workflow: {
        rfq: {
          draft: rfqDraft,
          published: rfqPublished,
          inReview: rfqInReview,
          approved: rfqApproved,
          completed: rfqCompleted,
        },
        po: {
          draft: poDraft,
          issued: poIssued,
          inProgress: poInProgress,
          delivered: poDelivered,
          completed: poCompleted,
        },
      },
    })
  } catch (error) {
    console.error('Dashboard API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
