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
    const vendorId = searchParams.get('vendorId') || ''
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const skip = (page - 1) * limit

    const where: Record<string, unknown> = {}

    if (search) {
      where.OR = [
        { poNumber: { contains: search } },
        { quotation: { rfq: { title: { contains: search } } } },
      ]
    }

    if (status) {
      where.status = status
    }

    if (vendorId) {
      where.vendorId = vendorId
    }

    // Vendors can only see their own POs
    if (payload.role === 'vendor') {
      const vendor = await db.vendor.findFirst({ where: { email: payload.email } })
      if (vendor) {
        where.vendorId = vendor.id
      }
    }

    const [purchaseOrders, total] = await Promise.all([
      db.purchaseOrder.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          quotation: {
            select: {
              id: true,
              rfq: { select: { id: true, title: true, category: true } },
            },
          },
          rfq: { select: { id: true, title: true, category: true } },
          vendor: { select: { id: true, name: true, company: true, rating: true } },
          user: { select: { id: true, name: true, email: true } },
          approver: { select: { id: true, name: true, email: true } },
        },
      }),
      db.purchaseOrder.count({ where }),
    ])

    return NextResponse.json({
      purchaseOrders,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    console.error('Get purchase orders error:', error)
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

    // Only admin and procurement_officer can create POs
    if (payload.role !== 'admin' && payload.role !== 'procurement_officer') {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const body = await request.json()
    const { quotationId, rfqId, vendorId, items, totalPrice, paymentTerms, deliveryDate, status: poStatus } = body

    if (!quotationId || !rfqId || !vendorId) {
      return NextResponse.json({ error: 'Quotation, RFQ, and Vendor are required' }, { status: 400 })
    }

    // Verify quotation exists and is accepted
    const quotation = await db.quotation.findUnique({
      where: { id: quotationId },
      include: { rfq: { select: { id: true, title: true, status: true } } },
    })

    if (!quotation) {
      return NextResponse.json({ error: 'Quotation not found' }, { status: 404 })
    }

    // Verify vendor
    const vendor = await db.vendor.findUnique({ where: { id: vendorId } })
    if (!vendor) {
      return NextResponse.json({ error: 'Vendor not found' }, { status: 404 })
    }

    // Validate items
    let itemsJson: string
    if (items) {
      try {
        const parsed = typeof items === 'string' ? JSON.parse(items) : items
        itemsJson = JSON.stringify(parsed)
      } catch {
        return NextResponse.json({ error: 'Invalid items format' }, { status: 400 })
      }
    } else {
      itemsJson = quotation.items
    }

    // Generate PO number: PO-YYYYMMDD-XXXX
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    const countToday = await db.purchaseOrder.count({
      where: {
        poNumber: { startsWith: `PO-${dateStr}` },
      },
    })
    const poNumber = `PO-${dateStr}-${String(countToday + 1).padStart(4, '0')}`

    const finalTotalPrice = totalPrice ?? quotation.totalPrice

    const purchaseOrder = await db.purchaseOrder.create({
      data: {
        quotationId,
        rfqId,
        vendorId,
        poNumber,
        items: itemsJson,
        totalPrice: parseFloat(String(finalTotalPrice)),
        status: poStatus || 'draft',
        paymentTerms: paymentTerms || vendor.paymentTerms || null,
        deliveryDate: deliveryDate ? new Date(deliveryDate) : null,
        createdBy: payload.userId,
      },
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
      },
    })

    // Update quotation status
    await db.quotation.update({
      where: { id: quotationId },
      data: { status: 'accepted' },
    })

    // Log activity
    await db.activity.create({
      data: {
        userId: payload.userId,
        action: 'created_po',
        entity: 'purchase_order',
        entityId: purchaseOrder.id,
        details: `Created PO ${poNumber} from quotation for ${quotation.rfq.title} - Vendor: ${vendor.name}`,
      },
    })

    return NextResponse.json({ purchaseOrder }, { status: 201 })
  } catch (error) {
    console.error('Create purchase order error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
