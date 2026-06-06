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
    const category = searchParams.get('category') || ''
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const skip = (page - 1) * limit

    const where: Record<string, unknown> = {}

    if (search) {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
        { category: { contains: search } },
      ]
    }

    if (status) {
      where.status = status
    }

    if (category) {
      where.category = category
    }

    // Vendors can only see RFQs that have quotations assigned to them
    if (payload.role === 'vendor') {
      const vendor = await db.vendor.findFirst({ where: { email: payload.email } })
      if (vendor) {
        where.quotations = { some: { vendorId: vendor.id } }
      }
    }

    const [rfqs, total] = await Promise.all([
      db.rfq.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, email: true } },
          quotations: {
            include: {
              vendor: { select: { id: true, name: true, company: true } },
            },
          },
          approvals: {
            take: 1,
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
      db.rfq.count({ where }),
    ])

    return NextResponse.json({
      rfqs,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    console.error('Get RFQs error:', error)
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
    const { title, description, category, deadline, budget, items, status: rfqStatus } = body

    if (!title) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 })
    }

    // Validate items is valid JSON if provided
    let itemsJson = '[]'
    if (items) {
      try {
        const parsed = typeof items === 'string' ? JSON.parse(items) : items
        itemsJson = JSON.stringify(parsed)
      } catch {
        return NextResponse.json({ error: 'Invalid items format' }, { status: 400 })
      }
    }

    const rfq = await db.rfq.create({
      data: {
        title,
        description: description || null,
        category: category || null,
        deadline: deadline ? new Date(deadline) : null,
        budget: budget ? parseFloat(String(budget)) : null,
        items: itemsJson,
        status: rfqStatus || 'draft',
        createdBy: payload.userId,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    })

    // Log activity
    await db.activity.create({
      data: {
        userId: payload.userId,
        action: 'created',
        entity: 'rfq',
        entityId: rfq.id,
        details: `Created RFQ: ${rfq.title}`,
      },
    })

    return NextResponse.json({ rfq }, { status: 201 })
  } catch (error) {
    console.error('Create RFQ error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
