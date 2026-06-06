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

    const purchaseOrder = await db.purchaseOrder.findUnique({
      where: { id },
      include: {
        quotation: {
          select: {
            id: true,
            items: true,
            totalPrice: true,
            deliveryDays: true,
            terms: true,
            validUntil: true,
            rfq: {
              select: {
                id: true,
                title: true,
                category: true,
                description: true,
                budget: true,
              },
            },
          },
        },
        rfq: {
          select: {
            id: true,
            title: true,
            category: true,
            description: true,
            budget: true,
          },
        },
        vendor: {
          select: {
            id: true,
            name: true,
            company: true,
            email: true,
            phone: true,
            address: true,
            city: true,
            state: true,
            country: true,
            rating: true,
            paymentTerms: true,
          },
        },
        user: { select: { id: true, name: true, email: true } },
        approver: { select: { id: true, name: true, email: true } },
        invoices: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    })

    if (!purchaseOrder) {
      return NextResponse.json({ error: 'Purchase order not found' }, { status: 404 })
    }

    return NextResponse.json({ purchaseOrder })
  } catch (error) {
    console.error('Get purchase order error:', error)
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

    const existing = await db.purchaseOrder.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Purchase order not found' }, { status: 404 })
    }

    const updateData: Record<string, unknown> = {}

    if (body.status !== undefined) {
      updateData.status = body.status

      // If status changes to "issued", set approvedBy
      if (body.status === 'issued' && !existing.approvedBy) {
        updateData.approvedBy = payload.userId
      }
    }

    if (body.items !== undefined) {
      try {
        const parsed = typeof body.items === 'string' ? JSON.parse(body.items) : body.items
        updateData.items = JSON.stringify(parsed)
      } catch {
        return NextResponse.json({ error: 'Invalid items format' }, { status: 400 })
      }
    }

    if (body.totalPrice !== undefined) updateData.totalPrice = parseFloat(String(body.totalPrice))
    if (body.paymentTerms !== undefined) updateData.paymentTerms = body.paymentTerms
    if (body.deliveryDate !== undefined) updateData.deliveryDate = body.deliveryDate ? new Date(body.deliveryDate) : null

    const purchaseOrder = await db.purchaseOrder.update({
      where: { id },
      data: updateData,
      include: {
        quotation: {
          select: {
            id: true,
            rfq: { select: { id: true, title: true } },
          },
        },
        rfq: { select: { id: true, title: true, category: true } },
        vendor: { select: { id: true, name: true, company: true } },
        user: { select: { id: true, name: true, email: true } },
        approver: { select: { id: true, name: true, email: true } },
      },
    })

    // Log activity
    const actionMap: Record<string, string> = {
      draft: 'updated_po',
      issued: 'issued_po',
      accepted: 'accepted_po',
      in_progress: 'po_in_progress',
      delivered: 'po_delivered',
      completed: 'completed_po',
      cancelled: 'cancelled_po',
    }

    await db.activity.create({
      data: {
        userId: payload.userId,
        action: body.status ? (actionMap[body.status] || 'updated_po') : 'updated_po',
        entity: 'purchase_order',
        entityId: purchaseOrder.id,
        details: `Updated PO ${existing.poNumber} - Status: ${purchaseOrder.status}`,
      },
    })

    return NextResponse.json({ purchaseOrder })
  } catch (error) {
    console.error('Update purchase order error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
