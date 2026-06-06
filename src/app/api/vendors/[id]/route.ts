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

    const vendor = await db.vendor.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
        quotations: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: {
            rfq: { select: { id: true, title: true } },
          },
        },
        purchaseOrders: {
          take: 10,
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!vendor) {
      return NextResponse.json({ error: 'Vendor not found' }, { status: 404 })
    }

    return NextResponse.json({ vendor })
  } catch (error) {
    console.error('Get vendor error:', error)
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

    const existing = await db.vendor.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Vendor not found' }, { status: 404 })
    }

    // Check email uniqueness if changing
    if (body.email && body.email !== existing.email) {
      const emailTaken = await db.vendor.findUnique({ where: { email: body.email } })
      if (emailTaken) {
        return NextResponse.json({ error: 'Email already in use' }, { status: 409 })
      }
    }

    const vendor = await db.vendor.update({
      where: { id },
      data: {
        name: body.name,
        email: body.email,
        phone: body.phone,
        company: body.company,
        address: body.address,
        city: body.city,
        state: body.state,
        country: body.country,
        zipCode: body.zipCode,
        taxId: body.taxId,
        category: body.category,
        rating: body.rating !== undefined ? body.rating : undefined,
        status: body.status,
        paymentTerms: body.paymentTerms,
        notes: body.notes,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
    })

    // Log activity
    await db.activity.create({
      data: {
        userId: payload.userId,
        action: 'updated',
        entity: 'vendor',
        entityId: vendor.id,
        details: `Updated vendor: ${vendor.name}`,
      },
    })

    return NextResponse.json({ vendor })
  } catch (error) {
    console.error('Update vendor error:', error)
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

    // Only admin can delete vendors
    if (payload.role !== 'admin') {
      return NextResponse.json({ error: 'Only admins can delete vendors' }, { status: 403 })
    }

    const { id } = await params

    const existing = await db.vendor.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Vendor not found' }, { status: 404 })
    }

    await db.vendor.delete({ where: { id } })

    // Log activity
    await db.activity.create({
      data: {
        userId: payload.userId,
        action: 'deleted',
        entity: 'vendor',
        entityId: id,
        details: `Deleted vendor: ${existing.name}`,
      },
    })

    return NextResponse.json({ message: 'Vendor deleted successfully' })
  } catch (error) {
    console.error('Delete vendor error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
