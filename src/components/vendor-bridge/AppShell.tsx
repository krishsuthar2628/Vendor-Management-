'use client'

import { useAppStore, type ViewName } from '@/store/useAppStore'
import { Sidebar } from './Sidebar'
import { Navbar } from './Navbar'
import { Dashboard } from './Dashboard'
import { VendorsPage } from './VendorsPage'
import { RFQsPage } from './RFQsPage'
import { QuotationsPage } from './QuotationsPage'
import { PurchaseOrdersPage } from './PurchaseOrdersPage'
import { ApprovalsPage } from './ApprovalsPage'
import { ComparisonPage } from './ComparisonPage'
import { InvoicesPage } from './InvoicesPage'
import { AnalyticsPage } from './AnalyticsPage'
import { ActivityPage } from './ActivityPage'
import { ReportsPage } from './ReportsPage'
import { Loader } from './Loader'
import { motion, AnimatePresence } from 'framer-motion'

export function AppShell() {
  const { currentView } = useAppStore()

  const renderContent = () => {
    switch (currentView) {
      case 'dashboard':
        return <Dashboard onNavigate={(view) => useAppStore.getState().setCurrentView(view as ViewName)} />
      case 'vendors':
        return <VendorsPage />
      case 'rfqs':
        return <RFQsPage />
      case 'quotations':
        return <QuotationsPage />
      case 'comparison':
        return <ComparisonPage />
      case 'approvals':
        return <ApprovalsPage />
      case 'purchase-orders':
        return <PurchaseOrdersPage />
      case 'invoices':
        return <InvoicesPage />
      case 'analytics':
        return <AnalyticsPage />
      case 'activity':
        return <ActivityPage />
      case 'reports':
        return <ReportsPage />
      default:
        return <Dashboard onNavigate={(view) => useAppStore.getState().setCurrentView(view as ViewName)} />
    }
  }

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar />
        <main className="flex-1 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentView}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}
