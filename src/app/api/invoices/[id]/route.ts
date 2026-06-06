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

    const invoice = await db.invoice.findUnique({
      where: { id },
      include: {
        purchaseOrder: {
          select: {
            id: true,
            poNumber: true,
            items: true,
            totalPrice: true,
            paymentTerms: true,
            deliveryDate: true,
            status: true,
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
            rfq: { select: { id: true, title: true, category: true, description: true } },
          },
        },
        user: { select: { id: true, name: true, email: true } },
      },
    })

    if (!invoice) {
      return NextResponse.json({ error: 'Invoice not found' }, { status: 404 })
    }

    return NextResponse.json({ invoice })
  } catch (error) {
    console.error('Get invoice error:', error)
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

    const existing = await db.invoice.findUnique({
      where: { id },
      include: {
        purchaseOrder: {
          select: {
            id: true,
            poNumber: true,
            vendor: { select: { id: true, name: true, company: true } },
          },
        },
      },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Invoice not found' }, { status: 404 })
    }

    const updateData: Record<string, unknown> = {}

    if (body.status !== undefined) {
      updateData.status = body.status
      // If marking as paid, set paidDate
      if (body.status === 'paid') {
        updateData.paidDate = new Date()
      }
    }

    if (body.amount !== undefined) {
      updateData.amount = parseFloat(String(body.amount))
    }
    if (body.tax !== undefined) {
      updateData.tax = parseFloat(String(body.tax))
    }
    if (body.totalAmount !== undefined) {
      updateData.totalAmount = parseFloat(String(body.totalAmount))
    }
    if (body.dueDate !== undefined) {
      updateData.dueDate = body.dueDate ? new Date(body.dueDate) : null
    }

    const invoice = await db.invoice.update({
      where: { id },
      data: updateData,
      include: {
        purchaseOrder: {
          select: {
            id: true,
            poNumber: true,
            vendor: { select: { id: true, name: true, company: true } },
            rfq: { select: { id: true, title: true, category: true } },
          },
        },
        user: { select: { id: true, name: true, email: true } },
      },
    })

    // Log activity
    const actionMap: Record<string, string> = {
      pending: 'updated_invoice',
      approved: 'approved_invoice',
      paid: 'paid_invoice',
      overdue: 'invoice_overdue',
      disputed: 'disputed_invoice',
      cancelled: 'cancelled_invoice',
    }

    await db.activity.create({
      data: {
        userId: payload.userId,
        action: body.status ? (actionMap[body.status] || 'updated_invoice') : 'updated_invoice',
        entity: 'invoice',
        entityId: invoice.id,
        details: `Updated invoice ${existing.invoiceNumber} - Status: ${invoice.status}`,
      },
    })

    return NextResponse.json({ invoice })
  } catch (error) {
    console.error('Update invoice error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
