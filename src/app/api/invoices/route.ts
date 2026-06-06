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
    const search = searchParams.get('search') || ''
    const status = searchParams.get('status') || ''
    const purchaseOrderId = searchParams.get('purchaseOrderId') || ''
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const skip = (page - 1) * limit

    const where: Record<string, unknown> = {}

    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search } },
        { purchaseOrder: { poNumber: { contains: search } } },
        { purchaseOrder: { vendor: { company: { contains: search } } } },
      ]
    }

    if (status) {
      where.status = status
    }

    if (purchaseOrderId) {
      where.purchaseOrderId = purchaseOrderId
    }

    // Vendors can only see their own invoices
    if (payload.role === 'vendor') {
      const vendor = await db.vendor.findFirst({ where: { email: payload.email } })
      if (vendor) {
        where.purchaseOrder = { ...(where.purchaseOrder as object || {}), vendorId: vendor.id }
      }
    }

    const [invoices, total] = await Promise.all([
      db.invoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          purchaseOrder: {
            select: {
              id: true,
              poNumber: true,
              vendor: { select: { id: true, name: true, company: true, rating: true } },
              rfq: { select: { id: true, title: true, category: true } },
            },
          },
          user: { select: { id: true, name: true, email: true } },
        },
      }),
      db.invoice.count({ where }),
    ])

    return NextResponse.json({
      invoices,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    console.error('Get invoices error:', error)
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

    if (payload.role !== 'admin' && payload.role !== 'procurement_officer') {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const body = await request.json()
    const { purchaseOrderId, amount, tax, totalAmount, dueDate, status: invoiceStatus } = body

    if (!purchaseOrderId || amount === undefined) {
      return NextResponse.json({ error: 'Purchase order and amount are required' }, { status: 400 })
    }

    // Verify purchase order exists
    const purchaseOrder = await db.purchaseOrder.findUnique({
      where: { id: purchaseOrderId },
      include: {
        vendor: { select: { id: true, name: true, company: true } },
        rfq: { select: { id: true, title: true } },
      },
    })

    if (!purchaseOrder) {
      return NextResponse.json({ error: 'Purchase order not found' }, { status: 404 })
    }

    // Generate invoice number: INV-YYYYMMDD-XXXX
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    const countToday = await db.invoice.count({
      where: { invoiceNumber: { startsWith: `INV-${dateStr}` } },
    })
    const invoiceNumber = `INV-${dateStr}-${String(countToday + 1).padStart(4, '0')}`

    const parsedAmount = parseFloat(String(amount))
    const parsedTax = parseFloat(String(tax || 0))
    const parsedTotal = totalAmount ? parseFloat(String(totalAmount)) : parsedAmount + parsedTax

    const invoice = await db.invoice.create({
      data: {
        purchaseOrderId,
        invoiceNumber,
        amount: parsedAmount,
        tax: parsedTax,
        totalAmount: parsedTotal,
        status: invoiceStatus || 'pending',
        dueDate: dueDate ? new Date(dueDate) : null,
        createdBy: payload.userId,
      },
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
    await db.activity.create({
      data: {
        userId: payload.userId,
        action: 'created_invoice',
        entity: 'invoice',
        entityId: invoice.id,
        details: `Created invoice ${invoiceNumber} for PO ${purchaseOrder.poNumber} - Vendor: ${purchaseOrder.vendor.company} - Amount: ₹${parsedTotal.toLocaleString('en-IN')}`,
      },
    })

    return NextResponse.json({ invoice }, { status: 201 })
  } catch (error) {
    console.error('Create invoice error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
