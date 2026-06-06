import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyToken } from '@/lib/auth'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params

    const approval = await db.approval.findUnique({
      where: { id },
      include: {
        rfq: {
          select: {
            id: true,
            title: true,
            category: true,
            budget: true,
            status: true,
            deadline: true,
            items: true,
            quotations: {
              include: {
                vendor: { select: { id: true, name: true, company: true, rating: true } },
              },
            },
          },
        },
        user: { select: { id: true, name: true, email: true, role: true } },
        approver: { select: { id: true, name: true, email: true } },
      },
    })

    if (!approval) {
      return NextResponse.json({ error: 'Approval not found' }, { status: 404 })
    }

    return NextResponse.json({ approval })
  } catch (error) {
    console.error('Get approval error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    // Only admin and manager can approve/reject
    if (payload.role !== 'admin' && payload.role !== 'manager') {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json()
    const { status, comments } = body

    if (!status || !['approved', 'rejected'].includes(status)) {
      return NextResponse.json({ error: 'Status must be "approved" or "rejected"' }, { status: 400 })
    }

    const existing = await db.approval.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Approval not found' }, { status: 404 })
    }

    if (existing.status !== 'pending') {
      return NextResponse.json({ error: 'Approval has already been processed' }, { status: 400 })
    }

    const approval = await db.approval.update({
      where: { id },
      data: {
        status,
        comments: comments || existing.comments,
        approvedBy: payload.userId,
      },
      include: {
        rfq: {
          select: {
            id: true,
            title: true,
            category: true,
            budget: true,
          },
        },
        user: { select: { id: true, name: true, email: true } },
        approver: { select: { id: true, name: true, email: true } },
      },
    })

    // Update RFQ status based on approval
    if (status === 'approved') {
      await db.rfq.update({
        where: { id: existing.rfqId },
        data: { status: 'approved' },
      })
    } else if (status === 'rejected') {
      await db.rfq.update({
        where: { id: existing.rfqId },
        data: { status: 'rejected' },
      })
    }

    // Log activity
    await db.activity.create({
      data: {
        userId: payload.userId,
        action: status === 'approved' ? 'approved' : 'rejected',
        entity: 'approval',
        entityId: approval.id,
        details: `${status === 'approved' ? 'Approved' : 'Rejected'} request for RFQ: ${approval.rfq.title}${comments ? ` - ${comments}` : ''}`,
      },
    })

    return NextResponse.json({ approval })
  } catch (error) {
    console.error('Update approval error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
