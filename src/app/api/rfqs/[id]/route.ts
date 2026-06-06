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

    const rfq = await db.rfq.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true } },
        quotations: {
          include: {
            vendor: { select: { id: true, name: true, company: true, rating: true } },
            user: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
        approvals: {
          include: {
            approver: { select: { id: true, name: true } },
            user: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
        purchaseOrders: {
          take: 5,
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!rfq) {
      return NextResponse.json({ error: 'RFQ not found' }, { status: 404 })
    }

    return NextResponse.json({ rfq })
  } catch (error) {
    console.error('Get RFQ error:', error)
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

    const { id } = await params
    const body = await request.json()

    const existing = await db.rfq.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'RFQ not found' }, { status: 404 })
    }

    // Prepare update data
    const updateData: Record<string, unknown> = {}
    if (body.title !== undefined) updateData.title = body.title
    if (body.description !== undefined) updateData.description = body.description
    if (body.category !== undefined) updateData.category = body.category
    if (body.deadline !== undefined) updateData.deadline = body.deadline ? new Date(body.deadline) : null
    if (body.budget !== undefined) updateData.budget = body.budget ? parseFloat(String(body.budget)) : null
    if (body.status !== undefined) updateData.status = body.status

    if (body.items !== undefined) {
      try {
        const parsed = typeof body.items === 'string' ? JSON.parse(body.items) : body.items
        updateData.items = JSON.stringify(parsed)
      } catch {
        return NextResponse.json({ error: 'Invalid items format' }, { status: 400 })
      }
    }

    const rfq = await db.rfq.update({
      where: { id },
      data: updateData,
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    })

    // Log activity
    await db.activity.create({
      data: {
        userId: payload.userId,
        action: 'updated',
        entity: 'rfq',
        entityId: rfq.id,
        details: `Updated RFQ: ${rfq.title} (status: ${rfq.status})`,
      },
    })

    return NextResponse.json({ rfq })
  } catch (error) {
    console.error('Update RFQ error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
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

    if (payload.role !== 'admin' && payload.role !== 'procurement_officer') {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const { id } = await params
    const existing = await db.rfq.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'RFQ not found' }, { status: 404 })
    }

    await db.rfq.delete({ where: { id } })

    await db.activity.create({
      data: {
        userId: payload.userId,
        action: 'deleted',
        entity: 'rfq',
        entityId: id,
        details: `Deleted RFQ: ${existing.title}`,
      },
    })

    return NextResponse.json({ message: 'RFQ deleted successfully' })
  } catch (error) {
    console.error('Delete RFQ error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
