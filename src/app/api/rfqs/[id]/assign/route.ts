import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyToken } from '@/lib/auth'

export async function POST(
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
    const { vendorIds } = body

    if (!vendorIds || !Array.isArray(vendorIds) || vendorIds.length === 0) {
      return NextResponse.json({ error: 'vendorIds array is required' }, { status: 400 })
    }

    // Verify RFQ exists
    const rfq = await db.rfq.findUnique({ where: { id } })
    if (!rfq) {
      return NextResponse.json({ error: 'RFQ not found' }, { status: 404 })
    }

    // Verify all vendors exist
    const vendors = await db.vendor.findMany({
      where: { id: { in: vendorIds } },
    })

    if (vendors.length !== vendorIds.length) {
      return NextResponse.json({ error: 'One or more vendors not found' }, { status: 404 })
    }

    // Create empty quotation entries for each assigned vendor
    const quotationPromises = vendorIds.map((vendorId: string) =>
      db.quotation.upsert({
        where: {
          id: `pending-${id}-${vendorId}`,
        },
        update: {},
        create: {
          rfqId: id,
          vendorId,
          items: '[]',
          totalPrice: 0,
          status: 'pending',
          createdBy: payload.userId,
        },
      })
    )

    // Since we can't use upsert with predictable IDs, use createMany with skipDuplicates
    // First delete any existing pending quotations for these vendors on this RFQ
    const created = []
    for (const vendorId of vendorIds) {
      // Check if quotation already exists
      const existing = await db.quotation.findFirst({
        where: { rfqId: id, vendorId },
      })
      if (!existing) {
        const quotation = await db.quotation.create({
          data: {
            rfqId: id,
            vendorId,
            items: '[]',
            totalPrice: 0,
            status: 'pending',
            createdBy: payload.userId,
          },
          include: {
            vendor: { select: { id: true, name: true, company: true } },
          },
        })
        created.push(quotation)
      }
    }

    // Update RFQ status to 'published' if it's still in 'draft'
    if (rfq.status === 'draft') {
      await db.rfq.update({
        where: { id },
        data: { status: 'published' },
      })
    }

    // Log activity
    await db.activity.create({
      data: {
        userId: payload.userId,
        action: 'assigned_vendors',
        entity: 'rfq',
        entityId: id,
        details: `Assigned ${vendors.length} vendor(s) to RFQ: ${rfq.title}`,
      },
    })

    return NextResponse.json({
      message: `${created.length} vendor(s) assigned successfully`,
      assigned: created.length,
      alreadyAssigned: vendorIds.length - created.length,
      quotations: created,
    })
  } catch (error) {
    console.error('Assign vendors error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
