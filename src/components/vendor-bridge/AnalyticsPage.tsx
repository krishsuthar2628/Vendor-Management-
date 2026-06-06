'use client'

import { useState, useEffect, useCallback } from 'react'
import { StatsCard } from './StatsCard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAppStore } from '@/store/useAppStore'
import { analyticsService } from '@/lib/services/analyticsService'
import type { AnalyticsData } from '@/lib/services/analyticsService'
import { cn } from '@/lib/utils'
import {
  Users,
  FileText,
  ShoppingCart,
  DollarSign,
  CheckCircle,
  Clock,
  BarChart3,
  RefreshCw,
  AlertTriangle,
  TrendingUp,
  Star,
} from 'lucide-react'
import { motion } from 'framer-motion'
import {
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
} from 'recharts'

// ── Helpers ──────────────────────────────────────────────────────────────────

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)

const formatShortCurrency = (value: number) => {
  if (value >= 1_00_00_000) return `₹${(value / 1_00_00_000).toFixed(1)}Cr`
  if (value >= 1_00_000) return `₹${(value / 1_00_000).toFixed(1)}L`
  if (value >= 1_000) return `₹${(value / 1_000).toFixed(1)}K`
  return formatCurrency(value)
}

const formatMonth = (month: string) => {
  // Expecting "YYYY-MM" or similar; fall back to original
  if (!month) return month
  const parts = month.split('-')
  if (parts.length === 2) {
    const monthNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ]
    const mIndex = parseInt(parts[1], 10) - 1
    if (mIndex >= 0 && mIndex < 12) {
      return `${monthNames[mIndex]} ${parts[0].slice(2)}`
    }
  }
  return month
}

const PIE_COLORS = [
  '#10b981', '#3b82f6', '#8b5cf6', '#f59e0b',
  '#ef4444', '#06b6d4', '#ec4899', '#84cc16',
]

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-400',
  pending: 'bg-amber-500',
  open: 'bg-blue-500',
  sent: 'bg-blue-500',
  submitted: 'bg-blue-500',
  under_review: 'bg-violet-500',
  'in-review': 'bg-violet-500',
  approved: 'bg-emerald-500',
  accepted: 'bg-emerald-500',
  rejected: 'bg-red-500',
  declined: 'bg-red-500',
  cancelled: 'bg-gray-500',
  closed: 'bg-gray-500',
  fulfilled: 'bg-emerald-500',
  delivered: 'bg-emerald-500',
  paid: 'bg-emerald-500',
  overdue: 'bg-red-500',
  partial: 'bg-amber-500',
  completed: 'bg-emerald-500',
}

const getStatusColor = (status: string) =>
  STATUS_COLORS[status.toLowerCase().replace(/\s+/g, '_')] ?? 'bg-gray-400'

// ── Custom Tooltip ───────────────────────────────────────────────────────────

const tooltipStyle = {
  backgroundColor: 'hsl(var(--card))',
  border: '1px solid hsl(var(--border))',
  borderRadius: '8px',
  color: 'hsl(var(--foreground))',
}

const axisTickProps = {
  fill: 'hsl(var(--muted-foreground))',
  fontSize: 12,
}

// ── Pie label renderer ───────────────────────────────────────────────────────

interface PieLabelProps {
  cx: number
  cy: number
  midAngle: number
  innerRadius: number
  outerRadius: number
  percent: number
}

const renderPieLabel = ({
  cx,
  cy,
  midAngle,
  innerRadius,
  outerRadius,
  percent,
}: PieLabelProps) => {
  if (percent < 0.05) return null
  const RADIAN = Math.PI / 180
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5
  const x = cx + radius * Math.cos(-midAngle * RADIAN)
  const y = cy + radius * Math.sin(-midAngle * RADIAN)
  return (
    <text
      x={x}
      y={y}
      fill="white"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={11}
      fontWeight={600}
    >
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  )
}

// ── Component ────────────────────────────────────────────────────────────────

