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
    const rfqId = searchParams.get('rfqId') || ''
    const vendorId = searchParams.get('vendorId') || ''
    const status = searchParams.get('status') || ''
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const skip = (page - 1) * limit

    const where: Record<string, unknown> = {}

    if (rfqId) {
      where.rfqId = rfqId
    }

    if (vendorId) {
      where.vendorId = vendorId
    }

    if (status) {
      where.status = status
    }

    // Vendors can only see their own quotations
    if (payload.role === 'vendor') {
      const vendor = await db.vendor.findFirst({ where: { email: payload.email } })
      if (vendor) {
        where.vendorId = vendor.id
      }
    }

    // Exclude pending (unfilled) quotations from list view
    if (!status) {
      where.NOT = { status: 'pending' }
    }

    const [quotations, total] = await Promise.all([
      db.quotation.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          rfq: { select: { id: true, title: true, category: true, deadline: true } },
          vendor: { select: { id: true, name: true, company: true, rating: true } },
          user: { select: { id: true, name: true } },
        },
      }),
      db.quotation.count({ where }),
    ])

    return NextResponse.json({
      quotations,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    console.error('Get quotations error:', error)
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

    const body = await request.json()
    const { rfqId, vendorId, items, totalPrice, deliveryDays, validUntil, terms, notes } = body

    if (!rfqId || !vendorId || !items || totalPrice === undefined) {
      return NextResponse.json({ error: 'RFQ, vendor, items, and total price are required' }, { status: 400 })
    }

    // Validate items
    let itemsJson: string
    try {
      const parsed = typeof items === 'string' ? JSON.parse(items) : items
      itemsJson = JSON.stringify(parsed)
    } catch {
      return NextResponse.json({ error: 'Invalid items format' }, { status: 400 })
    }

    // Check if quotation already exists for this vendor+RFQ
    const existing = await db.quotation.findFirst({
      where: { rfqId, vendorId },
    })

    if (existing && existing.status !== 'pending') {
      return NextResponse.json({ error: 'Quotation already submitted for this RFQ' }, { status: 409 })
    }

    let quotation

    if (existing && existing.status === 'pending') {
      // Update the pending quotation
      quotation = await db.quotation.update({
        where: { id: existing.id },
        data: {
          items: itemsJson,
          totalPrice: parseFloat(String(totalPrice)),
          deliveryDays: deliveryDays ? parseInt(String(deliveryDays)) : null,
          validUntil: validUntil ? new Date(validUntil) : null,
          terms: terms || null,
          notes: notes || null,
          status: 'submitted',
          createdBy: payload.userId,
        },
        include: {
          rfq: { select: { id: true, title: true } },
          vendor: { select: { id: true, name: true, company: true } },
        },
      })
    } else {
      // Create new quotation
      quotation = await db.quotation.create({
        data: {
          rfqId,
          vendorId,
          items: itemsJson,
          totalPrice: parseFloat(String(totalPrice)),
          deliveryDays: deliveryDays ? parseInt(String(deliveryDays)) : null,
          validUntil: validUntil ? new Date(validUntil) : null,
          terms: terms || null,
          notes: notes || null,
          status: 'submitted',
          createdBy: payload.userId,
        },
        include: {
          rfq: { select: { id: true, title: true } },
          vendor: { select: { id: true, name: true, company: true } },
        },
      })
    }

    // Log activity
    await db.activity.create({
      data: {
        userId: payload.userId,
        action: 'submitted',
        entity: 'quotation',
        entityId: quotation.id,
        details: `Submitted quotation for RFQ: ${quotation.rfq.title} by ${quotation.vendor.name}`,
      },
    })

    return NextResponse.json({ quotation }, { status: 201 })
  } catch (error) {
    console.error('Create quotation error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
