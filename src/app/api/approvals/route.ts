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

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || ''
    const type = searchParams.get('type') || ''
    const rfqId = searchParams.get('rfqId') || ''
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const skip = (page - 1) * limit

    const where: Record<string, unknown> = {}

    if (status) {
      where.status = status
    }

    if (type) {
      where.type = type
    }

    if (rfqId) {
      where.rfqId = rfqId
    }

    // Managers can see approvals assigned to them; admins see all
    if (payload.role === 'manager') {
      // Managers see pending approvals and their own decisions
      where.OR = [
        { status: 'pending' },
        { approvedBy: payload.userId },
      ]
      // If status filter is set, override the OR
      if (status) {
        delete where.OR
      }
    }

    const [approvals, total] = await Promise.all([
      db.approval.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          rfq: {
            select: {
              id: true,
              title: true,
              category: true,
              budget: true,
              status: true,
            },
          },
          user: { select: { id: true, name: true, email: true, role: true } },
          approver: { select: { id: true, name: true, email: true } },
        },
      }),
      db.approval.count({ where }),
    ])

    return NextResponse.json({
      approvals,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    console.error('Get approvals error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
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

    // Only admin and procurement_officer can create approval requests
    if (payload.role !== 'admin' && payload.role !== 'procurement_officer') {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const body = await request.json()
    const { rfqId, type, comments } = body

    if (!rfqId) {
      return NextResponse.json({ error: 'RFQ ID is required' }, { status: 400 })
    }

    // Verify RFQ exists
    const rfq = await db.rfq.findUnique({ where: { id: rfqId } })
    if (!rfq) {
      return NextResponse.json({ error: 'RFQ not found' }, { status: 404 })
    }

    // Check if there's already a pending approval for this RFQ
    const existingPending = await db.approval.findFirst({
      where: { rfqId, status: 'pending' },
    })

    if (existingPending) {
      return NextResponse.json({ error: 'A pending approval already exists for this RFQ' }, { status: 409 })
    }

    const approval = await db.approval.create({
      data: {
        rfqId,
        type: type || 'rfq',
        status: 'pending',
        comments: comments || null,
        createdBy: payload.userId,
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

    // Update RFQ status to in_review
    await db.rfq.update({
      where: { id: rfqId },
      data: { status: 'in_review' },
    })

    // Log activity
    await db.activity.create({
      data: {
        userId: payload.userId,
        action: 'submitted_approval',
        entity: 'approval',
        entityId: approval.id,
        details: `Submitted approval request for RFQ: ${rfq.title}`,
      },
    })

    return NextResponse.json({ approval }, { status: 201 })
  } catch (error) {
    console.error('Create approval error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
