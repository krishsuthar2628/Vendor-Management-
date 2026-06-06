import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, ROLES } from '@/lib/auth'

export async function POST() {
  try {
    // Check if demo users already exist
    const existingAdmin = await db.user.findUnique({ where: { email: 'admin@vendorbridge.com' } })
    if (existingAdmin) {
      return NextResponse.json({ message: 'Demo data already seeded', seeded: false })
    }

    const hashedPassword = await hashPassword('password123')

    // Create demo users for each role
    const [admin, procurement, vendorUser, manager] = await Promise.all([
      db.user.create({
        data: {
          name: 'Admin User',
          email: 'admin@vendorbridge.com',
          password: hashedPassword,
          role: ROLES.ADMIN,
        },
      }),
      db.user.create({
        data: {
          name: 'John Procurement',
          email: 'procurement@vendorbridge.com',
          password: hashedPassword,
          role: ROLES.PROCUREMENT_OFFICER,
        },
      }),
      db.user.create({
        data: {
          name: 'Acme Vendor',
          email: 'vendor@vendorbridge.com',
          password: hashedPassword,
          role: ROLES.VENDOR,
        },
      }),
      db.user.create({
        data: {
          name: 'Sarah Manager',
          email: 'manager@vendorbridge.com',
          password: hashedPassword,
          role: ROLES.MANAGER,
        },
      }),
    ])

    // Create demo vendors
    const vendors = await Promise.all([
      db.vendor.create({
        data: {
          name: 'Rajesh Kumar',
          email: 'rajesh@techcorp.in',
          phone: '+91 98765 43210',
          company: 'TechCorp Solutions',
          address: '123 Tech Park, Electronic City',
          city: 'Bangalore',
          state: 'Karnataka',
          country: 'India',
          zipCode: '560100',
          taxId: '29AABCU9603R1ZM',
          category: 'IT & Technology',
          rating: 4.5,
          status: 'active',
          paymentTerms: 'Net 30',
          notes: 'Preferred vendor for cloud infrastructure services.',
          createdBy: admin.id,
        },
      }),
      db.vendor.create({
        data: {
          name: 'Priya Sharma',
          email: 'priya@officemax.co.in',
          phone: '+91 87654 32109',
          company: 'OfficeMax India',
          address: '45 Commercial Street',
          city: 'Mumbai',
          state: 'Maharashtra',
          country: 'India',
          zipCode: '400001',
          taxId: '27AADCO2480R1ZT',
          category: 'Office Supplies',
          rating: 4.0,
          status: 'active',
          paymentTerms: 'Net 15',
          notes: 'Bulk order discounts available.',
          createdBy: procurement.id,
        },
      }),
      db.vendor.create({
        data: {
          name: 'Arun Patel',
          email: 'arun@steelworks.in',
          phone: '+91 76543 21098',
          company: 'SteelWorks Manufacturing',
          address: '78 Industrial Estate',
          city: 'Pune',
          state: 'Maharashtra',
          country: 'India',
          zipCode: '411001',
          taxId: '27AABCS5678R1ZK',
          category: 'Manufacturing',
          rating: 3.8,
          status: 'active',
          paymentTerms: 'Net 45',
          createdBy: procurement.id,
        },
      }),
      db.vendor.create({
        data: {
          name: 'Deepa Nair',
          email: 'deepa@logifirst.com',
          phone: '+91 65432 10987',
          company: 'LogiFirst Shipping',
          address: '12 Port Road',
          city: 'Chennai',
          state: 'Tamil Nadu',
          country: 'India',
          zipCode: '600001',
          taxId: '33AABCL9876R1ZP',
          category: 'Logistics & Shipping',
          rating: 4.2,
          status: 'active',
          paymentTerms: 'Net 30',
          notes: 'Specializes in pan-India logistics.',
          createdBy: admin.id,
        },
      }),
      db.vendor.create({
        data: {
          name: 'Vikram Singh',
          email: 'vikram@consultpro.in',
          phone: '+91 54321 09876',
          company: 'ConsultPro Advisory',
          address: '56 Connaught Place',
          city: 'New Delhi',
          state: 'Delhi',
          country: 'India',
          zipCode: '110001',
          taxId: '07AABCC5432R1ZN',
          category: 'Consulting',
          rating: 4.7,
          status: 'active',
          paymentTerms: 'Due on Receipt',
          notes: 'Strategic consulting partner.',
          createdBy: admin.id,
        },
      }),
      db.vendor.create({
        data: {
          name: 'Meera Joshi',
          email: 'meera@buildcon.in',
          phone: '+91 43210 98765',
          company: 'BuildCon Infrastructure',
          address: '90 Civil Lines',
          city: 'Hyderabad',
          state: 'Telangana',
          country: 'India',
          zipCode: '500001',
          category: 'Construction',
          rating: 3.5,
          status: 'active',
          paymentTerms: 'Net 60',
          createdBy: procurement.id,
        },
      }),
      db.vendor.create({
        data: {
          name: 'Suresh Reddy',
          email: 'suresh@marketgenius.co.in',
          phone: '+91 32109 87654',
          company: 'MarketGenius Digital',
          address: '34 MG Road',
          city: 'Bangalore',
          state: 'Karnataka',
          country: 'India',
          zipCode: '560001',
          category: 'Marketing',
          rating: 4.1,
          status: 'active',
          paymentTerms: 'Net 30',
          createdBy: procurement.id,
        },
      }),
      db.vendor.create({
        data: {
          name: 'Anita Desai',
          email: 'anita@medsupply.in',
          phone: '+91 21098 76543',
          company: 'MedSupply Healthcare',
          address: '67 Health Hub',
          city: 'Ahmedabad',
          state: 'Gujarat',
          country: 'India',
          zipCode: '380001',
          category: 'Healthcare',
          rating: 4.3,
          status: 'active',
          paymentTerms: 'Net 15',
          createdBy: admin.id,
        },
      }),
      db.vendor.create({
        data: {
          name: 'Karthik Iyer',
          email: 'karthik@foodfresh.in',
          phone: '+91 10987 65432',
          company: 'FoodFresh Catering',
          address: '23 MG Road',
          city: 'Kochi',
          state: 'Kerala',
          country: 'India',
          zipCode: '682001',
          category: 'Food & Beverages',
          rating: 3.9,
          status: 'inactive',
          paymentTerms: 'Due on Receipt',
          notes: 'Contract under review.',
          createdBy: procurement.id,
        },
      }),
      db.vendor.create({
        data: {
          name: 'Nikhil Gupta',
          email: 'nikhil@cloudnet.in',
          phone: '+91 99887 76655',
          company: 'CloudNet Systems',
          address: '101 IT Corridor',
          city: 'Pune',
          state: 'Maharashtra',
          country: 'India',
          zipCode: '411057',
          category: 'IT & Technology',
          rating: 2.1,
          status: 'blacklisted',
          paymentTerms: 'Net 30',
          notes: 'Blacklisted due to repeated delivery delays.',
          createdBy: admin.id,
        },
      }),
    ])

    // Create demo RFQs
    const rfqs = await Promise.all([
      db.rfq.create({
        data: {
          title: 'Cloud Infrastructure Upgrade',
          description: 'Procurement of cloud servers, storage, and networking equipment for data center expansion.',
          category: 'IT & Technology',
          deadline: new Date('2025-04-15'),
          budget: 1500000,
          items: JSON.stringify([
            { name: 'Dell PowerEdge R750 Server', description: '2U Rack Server, 64GB RAM', quantity: 5, unit: 'units', estimatedPrice: 150000 },
            { name: 'NetApp FAS2750 Storage', description: '2-Node Cluster, 50TB', quantity: 1, unit: 'unit', estimatedPrice: 350000 },
            { name: 'Cisco Nexus 9300 Switch', description: '48-Port 10GbE', quantity: 3, unit: 'units', estimatedPrice: 80000 },
          ]),
          status: 'published',
          createdBy: procurement.id,
        },
      }),
      db.rfq.create({
        data: {
          title: 'Office Furniture & Supplies',
          description: 'Ergonomic office furniture and supplies for new floor renovation.',
          category: 'Office Supplies',
          deadline: new Date('2025-03-30'),
          budget: 500000,
          items: JSON.stringify([
            { name: 'Ergonomic Office Chair', description: 'Adjustable, lumbar support', quantity: 50, unit: 'units', estimatedPrice: 5000 },
            { name: 'Standing Desk', description: 'Electric height adjustable, 160cm', quantity: 25, unit: 'units', estimatedPrice: 8000 },
            { name: 'Filing Cabinet', description: '4-drawer, fireproof', quantity: 10, unit: 'units', estimatedPrice: 3000 },
          ]),
          status: 'in_review',
          createdBy: procurement.id,
        },
      }),
      db.rfq.create({
        data: {
          title: 'Steel Raw Materials Q2',
          description: 'Quarterly procurement of steel raw materials for manufacturing line.',
          category: 'Manufacturing',
          deadline: new Date('2025-04-20'),
          budget: 2500000,
          items: JSON.stringify([
            { name: 'Hot Rolled Steel Sheets', description: 'Grade IS 2062, 4mm thick', quantity: 200, unit: 'tons', estimatedPrice: 5500 },
            { name: 'Cold Rolled Steel Coils', description: 'Grade IS 513, 1.2mm thick', quantity: 100, unit: 'tons', estimatedPrice: 7500 },
          ]),
          status: 'approved',
          createdBy: admin.id,
        },
      }),
      db.rfq.create({
        data: {
          title: 'Marketing Campaign Services',
          description: 'Digital marketing campaign for Q2 product launch including SEO, PPC, and social media.',
          category: 'Marketing',
          deadline: new Date('2025-03-25'),
          budget: 800000,
          items: JSON.stringify([
            { name: 'SEO Optimization Package', description: '6-month comprehensive SEO', quantity: 1, unit: 'package', estimatedPrice: 200000 },
            { name: 'PPC Campaign Management', description: '3-month campaign', quantity: 1, unit: 'package', estimatedPrice: 300000 },
            { name: 'Social Media Management', description: '4 platforms, 6 months', quantity: 1, unit: 'package', estimatedPrice: 180000 },
          ]),
          status: 'published',
          createdBy: procurement.id,
        },
      }),
      db.rfq.create({
        data: {
          title: 'Fleet Logistics Contract',
          description: 'Annual contract for pan-India logistics and fleet management services.',
          category: 'Logistics & Shipping',
          deadline: new Date('2025-05-01'),
          budget: 3000000,
          items: JSON.stringify([
            { name: 'Full Truck Load (FTL)', description: 'Pan-India, monthly', quantity: 12, unit: 'months', estimatedPrice: 150000 },
            { name: 'Last Mile Delivery', description: 'Metro cities', quantity: 12, unit: 'months', estimatedPrice: 80000 },
          ]),
          status: 'draft',
          createdBy: admin.id,
        },
      }),
    ])

    // Create demo quotations
    const quotations = await Promise.all([
      // RFQ1 - Cloud Infrastructure - TechCorp quote
      db.quotation.create({
        data: {
          rfqId: rfqs[0].id,
          vendorId: vendors[0].id, // TechCorp
          items: JSON.stringify([
            { name: 'Dell PowerEdge R750 Server', quantity: 5, unit: 'units', unitPrice: 145000, totalPrice: 725000 },
            { name: 'NetApp FAS2750 Storage', quantity: 1, unit: 'unit', unitPrice: 340000, totalPrice: 340000 },
            { name: 'Cisco Nexus 9300 Switch', quantity: 3, unit: 'units', unitPrice: 78000, totalPrice: 234000 },
          ]),
          totalPrice: 1299000,
          deliveryDays: 21,
          validUntil: new Date('2025-04-30'),
          terms: 'Net 30',
          notes: 'Includes 3-year warranty and free installation.',
          status: 'submitted',
          createdBy: procurement.id,
        },
      }),
      // RFQ1 - Cloud Infrastructure - CloudNet quote (blacklisted)
      db.quotation.create({
        data: {
          rfqId: rfqs[0].id,
          vendorId: vendors[9].id, // CloudNet (blacklisted)
          items: JSON.stringify([
            { name: 'Dell PowerEdge R750 Server', quantity: 5, unit: 'units', unitPrice: 140000, totalPrice: 700000 },
            { name: 'NetApp FAS2750 Storage', quantity: 1, unit: 'unit', unitPrice: 320000, totalPrice: 320000 },
            { name: 'Cisco Nexus 9300 Switch', quantity: 3, unit: 'units', unitPrice: 75000, totalPrice: 225000 },
          ]),
          totalPrice: 1245000,
          deliveryDays: 35,
          validUntil: new Date('2025-04-15'),
          terms: 'Net 45',
          notes: 'Bulk discount applied.',
          status: 'submitted',
          createdBy: procurement.id,
        },
      }),
      // RFQ2 - Office Furniture - OfficeMax quote
      db.quotation.create({
        data: {
          rfqId: rfqs[1].id,
          vendorId: vendors[1].id, // OfficeMax
          items: JSON.stringify([
            { name: 'Ergonomic Office Chair', quantity: 50, unit: 'units', unitPrice: 4800, totalPrice: 240000 },
            { name: 'Standing Desk', quantity: 25, unit: 'units', unitPrice: 7500, totalPrice: 187500 },
            { name: 'Filing Cabinet', quantity: 10, unit: 'units', unitPrice: 2800, totalPrice: 28000 },
          ]),
          totalPrice: 455500,
          deliveryDays: 14,
          terms: 'Net 15',
          notes: 'Free delivery within Mumbai. Assembly included.',
          status: 'submitted',
          createdBy: procurement.id,
        },
      }),
      // RFQ3 - Steel Materials - SteelWorks quote (accepted)
      db.quotation.create({
        data: {
          rfqId: rfqs[2].id,
          vendorId: vendors[2].id, // SteelWorks
          items: JSON.stringify([
            { name: 'Hot Rolled Steel Sheets', quantity: 200, unit: 'tons', unitPrice: 5200, totalPrice: 1040000 },
            { name: 'Cold Rolled Steel Coils', quantity: 100, unit: 'tons', unitPrice: 7200, totalPrice: 720000 },
          ]),
          totalPrice: 1760000,
          deliveryDays: 10,
          validUntil: new Date('2025-05-31'),
          terms: 'Net 45',
          notes: 'Quality test certificates included. Free transit insurance.',
          status: 'accepted',
          createdBy: admin.id,
        },
      }),
      // RFQ4 - Marketing - MarketGenius quote
      db.quotation.create({
        data: {
          rfqId: rfqs[3].id,
          vendorId: vendors[6].id, // MarketGenius
          items: JSON.stringify([
            { name: 'SEO Optimization Package', quantity: 1, unit: 'package', unitPrice: 180000, totalPrice: 180000 },
            { name: 'PPC Campaign Management', quantity: 1, unit: 'package', unitPrice: 280000, totalPrice: 280000 },
            { name: 'Social Media Management', quantity: 1, unit: 'package', unitPrice: 150000, totalPrice: 150000 },
          ]),
          totalPrice: 610000,
          deliveryDays: 7,
          validUntil: new Date('2025-04-15'),
          terms: 'Net 30',
          notes: 'Includes monthly analytics reports and strategy reviews.',
          status: 'submitted',
          createdBy: procurement.id,
        },
      }),
    ])

    // Create demo purchase orders
    const purchaseOrders = await Promise.all([
      // PO from SteelWorks accepted quotation - completed
      db.purchaseOrder.create({
        data: {
          quotationId: quotations[3].id,
          rfqId: rfqs[2].id,
          vendorId: vendors[2].id,
          poNumber: 'PO-20250301-0001',
          items: JSON.stringify([
            { name: 'Hot Rolled Steel Sheets', description: 'Grade IS 2062, 4mm thick', quantity: 200, unit: 'tons', unitPrice: 5200, totalPrice: 1040000 },
            { name: 'Cold Rolled Steel Coils', description: 'Grade IS 513, 1.2mm thick', quantity: 100, unit: 'tons', unitPrice: 7200, totalPrice: 720000 },
          ]),
          totalPrice: 1760000,
          status: 'completed',
          paymentTerms: 'Net 45',
          deliveryDate: new Date('2025-03-15'),
          approvedBy: manager.id,
          createdBy: admin.id,
        },
      }),
      // PO from TechCorp quotation - in_progress
      db.purchaseOrder.create({
        data: {
          quotationId: quotations[0].id,
          rfqId: rfqs[0].id,
          vendorId: vendors[0].id,
          poNumber: 'PO-20250305-0002',
          items: JSON.stringify([
            { name: 'Dell PowerEdge R750 Server', description: '2U Rack Server, 64GB RAM', quantity: 5, unit: 'units', unitPrice: 145000, totalPrice: 725000 },
            { name: 'NetApp FAS2750 Storage', description: '2-Node Cluster, 50TB', quantity: 1, unit: 'unit', unitPrice: 340000, totalPrice: 340000 },
            { name: 'Cisco Nexus 9300 Switch', description: '48-Port 10GbE', quantity: 3, unit: 'units', unitPrice: 78000, totalPrice: 234000 },
          ]),
          totalPrice: 1299000,
          status: 'in_progress',
          paymentTerms: 'Net 30',
          deliveryDate: new Date('2025-04-01'),
          approvedBy: manager.id,
          createdBy: procurement.id,
        },
      }),
      // PO from OfficeMax quotation - issued
      db.purchaseOrder.create({
        data: {
          quotationId: quotations[2].id,
          rfqId: rfqs[1].id,
          vendorId: vendors[1].id,
          poNumber: 'PO-20250308-0003',
          items: JSON.stringify([
            { name: 'Ergonomic Office Chair', description: 'Adjustable, lumbar support', quantity: 50, unit: 'units', unitPrice: 4800, totalPrice: 240000 },
            { name: 'Standing Desk', description: 'Electric height adjustable, 160cm', quantity: 25, unit: 'units', unitPrice: 7500, totalPrice: 187500 },
            { name: 'Filing Cabinet', description: '4-drawer, fireproof', quantity: 10, unit: 'units', unitPrice: 2800, totalPrice: 28000 },
          ]),
          totalPrice: 455500,
          status: 'issued',
          paymentTerms: 'Net 15',
          deliveryDate: new Date('2025-03-25'),
          approvedBy: manager.id,
          createdBy: procurement.id,
        },
      }),
      // PO from MarketGenius quotation - draft
      db.purchaseOrder.create({
        data: {
          quotationId: quotations[4].id,
          rfqId: rfqs[3].id,
          vendorId: vendors[6].id,
          poNumber: 'PO-20250310-0004',
          items: JSON.stringify([
            { name: 'SEO Optimization Package', description: '6-month comprehensive SEO', quantity: 1, unit: 'package', unitPrice: 180000, totalPrice: 180000 },
            { name: 'PPC Campaign Management', description: '3-month campaign', quantity: 1, unit: 'package', unitPrice: 280000, totalPrice: 280000 },
            { name: 'Social Media Management', description: '4 platforms, 6 months', quantity: 1, unit: 'package', unitPrice: 150000, totalPrice: 150000 },
          ]),
          totalPrice: 610000,
          status: 'draft',
          paymentTerms: 'Net 30',
          deliveryDate: new Date('2025-04-10'),
          createdBy: procurement.id,
        },
      }),
      // PO delivered
      db.purchaseOrder.create({
        data: {
          quotationId: quotations[3].id,
          rfqId: rfqs[2].id,
          vendorId: vendors[2].id,
          poNumber: 'PO-20250220-0005',
          items: JSON.stringify([
            { name: 'Hot Rolled Steel Sheets', description: 'Grade IS 2062, 4mm thick', quantity: 100, unit: 'tons', unitPrice: 5300, totalPrice: 530000 },
            { name: 'Cold Rolled Steel Coils', description: 'Grade IS 513, 1.2mm thick', quantity: 50, unit: 'tons', unitPrice: 7300, totalPrice: 365000 },
          ]),
          totalPrice: 895000,
          status: 'delivered',
          paymentTerms: 'Net 45',
          deliveryDate: new Date('2025-03-01'),
          approvedBy: manager.id,
          createdBy: admin.id,
        },
      }),
    ])

    // Create approval for RFQ3 (approved)
    await db.approval.create({
      data: {
        rfqId: rfqs[2].id,
        type: 'rfq',
        status: 'approved',
        comments: 'Budget within limits. Vendor has good track record.',
        approvedBy: manager.id,
        createdBy: procurement.id,
      },
    })

    // Create approval for RFQ2 (pending)
    await db.approval.create({
      data: {
        rfqId: rfqs[1].id,
        type: 'rfq',
        status: 'pending',
        createdBy: procurement.id,
      },
    })

    // Helper: relative date offsets from today
    const now = new Date()
    const daysAgo = (d: number) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000)
    const daysFromNow = (d: number) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000)

    // Create demo invoices
    const invoices = await Promise.all([
      // Invoice for completed SteelWorks PO - paid (1 month ago)
      db.invoice.create({
        data: {
          purchaseOrderId: purchaseOrders[0].id,
          invoiceNumber: 'INV-20250305-0001',
          amount: 1760000,
          tax: 316800,
          totalAmount: 2076800,
          status: 'paid',
          dueDate: daysAgo(15),
          paidDate: daysAgo(20),
          createdBy: procurement.id,
        },
      }),
      // Invoice for TechCorp PO - pending (due in 2 weeks)
      db.invoice.create({
        data: {
          purchaseOrderId: purchaseOrders[1].id,
          invoiceNumber: 'INV-20250310-0002',
          amount: 1299000,
          tax: 233820,
          totalAmount: 1532820,
          status: 'pending',
          dueDate: daysFromNow(14),
          createdBy: procurement.id,
        },
      }),
      // Invoice for OfficeMax PO - approved (due in 1 week)
      db.invoice.create({
        data: {
          purchaseOrderId: purchaseOrders[2].id,
          invoiceNumber: 'INV-20250312-0003',
          amount: 455500,
          tax: 81990,
          totalAmount: 537490,
          status: 'approved',
          dueDate: daysFromNow(7),
          createdBy: procurement.id,
        },
      }),
      // Invoice for second SteelWorks PO (delivered) - overdue (was due 10 days ago)
      db.invoice.create({
        data: {
          purchaseOrderId: purchaseOrders[4].id,
          invoiceNumber: 'INV-20250301-0004',
          amount: 895000,
          tax: 161100,
          totalAmount: 1056100,
          status: 'overdue',
          dueDate: daysAgo(10),
          createdBy: admin.id,
        },
      }),
      // Another invoice for TechCorp PO - disputed
      db.invoice.create({
        data: {
          purchaseOrderId: purchaseOrders[1].id,
          invoiceNumber: 'INV-20250315-0005',
          amount: 129900,
          tax: 23382,
          totalAmount: 153282,
          status: 'disputed',
          dueDate: daysFromNow(21),
          createdBy: procurement.id,
        },
      }),
      // Invoice for MarketGenius PO - cancelled
      db.invoice.create({
        data: {
          purchaseOrderId: purchaseOrders[3].id,
          invoiceNumber: 'INV-20250318-0006',
          amount: 610000,
          tax: 109800,
          totalAmount: 719800,
          status: 'cancelled',
          dueDate: daysFromNow(30),
          createdBy: procurement.id,
        },
      }),
    ])

    // Log activities — use relative dates so they appear recent
    const actBase = now.getTime()
    const actAgo = (mins: number) => new Date(actBase - mins * 60 * 1000)

    await db.activity.createMany({
      data: [
        { userId: admin.id, action: 'created', entity: 'vendor', entityId: vendors[0].id, details: 'Created vendor: TechCorp Solutions' },
        { userId: procurement.id, action: 'created', entity: 'vendor', entityId: vendors[1].id, details: 'Created vendor: OfficeMax India' },
        { userId: admin.id, action: 'created', entity: 'vendor', entityId: vendors[4].id, details: 'Created vendor: ConsultPro Advisory' },
        { userId: procurement.id, action: 'created', entity: 'rfq', entityId: rfqs[0].id, details: 'Created RFQ: Cloud Infrastructure Upgrade' },
        { userId: procurement.id, action: 'created', entity: 'rfq', entityId: rfqs[1].id, details: 'Created RFQ: Office Furniture & Supplies' },
        { userId: admin.id, action: 'created', entity: 'rfq', entityId: rfqs[2].id, details: 'Created RFQ: Steel Raw Materials Q2' },
        { userId: procurement.id, action: 'created', entity: 'rfq', entityId: rfqs[3].id, details: 'Created RFQ: Marketing Campaign Services' },
        { userId: admin.id, action: 'created', entity: 'rfq', entityId: rfqs[4].id, details: 'Created RFQ: Fleet Logistics Contract' },
        { userId: procurement.id, action: 'updated', entity: 'rfq', entityId: rfqs[0].id, details: 'Published RFQ: Cloud Infrastructure Upgrade' },
        { userId: procurement.id, action: 'created', entity: 'quotation', entityId: quotations[0].id, details: 'Submitted quotation from TechCorp Solutions for Cloud Infrastructure' },
        { userId: procurement.id, action: 'created', entity: 'quotation', entityId: quotations[2].id, details: 'Submitted quotation from OfficeMax India for Office Furniture' },
        { userId: admin.id, action: 'created', entity: 'quotation', entityId: quotations[3].id, details: 'Submitted quotation from SteelWorks Manufacturing for Steel Materials' },
        { userId: manager.id, action: 'approved', entity: 'approval', entityId: rfqs[2].id, details: 'Approved RFQ: Steel Raw Materials Q2' },
        { userId: admin.id, action: 'created_po', entity: 'purchase_order', entityId: purchaseOrders[0].id, details: 'Created PO-20250301-0001 from SteelWorks quotation' },
        { userId: procurement.id, action: 'created_po', entity: 'purchase_order', entityId: purchaseOrders[1].id, details: 'Created PO-20250305-0002 from TechCorp quotation' },
        { userId: procurement.id, action: 'issued_po', entity: 'purchase_order', entityId: purchaseOrders[2].id, details: 'Issued PO-20250308-0003 to OfficeMax India' },
        { userId: admin.id, action: 'completed_po', entity: 'purchase_order', entityId: purchaseOrders[0].id, details: 'Completed PO-20250301-0001 - Steel delivery confirmed' },
        { userId: procurement.id, action: 'created_invoice', entity: 'invoice', entityId: invoices[0].id, details: 'Created invoice INV-20250305-0001 for PO-20250301-0001' },
        { userId: procurement.id, action: 'created_invoice', entity: 'invoice', entityId: invoices[1].id, details: 'Created invoice INV-20250310-0002 for PO-20250305-0002' },
        { userId: procurement.id, action: 'created_invoice', entity: 'invoice', entityId: invoices[2].id, details: 'Created invoice INV-20250312-0003 for PO-20250308-0003' },
        { userId: admin.id, action: 'paid_invoice', entity: 'invoice', entityId: invoices[0].id, details: 'Paid invoice INV-20250305-0001 - ₹20,76,800' },
        { userId: admin.id, action: 'updated', entity: 'vendor', entityId: vendors[0].id, details: 'Updated vendor rating: TechCorp Solutions → 4.5' },
        { userId: procurement.id, action: 'created', entity: 'vendor', entityId: vendors[6].id, details: 'Created vendor: MarketGenius Digital' },
        { userId: procurement.id, action: 'created', entity: 'vendor', entityId: vendors[7].id, details: 'Created vendor: MedSupply Healthcare' },
      ],
    })

    return NextResponse.json({
      message: 'Demo data seeded successfully',
      seeded: true,
      users: [
        { id: admin.id, name: admin.name, email: admin.email, role: admin.role },
        { id: procurement.id, name: procurement.name, email: procurement.email, role: procurement.role },
        { id: vendorUser.id, name: vendorUser.name, email: vendorUser.email, role: vendorUser.role },
        { id: manager.id, name: manager.name, email: manager.email, role: manager.role },
      ],
      vendorCount: vendors.length,
      rfqCount: rfqs.length,
      quotationCount: quotations.length,
      purchaseOrderCount: purchaseOrders.length,
      invoiceCount: invoices.length,
    })
  } catch (error) {
    console.error('Seed error:', error)
    return NextResponse.json(
      { error: 'Failed to seed demo data' },
      { status: 500 }
    )
  }
}