export function AnalyticsPage() {
  const { token } = useAppStore()
  const [period, setPeriod] = useState('6months')
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchAnalytics = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setError(null)
    try {
      const result = await analyticsService.getAnalytics(token, period)
      setData(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch analytics')
    } finally {
      setLoading(false)
    }
  }, [token, period])

  useEffect(() => {
    fetchAnalytics()
  }, [fetchAnalytics])

  // ── Loading skeleton ─────────────────────────────────────────────────────

  if (loading && !data) {
    return (
      <div className="space-y-6 p-6">
        {/* Header skeleton */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-80" />
          </div>
          <Skeleton className="h-9 w-40" />
        </div>

        {/* Stats skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="border-border">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-7 w-16" />
                  </div>
                  <Skeleton className="h-12 w-12 rounded-xl" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Charts skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="border-border">
              <CardHeader>
                <Skeleton className="h-5 w-40" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-64 w-full rounded-lg" />
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Status skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="border-border">
              <CardHeader>
                <Skeleton className="h-5 w-32" />
              </CardHeader>
              <CardContent className="space-y-3">
                {Array.from({ length: 4 }).map((_, j) => (
                  <Skeleton key={j} className="h-8 w-full" />
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  // ── Error state ──────────────────────────────────────────────────────────

  if (error && !data) {
    return (
      <div className="p-6">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card className="border-red-500/30 bg-red-500/5">
            <CardContent className="p-8 flex flex-col items-center justify-center text-center space-y-4">
              <div className="p-3 rounded-full bg-red-500/10">
                <AlertTriangle className="h-8 w-8 text-red-500" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground">
                  Failed to Load Analytics
                </h3>
                <p className="text-sm text-muted-foreground mt-1">{error}</p>
              </div>
              <Button variant="outline" onClick={fetchAnalytics}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Retry
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    )
  }

  if (!data) return null

  const { overview, categorySpend, monthlySpend, vendorPerformance, rfqStatusDistribution, poStatusDistribution, invoiceStatusDistribution, monthlyRFQTrend, monthlyPOTrend } = data

  // ── Derived data ─────────────────────────────────────────────────────────

  const totalCategorySpend = categorySpend.reduce((sum, c) => sum + c.value, 0)

  // Merge RFQ & PO trend by month
  const mergedTrendMap = new Map<string, { month: string; rfqCount: number; poValue: number }>()
  for (const r of monthlyRFQTrend) {
    mergedTrendMap.set(r.month, { month: r.month, rfqCount: r.count, poValue: 0 })
  }
  for (const p of monthlyPOTrend) {
    const existing = mergedTrendMap.get(p.month)
    if (existing) {
      existing.poValue = p.value ?? p.count
    } else {
      mergedTrendMap.set(p.month, { month: p.month, rfqCount: 0, poValue: p.value ?? p.count })
    }
  }
  const mergedTrend = Array.from(mergedTrendMap.values()).sort((a, b) =>
    a.month.localeCompare(b.month)
  )

  // Top 5 vendors
  const topVendors = [...vendorPerformance]
    .sort((a, b) => b.totalValue - a.totalValue)
    .slice(0, 5)
  const maxVendorValue = topVendors.length > 0 ? topVendors[0].totalValue : 1

  // ── Stats cards config ───────────────────────────────────────────────────

  const statsCards = [
    {
      title: 'Total Vendors',
      value: overview.totalVendors,
      change: `${overview.activeVendors} active`,
      changeType: 'positive' as const,
      icon: Users,
      iconColor: 'text-emerald-500',
    },
    {
      title: 'Active RFQs',
      value: overview.totalRFQs,
      change: `${overview.totalQuotations} quotations`,
      changeType: 'neutral' as const,
      icon: FileText,
      iconColor: 'text-blue-500',
    },
    {
      title: 'Total POs',
      value: overview.totalPOs,
      change: `${overview.totalInvoices} invoices`,
      changeType: 'neutral' as const,
      icon: ShoppingCart,
      iconColor: 'text-violet-500',
    },
    {
      title: 'Total Spend',
      value: formatCurrency(overview.totalSpend),
      change: `${overview.totalPOs} purchase orders`,
      changeType: 'neutral' as const,
      icon: DollarSign,
      iconColor: 'text-amber-500',
    },
    {
      title: 'Paid Invoices',
      value: overview.paidInvoices,
      change: `${overview.pendingInvoices} pending, ${overview.overdueInvoices} overdue`,
      changeType: overview.overdueInvoices > 0 ? 'negative' : 'positive',
      icon: CheckCircle,
      iconColor: 'text-green-500',
    },
    {
      title: 'Avg. Response Time',
      value: `${overview.avgResponseDays} days`,
      change: 'Response time',
      changeType: 'neutral' as const,
      icon: Clock,
      iconColor: 'text-cyan-500',
    },
  ]

  // ── Render helpers ───────────────────────────────────────────────────────

  const renderStatusDistribution = (
    title: string,
    distribution: { status: string; count: number; value?: number }[]
  ) => {
    const total = distribution.reduce((s, d) => s + d.count, 0)
    return (
      <Card className="border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">{title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {distribution.map((item) => {
            const pct = total > 0 ? (item.count / total) * 100 : 0
            return (
              <div key={item.status} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'inline-block h-2.5 w-2.5 rounded-full shrink-0',
                        getStatusColor(item.status)
                      )}
                    />
                    <span className="text-sm text-foreground capitalize">
                      {item.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {item.count}
                    </span>
                    {item.value !== undefined && (
                      <span className="text-xs text-muted-foreground">
                        ({formatShortCurrency(item.value)})
                      </span>
                    )}
                  </div>
                </div>
                <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-500',
                      getStatusColor(item.status)
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>
    )
  }

  // ── Main render ──────────────────────────────────────────────────────────

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <BarChart3 className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-foreground">
                  Analytics Dashboard
                </h1>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Comprehensive procurement insights and performance metrics
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Select period" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="3months">Last 3 Months</SelectItem>
                <SelectItem value="6months">Last 6 Months</SelectItem>
                <SelectItem value="12months">Last 12 Months</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="icon"
              onClick={fetchAnalytics}
              disabled={loading}
            >
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            </Button>
          </div>
        </div>
      </motion.div>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statsCards.map((stat, index) => (
          <StatsCard key={stat.title} {...stat} index={index} />
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Spend by Category */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <Card className="border-border">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">
                  Spend by Category
                </CardTitle>
                <Badge variant="secondary" className="text-xs">
                  {categorySpend.length} categories
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categorySpend}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={renderPieLabel}
                      outerRadius={110}
                      innerRadius={55}
                      dataKey="value"
                      nameKey="name"
                      stroke="none"
                    >
                      {categorySpend.map((_, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={PIE_COLORS[index % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value: number, name: string) => [
                        formatCurrency(value),
                        name,
                      ]}
                    />
                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      formatter={(value: string) => (
                        <span className="text-xs text-muted-foreground">
                          {value}
                        </span>
                      )}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              {/* Center total label */}
              <div className="text-center -mt-4">
                <p className="text-xs text-muted-foreground">Total</p>
                <p className="text-lg font-bold text-foreground">
                  {formatCurrency(totalCategorySpend)}
                </p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Monthly Spend Trend */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
        >
          <Card className="border-border">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">
                  Monthly Spend Trend
                </CardTitle>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
                  Spend over time
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={monthlySpend}
                    margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
                  >
                    <defs>
                      <linearGradient id="spendGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="hsl(var(--border))"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="month"
                      tick={axisTickProps}
                      tickFormatter={formatMonth}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={axisTickProps}
                      tickFormatter={(v: number) => formatShortCurrency(v)}
                      axisLine={false}
                      tickLine={false}
                      width={60}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value: number) => [formatCurrency(value), 'Spend']}
                      labelFormatter={(label: string) => formatMonth(label)}
                    />
                    <Area
                      type="monotone"
                      dataKey="amount"
                      stroke="#10b981"
                      strokeWidth={2}
                      fill="url(#spendGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* RFQ & PO Trend */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.3 }}
        >
          <Card className="border-border">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">
                  RFQ &amp; PO Trend
                </CardTitle>
                <div className="flex items-center gap-3 text-xs">
                  <span className="flex items-center gap-1">
                    <span className="inline-block h-2.5 w-2.5 rounded-sm bg-blue-500" />
                    RFQs
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="inline-block h-2.5 w-2.5 rounded-sm bg-violet-500" />
                    PO Value
                  </span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={mergedTrend}
                    margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="hsl(var(--border))"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="month"
                      tick={axisTickProps}
                      tickFormatter={formatMonth}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="left"
                      tick={axisTickProps}
                      axisLine={false}
                      tickLine={false}
                      width={40}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tick={axisTickProps}
                      tickFormatter={(v: number) => formatShortCurrency(v)}
                      axisLine={false}
                      tickLine={false}
                      width={60}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value: number, name: string) => {
                        if (name === 'poValue') return [formatCurrency(value), 'PO Value']
                        return [value, 'RFQs']
                      }}
                      labelFormatter={(label: string) => formatMonth(label)}
                    />
                    <Legend
                      formatter={(value: string) => {
                        if (value === 'rfqCount') return 'RFQs'
                        if (value === 'poValue') return 'PO Value'
                        return value
                      }}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="rfqCount"
                      fill="#3b82f6"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={32}
                    />
                    <Bar
                      yAxisId="right"
                      dataKey="poValue"
                      fill="#8b5cf6"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={32}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Vendor Performance */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.4 }}
        >
          <Card className="border-border">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">
                  Top Vendor Performance
                </CardTitle>
                <Badge variant="secondary" className="text-xs">
                  By total value
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {topVendors.map((vendor, index) => (
                  <motion.div
                    key={vendor.company}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.08 }}
                    className="space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className="text-xs font-semibold text-muted-foreground w-5 shrink-0">
                          #{index + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {vendor.company}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {vendor.name}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 ml-3">
                        <div className="flex items-center gap-1">
                          <Star className="h-3 w-3 text-amber-500 fill-amber-500" />
                          <span className="text-xs font-medium text-foreground">
                            {vendor.rating.toFixed(1)}
                          </span>
                        </div>
                        <Badge variant="secondary" className="text-[10px]">
                          {vendor.poCount} POs
                        </Badge>
                        <span className="text-sm font-semibold text-foreground">
                          {formatShortCurrency(vendor.totalValue)}
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2 bg-muted rounded-full overflow-hidden ml-7">
                      <div
                        className="h-full rounded-full transition-all duration-700 bg-emerald-500"
                        style={{
                          width: `${(vendor.totalValue / maxVendorValue) * 100}%`,
                        }}
                      />
                    </div>
                  </motion.div>
                ))}
                {topVendors.length === 0 && (
                  <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">
                    No vendor performance data available
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Status Distribution Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.5 }}
      >
        <div className="flex items-center gap-2 mb-4">
          <h2 className="text-lg font-semibold text-foreground">
            Status Distribution
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {renderStatusDistribution('RFQ Status', rfqStatusDistribution)}
          {renderStatusDistribution('PO Status', poStatusDistribution)}
          {renderStatusDistribution('Invoice Status', invoiceStatusDistribution)}
        </div>
      </motion.div>
    </div>
  )
}
