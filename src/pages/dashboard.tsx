import { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { api, type Drug, type ProfitEntry } from "@/lib/api"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { useNotificationStore } from "@/store/notification-store"
import {
  DollarSign,
  Pill,
  AlertTriangle,
  Clock,
  FileText,
  Package,
  ArrowRight,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Wallet,
  BarChart3,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  ShoppingCart,
  Sparkles,
  Bell,
  Truck,
  Receipt,
  LineChart,
  TrendingUp as TrendingUpIcon,
  Grip,
} from "lucide-react"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart as ReLineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts"

const PIE_COLORS = ["#22c55e", "#3b82f6", "#f59e0b", "#8b5cf6"]
const PROFIT_COLORS = ["#22c55e", "#ef4444"]

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

function formatCompact(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return new Intl.NumberFormat("en-US").format(n)
}

function formatNumber(n: number) {
  return new Intl.NumberFormat("en-US").format(n)
}

function getDaysLeft(expiryDate: string): number | null {
  if (!expiryDate) return null
  const end = new Date(expiryDate)
  const now = new Date()
  return Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
}

function timeAgo(dateStr: string): string {
  const now = Date.now()
  const then = new Date(dateStr).getTime()
  const diff = Math.max(0, now - then)
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "Just now"
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

// ── Mini Sparkline ──
function Sparkline({ data, color = "hsl(var(--primary))" }: { data: number[]; color?: string }) {
  if (data.length === 0) return null
  const width = 80
  const height = 28
  const max = Math.max(...data, 1)
  const min = Math.min(...data, 0)
  const range = max - min || 1
  const points = data.map((v, i) => `${(i / (data.length - 1)) * width},${height - ((v - min) / range) * height}`).join(" ")
  return (
    <svg width={width} height={height} className="shrink-0">
      <polyline fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" points={points} />
    </svg>
  )
}

// ── Stat Card ──
function StatCard({
  title,
  value,
  description,
  icon: Icon,
  trend,
  trendUp,
  color,
  bg,
  href,
  onClick,
  className,
}: {
  title: string
  value: string
  description?: string
  icon: React.ElementType
  trend?: string
  trendUp?: boolean
  color?: string
  bg?: string
  href?: string
  onClick?: () => void
  className?: string
}) {
  const navigate = useNavigate()
  const handleClick = onClick ?? (href ? () => navigate(href) : undefined)

  return (
    <Card
      size="sm"
      className={cn("cursor-pointer transition-all hover:shadow-md", className)}
      onClick={handleClick}
    >
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-xs font-medium text-muted-foreground">{title}</CardTitle>
          <div className={cn("rounded p-1", bg)}>
            <Icon className={cn("size-3.5", color || "text-muted-foreground")} />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className={cn("text-2xl font-semibold tracking-tight", color)}>{value}</div>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        {trend && (
          <div className="mt-1.5 flex items-center gap-1">
            {trendUp !== undefined && (
              trendUp ? (
                <ArrowUpRight className="size-3 text-emerald-500" />
              ) : (
                <ArrowDownRight className="size-3 text-rose-500" />
              )
            )}
            <span className={cn(
              "text-[11px]",
              trendUp === true ? "text-emerald-600" : trendUp === false ? "text-rose-600" : "text-muted-foreground",
            )}>
              {trend}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function DashboardPage() {
  const navigate = useNavigate()

  // ── Notification store ──
  const { unreadCount, notifications, dismissNotification, dismissAll, startPolling } = useNotificationStore()
  const [showNotifications, setShowNotifications] = useState(false)

  // Start polling on mount
  useEffect(() => {
    startPolling()
  }, [startPolling])

  // ── Loading & error state ──
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // ── Existing dashboard data ──
  const [stats, setStats] = useState<{
    totalDrugs: number
    lowStockCount: number
    expiringCount: number
    categoriesCount: number
  } | null>(null)

  const [todaySales, setTodaySales] = useState<{
    total_sales: number
    transaction_count: number
  } | null>(null)

  const [todayProfit, setTodayProfit] = useState<{
    totalRevenue: number
    totalCost: number
    grossProfit: number
    overallMargin: number
    transactionCount: number
    cashTotal: number
    cardTotal: number
    insuranceTotal: number
  } | null>(null)

  const [lowStockDrugs, setLowStockDrugs] = useState<Drug[]>([])
  const [expiringDrugs, setExpiringDrugs] = useState<Drug[]>([])
  const [activePrescriptions, setActivePrescriptions] = useState(0)
  const [revenueTrend, setRevenueTrend] = useState<{ period: string; revenue: number }[]>([])

  // ── NEW data ──
  const [recentSales, setRecentSales] = useState<Array<{
    _id: string
    invoiceNumber: string
    total: number
    paymentMethod: string
    customerName: string
    soldByName?: string
    itemCount: number
    createdAt: string
  }> | null>(null)

  const [posSummary, setPoSummary] = useState<{
    statusCounts: Record<string, { count: number; totalValue: number }>
    openOrders: Array<{
      _id: string
      poNumber: string
      supplierName: string
      total: number
      status: string
      itemCount: number
      orderedDate?: string
      createdAt: string
    }>
    totalOpenOrders: number
    totalOpenValue: number
  } | null>(null)

  const [valuation, setValuation] = useState<{
    totalCostValue: number
    totalRetailValue: number
    potentialProfit: number
    totalItems: number
    drugCount: number
  } | null>(null)

  const [topProfitDrugs, setTopProfitDrugs] = useState<Array<{
    rank: number
    drugName: string
    grossProfit: number
    margin: number
    totalRevenue: number
  }> | null>(null)

  const [profitTrend, setProfitTrend] = useState<ProfitEntry[] | null>(null)

  // ── Fetch all dashboard data ──
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      setError(null)
      try {
        const today = new Date()
        const sevenDaysAgo = new Date(today)
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
        const thirtyDaysAgo = new Date(today)
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

        const dateFrom = sevenDaysAgo.toISOString().split("T")[0]
        const dateTo = today.toISOString().split("T")[0]
        const profitDateFrom = thirtyDaysAgo.toISOString().split("T")[0]
        const profitDateTo = today.toISOString().split("T")[0]

        const [
          statsData,
          salesData,
          profitData,
          lowData,
          expData,
          rxData,
          revenueData,
          recentSalesData,
          poData,
          valuationData,
          topDrugsData,
          profitTrendData,
        ] = await Promise.allSettled([
          api.inventory.dashboard(),
          api.sales.today(),
          api.sales.profitToday(),
          api.inventory.lowStock(),
          api.inventory.expiring(),
          api.prescriptions.activeCount(),
          api.sales.revenue({ granularity: "daily", date_from: dateFrom, date_to: dateTo }),
          api.sales.recent(),
          api.purchaseOrders.summary(),
          api.inventory.valuation(),
          api.sales.profitByDrug({ limit: 5 }),
          api.sales.profit({ period: "daily", date_from: profitDateFrom, date_to: profitDateTo }),
        ])

        if (statsData.status === "fulfilled") setStats(statsData.value)
        if (salesData.status === "fulfilled") setTodaySales(salesData.value)
        if (profitData.status === "fulfilled") setTodayProfit(profitData.value)
        if (lowData.status === "fulfilled") setLowStockDrugs(lowData.value.drugs)
        if (expData.status === "fulfilled") setExpiringDrugs(expData.value.drugs)
        if (rxData.status === "fulfilled") setActivePrescriptions(rxData.value.active)
        if (revenueData.status === "fulfilled") setRevenueTrend(revenueData.value.trend)
        if (recentSalesData.status === "fulfilled") setRecentSales(recentSalesData.value.sales)
        if (poData.status === "fulfilled") setPoSummary(poData.value)
        if (valuationData.status === "fulfilled") setValuation(valuationData.value)
        if (topDrugsData.status === "fulfilled") setTopProfitDrugs(topDrugsData.value.drugs.slice(0, 5))
        if (profitTrendData.status === "fulfilled") setProfitTrend(profitTrendData.value.profitData)

        const rejected = [
          statsData, salesData, profitData, lowData, expData, rxData, revenueData,
          recentSalesData, poData, valuationData, topDrugsData, profitTrendData,
        ].filter((r) => r.status === "rejected")
        if (rejected.length > 0) {
          console.error("Dashboard data errors:", rejected.map((r) => (r as PromiseRejectedResult).reason))
          setError("Some data failed to load")
        }
      } catch (err) {
        setError((err as Error).message)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  // ── Derived data ──
  const todayPaymentData = useMemo(() => {
    if (!todayProfit) return []
    return [
      { name: "Cash", value: todayProfit.cashTotal, color: PIE_COLORS[0] },
      { name: "Card", value: todayProfit.cardTotal, color: PIE_COLORS[1] },
      { name: "Insurance", value: todayProfit.insuranceTotal, color: PIE_COLORS[2] },
    ].filter((d) => d.value > 0)
  }, [todayProfit])

  const salesTrendData = useMemo(() => {
    return revenueTrend.map((r) => ({ ...r, revenue: Math.round(r.revenue * 100) / 100 }))
  }, [revenueTrend])

  const sparklineData = useMemo(() => salesTrendData.map((d) => d.revenue), [salesTrendData])

  const profitTrendChartData = useMemo(() => {
    if (!profitTrend) return []
    return profitTrend.map((d) => ({
      period: d.period,
      profit: d.grossProfit,
      margin: d.margin,
      revenue: d.totalRevenue,
    }))
  }, [profitTrend])

  const isProfitable = todayProfit ? todayProfit.grossProfit >= 0 : true

  // ── Loading skeleton ──
  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-60 mt-1.5" />
        </div>
        {/* Metric cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} size="sm">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="size-4" />
                </div>
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-24" />
                <Skeleton className="h-3 w-32 mt-2" />
              </CardContent>
            </Card>
          ))}
        </div>
        {/* Profit cards */}
        <Skeleton className="h-24 w-full rounded-xl" />
        {/* Charts row */}
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-[260px] rounded-lg" />
          <Skeleton className="h-[260px] rounded-lg" />
        </div>
        {/* POs + Recent Sales */}
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-[260px] rounded-lg" />
          <Skeleton className="h-[260px] rounded-lg" />
        </div>
        {/* Top Profit + Profit Trend */}
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-[260px] rounded-lg" />
          <Skeleton className="h-[260px] rounded-lg" />
        </div>
        {/* Low stock + Expiring + Stock Valuation */}
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-[240px] rounded-lg" />
          <Skeleton className="h-[240px] rounded-lg" />
          <Skeleton className="h-[240px] rounded-lg" />
        </div>
        <Skeleton className="h-12 rounded-lg" />
      </div>
    )
  }

  // ── Metrics ──
  const metrics = [
    {
      title: "Today's Sales",
      value: todaySales ? formatCurrency(todaySales.total_sales) : "$0.00",
      description: `${todaySales?.transaction_count ?? 0} transaction${todaySales?.transaction_count !== 1 ? "s" : ""}`,
      icon: DollarSign,
      color: "text-blue-600",
      bg: "bg-blue-50 dark:bg-blue-950/30",
      href: "/pos",
    },
    {
      title: "Low Stock Items",
      value: String(stats?.lowStockCount ?? 0),
      description: "Items below minimum",
      icon: AlertTriangle,
      color: stats && stats.lowStockCount > 0 ? "text-amber-600" : "text-muted-foreground",
      bg: stats && stats.lowStockCount > 0 ? "bg-amber-50 dark:bg-amber-950/30" : "bg-muted/50",
      href: "/inventory",
    },
    {
      title: "Expiring Soon",
      value: String(stats?.expiringCount ?? 0),
      description: "Within 30 days",
      icon: Clock,
      color: stats && stats.expiringCount > 0 ? "text-rose-600" : "text-muted-foreground",
      bg: stats && stats.expiringCount > 0 ? "bg-rose-50 dark:bg-rose-950/30" : "bg-muted/50",
      href: "/inventory",
    },
    {
      title: "Active Prescriptions",
      value: String(activePrescriptions),
      description: "Currently active",
      icon: FileText,
      color: "text-violet-600",
      bg: "bg-violet-50 dark:bg-violet-950/30",
      href: "/prescriptions",
    },
    {
      title: "Inventory Items",
      value: String(stats?.totalDrugs ?? 0),
      description: `${stats?.categoriesCount ?? 0} categories`,
      icon: Pill,
      color: "text-emerald-600",
      bg: "bg-emerald-50 dark:bg-emerald-950/30",
      href: "/inventory",
    },
  ]

  // ── Payment method icons ──
  const paymentIcons: Record<string, React.ElementType> = {
    cash: DollarSign,
    card: ShoppingCart,
    insurance: FileText,
  }

  // ── PO status badges ──
  const poStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      pending: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800",
      approved: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-800",
      ordered: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/30 dark:text-violet-400 dark:border-violet-800",
    }
    return styles[status] || ""
  }

  const openStatuses = posSummary?.openOrders ?? []
  const hasPo = posSummary && posSummary.totalOpenOrders > 0

  return (
    <div className="space-y-6">
      {/* ── HEADER ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-medium tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Notification Bell */}
          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={() => setShowNotifications(!showNotifications)}
            >
              <Bell className="size-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Button>
            {showNotifications && notifications.length > 0 && (
              <div className="absolute right-0 top-full z-50 mt-2 w-80 rounded-lg border bg-popover shadow-lg animate-in fade-in slide-in-from-top-1">
                <div className="flex items-center justify-between border-b px-3 py-2">
                  <span className="text-xs font-medium">Notifications</span>
                  <button
                    onClick={dismissAll}
                    className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Dismiss all
                  </button>
                </div>
                <div className="max-h-64 space-y-0.5 overflow-y-auto p-1">
                  {notifications.slice(0, 10).map((n) => (
                    <div
                      key={n.id}
                      className="flex items-start gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => {
                        dismissNotification(n.id)
                        navigate(n.type === "low_stock" ? "/inventory" : "/inventory")
                      }}
                    >
                      {n.type === "low_stock" ? (
                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
                      ) : (
                        <Clock className="mt-0.5 size-3.5 shrink-0 text-rose-500" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate">{n.drug.name}</p>
                        <p className="text-muted-foreground">
                          {n.type === "low_stock"
                            ? `Stock: ${n.drug.stockQuantity ?? 0} / Min: ${n.drug.minStockLevel ?? 0}`
                            : `Expiring ${n.drug.expiryDate ? new Date(n.drug.expiryDate).toLocaleDateString() : ""}`}
                        </p>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); dismissNotification(n.id) }}
                        className="shrink-0 text-muted-foreground hover:text-foreground"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <Badge variant="outline" className="gap-1 text-xs">
            <Activity className="size-3" />
            {todaySales?.transaction_count ?? 0} transactions today
          </Badge>
          <Button size="sm" className="h-8 text-xs" onClick={() => navigate("/pos")}>
            <ShoppingCart className="size-3.5 mr-1" />
            New Sale
          </Button>
        </div>
      </div>

      {/* ── Error banner ── */}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400">
          {error}
        </div>
      )}

      {/* ── ROW 1: Key Metrics ── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {metrics.map((metric) => (
          <StatCard key={metric.title} {...metric} />
        ))}
      </div>

      {/* ── ROW 2: Today's Profit Widget ── */}
      <div className="rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <div className="flex items-center gap-2">
            <div className={cn(
              "rounded p-1.5",
              isProfitable ? "bg-emerald-50 dark:bg-emerald-950/30" : "bg-rose-50 dark:bg-rose-950/30",
            )}>
              {isProfitable
                ? <TrendingUp className="size-4 text-emerald-600" />
                : <TrendingDown className="size-4 text-rose-600" />
              }
            </div>
            <div>
              <h2 className="text-sm font-medium">Today's Profit Summary</h2>
              <p className="text-xs text-muted-foreground">
                {todayProfit?.transactionCount ?? 0} transaction{todayProfit?.transactionCount !== 1 ? "s" : ""}
                {todayProfit && ` · ${formatCurrency(todayProfit.totalRevenue)} in sales`}
              </p>
            </div>
          </div>
          <Sparkline data={sparklineData} color={isProfitable ? "#22c55e" : "#ef4444"} />
        </div>
        <div className="grid gap-px sm:grid-cols-4 bg-border/50">
          {[
            {
              label: "Revenue",
              value: formatCurrency(todayProfit?.totalRevenue ?? 0),
              icon: DollarSign,
              color: "text-blue-600",
              bg: "bg-blue-50 dark:bg-blue-950/30",
            },
            {
              label: "Cost",
              value: formatCurrency(todayProfit?.totalCost ?? 0),
              icon: Package,
              color: "text-rose-600",
              bg: "bg-rose-50 dark:bg-rose-950/30",
            },
            {
              label: "Gross Profit",
              value: formatCurrency(todayProfit?.grossProfit ?? 0),
              icon: Wallet,
              color: isProfitable ? "text-emerald-600" : "text-rose-600",
              bg: isProfitable ? "bg-emerald-50 dark:bg-emerald-950/30" : "bg-rose-50 dark:bg-rose-950/30",
            },
            {
              label: "Profit Margin",
              value: todayProfit ? `${todayProfit.overallMargin}%` : "0%",
              icon: Activity,
              color: todayProfit && todayProfit.overallMargin >= 20
                ? "text-emerald-600"
                : todayProfit && todayProfit.overallMargin >= 10
                ? "text-amber-600"
                : "text-rose-600",
              bg: "bg-violet-50 dark:bg-violet-950/30",
            },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-3 bg-card px-5 py-3.5">
              <div className={cn("rounded p-1.5", item.bg)}>
                <item.icon className={cn("size-4", item.color)} />
              </div>
              <div>
                <p className="text-[11px] font-medium text-muted-foreground">{item.label}</p>
                <p className={cn("text-base font-semibold tracking-tight", item.color)}>{item.value}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── ROW 3: Charts ── */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Sales Trend */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Sales Trend</CardTitle>
              <CardDescription className="text-xs">Last 7 days</CardDescription>
            </div>
            {salesTrendData.length > 0 && (
              <Badge variant="secondary" className="text-xs">
                {formatCompact(salesTrendData.reduce((s, r) => s + r.revenue, 0))} total
              </Badge>
            )}
          </CardHeader>
          <CardContent className="pl-0">
            {salesTrendData.length === 0 ? (
              <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
                No sales data for the past 7 days
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={salesTrendData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="period" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={50} tickFormatter={(v) => `$${(v / 1000).toFixed(v >= 1000 ? 1 : 0)}`} />
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: "var(--radius)", fontSize: 12 }}
                    formatter={(v: number) => [formatCurrency(v), "Revenue"]}
                  />
                  <Bar dataKey="revenue" radius={[4, 4, 0, 0]} fill="hsl(var(--primary))" maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Payment Donut */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Today's Payment Breakdown</CardTitle>
            <CardDescription className="text-xs">
              {todayProfit ? formatCurrency(todayProfit.totalRevenue) : "$0.00"} total
            </CardDescription>
          </CardHeader>
          <CardContent>
            {todayPaymentData.length === 0 ? (
              <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">No payments today</div>
            ) : (
              <div className="flex items-center gap-6">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={todayPaymentData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} innerRadius={50} paddingAngle={3}>
                      {todayPaymentData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: "var(--radius)", fontSize: 12 }}
                      formatter={(v: number) => [formatCurrency(v), "Amount"]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="shrink-0 space-y-2.5">
                  {todayPaymentData.map((entry) => {
                    const total = todayPaymentData.reduce((s, d) => s + d.value, 0)
                    const pct = total > 0 ? Math.round((entry.value / total) * 100) : 0
                    return (
                      <div key={entry.name} className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
                        <div>
                          <p className="text-xs font-medium">{entry.name}</p>
                          <p className="text-[11px] text-muted-foreground tabular-nums">{pct}% · {formatCurrency(entry.value)}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── ROW 4: Pending Purchase Orders + Recent Sales Feed ── */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Pending Purchase Orders */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Truck className={cn("size-4", hasPo ? "text-blue-500" : "text-muted-foreground")} />
              <CardTitle className="text-sm">Pending Purchase Orders</CardTitle>
              {hasPo && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                  {posSummary.totalOpenOrders}
                </Badge>
              )}
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => navigate("/purchase-orders")}>
              <ChevronRight className="size-4" />
            </Button>
          </CardHeader>
          <CardContent>
            {!hasPo ? (
              <div className="flex h-[180px] flex-col items-center justify-center text-sm text-muted-foreground">
                <Package className="mb-1.5 size-8 text-muted-foreground/40" />
                <p>No open purchase orders</p>
                <Button variant="link" size="sm" className="mt-1 h-auto text-xs" onClick={() => navigate("/purchase-orders")}>
                  Create one
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {/* Summary bar */}
                <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                  <span className="text-xs text-muted-foreground">
                    <strong className="text-foreground">{posSummary.totalOpenOrders}</strong> open order{posSummary.totalOpenOrders !== 1 ? "s" : ""}
                  </span>
                  <span className="text-xs font-medium tabular-nums">{formatCurrency(posSummary.totalOpenValue)}</span>
                </div>
                {/* PO list */}
                {openStatuses.slice(0, 3).map((po) => (
                  <div
                    key={po._id}
                    className="flex items-center justify-between rounded-lg border bg-card px-3 py-2 cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => navigate(`/purchase-orders`)}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{po.poNumber}</p>
                      <p className="text-xs text-muted-foreground truncate">{po.supplierName} · {po.itemCount} item{po.itemCount !== 1 ? "s" : ""}</p>
                    </div>
                    <div className="flex items-center gap-2 ml-2">
                      <span className="text-xs font-medium tabular-nums">{formatCurrency(po.total)}</span>
                      <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0 capitalize", poStatusBadge(po.status))}>
                        {po.status}
                      </Badge>
                    </div>
                  </div>
                ))}
                {posSummary.totalOpenOrders > 3 && (
                  <button
                    onClick={() => navigate("/purchase-orders")}
                    className="flex w-full items-center justify-center gap-1 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    View {posSummary.totalOpenOrders - 3} more
                    <ArrowRight className="size-3" />
                  </button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Sales Feed */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Receipt className="size-4 text-emerald-500" />
              <CardTitle className="text-sm">Recent Sales</CardTitle>
              {recentSales && recentSales.length > 0 && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                  {recentSales.length}
                </Badge>
              )}
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => navigate("/pos")}>
              <ChevronRight className="size-4" />
            </Button>
          </CardHeader>
          <CardContent>
            {!recentSales || recentSales.length === 0 ? (
              <div className="flex h-[180px] flex-col items-center justify-center text-sm text-muted-foreground">
                <ShoppingCart className="mb-1.5 size-8 text-muted-foreground/40" />
                <p>No sales yet today</p>
                <Button variant="link" size="sm" className="mt-1 h-auto text-xs" onClick={() => navigate("/pos")}>
                  Make your first sale
                </Button>
              </div>
            ) : (
              <div className="space-y-1">
                {recentSales.map((sale) => {
                  const PayIcon = paymentIcons[sale.paymentMethod] || DollarSign
                  return (
                    <div
                      key={sale._id}
                      className="flex items-center justify-between rounded-lg border bg-card px-3 py-2 cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => navigate("/pos")}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className={cn(
                          "rounded p-1 shrink-0",
                          sale.paymentMethod === "cash" ? "bg-emerald-50 dark:bg-emerald-950/30" :
                          sale.paymentMethod === "card" ? "bg-blue-50 dark:bg-blue-950/30" :
                          "bg-violet-50 dark:bg-violet-950/30",
                        )}>
                          <PayIcon className={cn(
                            "size-3",
                            sale.paymentMethod === "cash" ? "text-emerald-600" :
                            sale.paymentMethod === "card" ? "text-blue-600" :
                            "text-violet-600",
                          )} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{sale.customerName}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {sale.invoiceNumber} · {timeAgo(sale.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right ml-2 shrink-0">
                        <p className="text-sm font-semibold tabular-nums">{formatCurrency(sale.total)}</p>
                        <p className="text-[10px] text-muted-foreground capitalize">{sale.paymentMethod}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── ROW 5: Top Profit Drugs + 30-Day Profit Trend ── */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Top Profit Drugs (horizontal bar chart) */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUpIcon className="size-4 text-emerald-500" />
              <CardTitle className="text-sm">Top Profit Drugs</CardTitle>
              {topProfitDrugs && topProfitDrugs.length > 0 && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                  Last 30 days
                </Badge>
              )}
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => navigate("/reports")}>
              <ChevronRight className="size-4" />
            </Button>
          </CardHeader>
          <CardContent>
            {!topProfitDrugs || topProfitDrugs.length === 0 ? (
              <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">No profit data for the past 30 days</div>
            ) : (
              <div className="space-y-2.5">
                {topProfitDrugs.map((drug) => {
                  const pct = Math.min(drug.margin, 100)
                  const isGoodMargin = drug.margin >= 30
                  const isOkMargin = drug.margin >= 15
                  return (
                    <div key={drug.rank} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium truncate max-w-[180px]">{drug.drugName}</span>
                        <span className="tabular-nums text-muted-foreground ml-2">
                          <span className="font-semibold text-foreground">{formatCurrency(drug.grossProfit)}</span>
                          {" · "}
                          <span className={cn(
                            isGoodMargin ? "text-emerald-600" : isOkMargin ? "text-amber-600" : "text-rose-600",
                          )}>
                            {drug.margin}%
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            isGoodMargin ? "bg-emerald-500" : isOkMargin ? "bg-amber-500" : "bg-rose-500",
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 30-Day Profit Trend (line chart) */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <LineChart className="size-4 text-indigo-500" />
              <CardTitle className="text-sm">30-Day Profit Trend</CardTitle>
              {profitTrendChartData.length > 0 && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                  {profitTrendChartData.length} days
                </Badge>
              )}
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => navigate("/reports")}>
              <ChevronRight className="size-4" />
            </Button>
          </CardHeader>
          <CardContent className="pl-0">
            {profitTrendChartData.length === 0 ? (
              <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">No profit data available</div>
            ) : (
              <div className="space-y-1">
                {/* Mini summary */}
                <div className="flex items-center gap-3 px-5 pb-2">
                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <span className="size-2 rounded-full bg-emerald-500 inline-block" />
                    Profit
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <span className="size-2 rounded-full bg-blue-400 inline-block" />
                    Revenue
                  </div>
                </div>
                <ResponsiveContainer width="100%" height={200}>
                  <ReLineChart data={profitTrendChartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="period"
                      tick={{ fontSize: 9 }}
                      tickLine={false}
                      axisLine={false}
                      interval="preserveStartEnd"
                      tickFormatter={(v) => {
                        const d = new Date(v)
                        return d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
                      }}
                    />
                    <YAxis tick={{ fontSize: 9 }} tickLine={false} axisLine={false} width={40} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip
                      contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: "var(--radius)", fontSize: 11 }}
                      formatter={(v: number, name: string) => [formatCurrency(v), name === "profit" ? "Gross Profit" : "Revenue"]}
                    />
                    <Line type="monotone" dataKey="revenue" stroke="#60a5fa" strokeWidth={1.5} dot={false} activeDot={{ r: 3 }} />
                    <Line type="monotone" dataKey="profit" stroke="#22c55e" strokeWidth={2} dot={false} activeDot={{ r: 3 }} />
                  </ReLineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── ROW 6: Low Stock + Expiring + Stock Valuation ── */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Low Stock */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className={cn("size-4", lowStockDrugs.length > 0 ? "text-amber-500" : "text-muted-foreground")} />
              <CardTitle className="text-sm">Low Stock</CardTitle>
              {lowStockDrugs.length > 0 && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{lowStockDrugs.length}</Badge>}
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => navigate("/inventory")}>
              <ChevronRight className="size-4" />
            </Button>
          </CardHeader>
          <CardContent>
            {lowStockDrugs.length === 0 ? (
              <div className="flex items-center justify-center py-6 text-sm text-muted-foreground">
                <Package className="mr-2 size-4" /> All items are well stocked
              </div>
            ) : (
              <div className="space-y-1.5">
                {lowStockDrugs.slice(0, 4).map((drug) => {
                  const ratio = drug.minStockLevel > 0 ? Math.min(drug.stockQuantity / drug.minStockLevel, 1) : 0
                  return (
                    <div
                      key={drug._id}
                      className="flex items-center justify-between rounded-lg border bg-card px-3 py-1.5 cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => navigate("/inventory")}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium truncate">{drug.name}</p>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <div className="h-1.5 w-14 overflow-hidden rounded-full bg-muted">
                            <div className={cn("h-full rounded-full", ratio <= 0.25 ? "bg-rose-500" : ratio <= 0.5 ? "bg-amber-500" : "bg-amber-400")} style={{ width: `${ratio * 100}%` }} />
                          </div>
                          <span className="text-[10px] text-muted-foreground tabular-nums">{drug.stockQuantity} / {drug.minStockLevel}</span>
                        </div>
                      </div>
                      <Badge variant="outline" className={cn(
                        "shrink-0 ml-2 text-[10px] px-1.5 py-0",
                        drug.stockQuantity === 0 ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-800" : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800",
                      )}>{drug.stockQuantity === 0 ? "Out" : "Low"}</Badge>
                    </div>
                  )
                })}
                {lowStockDrugs.length > 4 && (
                  <button onClick={() => navigate("/inventory")} className="flex w-full items-center justify-center gap-1 py-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
                    View {lowStockDrugs.length - 4} more <ArrowRight className="size-3" />
                  </button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Expiring */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className={cn("size-4", expiringDrugs.length > 0 ? "text-rose-500" : "text-muted-foreground")} />
              <CardTitle className="text-sm">Expiring Drugs</CardTitle>
              {expiringDrugs.length > 0 && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{expiringDrugs.length}</Badge>}
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => navigate("/inventory")}>
              <ChevronRight className="size-4" />
            </Button>
          </CardHeader>
          <CardContent>
            {expiringDrugs.length === 0 ? (
              <div className="flex items-center justify-center py-6 text-sm text-muted-foreground">
                <Sparkles className="mr-2 size-4" /> No items expiring soon
              </div>
            ) : (
              <div className="space-y-1.5">
                {expiringDrugs.slice(0, 4).map((drug) => {
                  const daysLeft = getDaysLeft(drug.expiryDate || "")
                  const isExpired = daysLeft !== null && daysLeft <= 0
                  const isUrgent = daysLeft !== null && daysLeft > 0 && daysLeft <= 7
                  return (
                    <div
                      key={drug._id}
                      className="flex items-center justify-between rounded-lg border bg-card px-3 py-1.5 cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => navigate("/inventory")}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium truncate">{drug.name}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {drug.expiryDate ? new Date(drug.expiryDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}
                        </p>
                      </div>
                      <Badge variant="outline" className={cn(
                        "shrink-0 ml-2 text-[10px] px-1.5 py-0",
                        isExpired ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-800" :
                        isUrgent ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800" : "",
                      )}>{isExpired ? "Expired" : `${daysLeft}d`}</Badge>
                    </div>
                  )
                })}
                {expiringDrugs.length > 4 && (
                  <button onClick={() => navigate("/inventory")} className="flex w-full items-center justify-center gap-1 py-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
                    View {expiringDrugs.length - 4} more <ArrowRight className="size-3" />
                  </button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Stock Valuation */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="size-4 text-cyan-500" />
              <CardTitle className="text-sm">Stock Valuation</CardTitle>
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => navigate("/inventory")}>
              <ChevronRight className="size-4" />
            </Button>
          </CardHeader>
          <CardContent>
            {!valuation ? (
              <div className="flex h-[196px] items-center justify-center text-sm text-muted-foreground">
                No inventory data
              </div>
            ) : (
              <div className="space-y-3">
                {/* Main metric */}
                <div className="rounded-lg bg-muted/50 px-4 py-3">
                  <p className="text-[11px] font-medium text-muted-foreground">Total Inventory Value (Cost)</p>
                  <p className="text-xl font-semibold tracking-tight text-cyan-600">{formatCurrency(valuation.totalCostValue)}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {formatNumber(valuation.totalItems)} units across {valuation.drugCount} drugs
                  </p>
                </div>

                {/* Retail value */}
                <div className="flex items-center justify-between rounded-lg border bg-card px-3 py-2">
                  <div>
                    <p className="text-[11px] font-medium text-muted-foreground">Retail Value</p>
                    <p className="text-sm font-semibold tracking-tight text-blue-600">{formatCurrency(valuation.totalRetailValue)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-medium text-muted-foreground">Potential Profit</p>
                    <p className={cn(
                      "text-sm font-semibold tracking-tight",
                      valuation.potentialProfit >= 0 ? "text-emerald-600" : "text-rose-600",
                    )}>
                      {valuation.potentialProfit >= 0 ? "+" : ""}{formatCurrency(valuation.potentialProfit)}
                    </p>
                  </div>
                </div>

                {/* Margin bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>Cost {formatCurrency(valuation.totalCostValue)}</span>
                    <span>Retail {formatCurrency(valuation.totalRetailValue)}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-rose-400 via-amber-400 to-emerald-400"
                      style={{ width: `${Math.min((valuation.totalRetailValue / (valuation.totalCostValue || 1)) * 50, 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Quick Stats Row ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card size="sm" className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate("/prescriptions")}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-medium text-muted-foreground">Active RX</CardTitle>
              <FileText className="size-3.5 text-violet-500" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold tracking-tight text-violet-600">{activePrescriptions}</div>
            <p className="mt-0.5 text-xs text-muted-foreground">Prescriptions</p>
          </CardContent>
        </Card>
        <Card size="sm" className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate("/reports")}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-medium text-muted-foreground">Categories</CardTitle>
              <BarChart3 className="size-3.5 text-emerald-500" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold tracking-tight text-emerald-600">{stats?.categoriesCount ?? 0}</div>
            <p className="mt-0.5 text-xs text-muted-foreground">Drug categories</p>
          </CardContent>
        </Card>
        <Card size="sm" className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate("/suppliers")}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-medium text-muted-foreground">Open POs</CardTitle>
              <Truck className="size-3.5 text-blue-500" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold tracking-tight text-blue-600">{posSummary?.totalOpenOrders ?? 0}</div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {posSummary ? formatCurrency(posSummary.totalOpenValue) : "—"} in transit
            </p>
          </CardContent>
        </Card>
        <Card size="sm" className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate("/inventory")}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-medium text-muted-foreground">Unit Value</CardTitle>
              <DollarSign className="size-3.5 text-cyan-500" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold tracking-tight text-cyan-600">
              {valuation ? formatCurrency(valuation.totalCostValue / (valuation.totalItems || 1)) : "—"}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">Avg cost per unit</p>
          </CardContent>
        </Card>
      </div>

      {/* ── Quick Actions Footer ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 px-5 py-3.5">
        <div className="flex items-center gap-3 text-sm">
          <Activity className="size-4 text-muted-foreground" />
          <span>
            <strong className="font-medium">{stats?.totalDrugs ?? 0}</strong> drugs in inventory
            {valuation && (
              <span className="text-muted-foreground ml-1">
                · <strong className="text-cyan-600">{formatCurrency(valuation.totalCostValue)}</strong> total value
              </span>
            )}
            {todayProfit && (
              <span className="text-muted-foreground ml-1">
                · <strong className={cn(isProfitable ? "text-emerald-600" : "text-rose-600")}>
                  {isProfitable ? "+" : ""}{formatCurrency(todayProfit.grossProfit)}
                </strong> profit today
              </span>
            )}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => navigate("/reports")}>
            <BarChart3 className="size-3.5 mr-1" />
            View Reports
          </Button>
          <Button size="sm" className="h-8 text-xs" onClick={() => navigate("/purchase-orders")}>
            <Package className="size-3.5 mr-1" />
            Purchase Orders
          </Button>
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => navigate("/suppliers")}>
            <Truck className="size-3.5 mr-1" />
            Suppliers
          </Button>
        </div>
      </div>
    </div>
  )
}
