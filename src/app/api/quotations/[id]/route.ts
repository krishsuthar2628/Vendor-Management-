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

    const quotation = await db.quotation.findUnique({
      where: { id },
      include: {
        rfq: { select: { id: true, title: true, category: true, deadline: true, budget: true } },
        vendor: { select: { id: true, name: true, company: true, rating: true, email: true, phone: true } },
        user: { select: { id: true, name: true } },
        purchaseOrders: { take: 5, orderBy: { createdAt: 'desc' } },
      },
    })

    if (!quotation) {
      return NextResponse.json({ error: 'Quotation not found' }, { status: 404 })
    }

    return NextResponse.json({ quotation })
  } catch (error) {
    console.error('Get quotation error:', error)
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

    const existing = await db.quotation.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Quotation not found' }, { status: 404 })
    }

    const updateData: Record<string, unknown> = {}
    if (body.items !== undefined) {
      try {
        const parsed = typeof body.items === 'string' ? JSON.parse(body.items) : body.items
        updateData.items = JSON.stringify(parsed)
      } catch {
        return NextResponse.json({ error: 'Invalid items format' }, { status: 400 })
      }
    }
    if (body.totalPrice !== undefined) updateData.totalPrice = parseFloat(String(body.totalPrice))
    if (body.deliveryDays !== undefined) updateData.deliveryDays = parseInt(String(body.deliveryDays))
    if (body.validUntil !== undefined) updateData.validUntil = body.validUntil ? new Date(body.validUntil) : null
    if (body.terms !== undefined) updateData.terms = body.terms
    if (body.notes !== undefined) updateData.notes = body.notes
    if (body.status !== undefined) updateData.status = body.status

    const quotation = await db.quotation.update({
      where: { id },
      data: updateData,
      include: {
        rfq: { select: { id: true, title: true } },
        vendor: { select: { id: true, name: true, company: true } },
      },
    })

    // Log activity
    await db.activity.create({
      data: {
        userId: payload.userId,
        action: 'updated',
        entity: 'quotation',
        entityId: quotation.id,
        details: `Updated quotation for ${quotation.rfq.title} - Status: ${quotation.status}`,
      },
    })

    return NextResponse.json({ quotation })
  } catch (error) {
    console.error('Update quotation error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
