import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { api, type SalesReportResponse, type TopDrugsResponse, type RevenueResponse, type ProfitResponse, type ProfitByDrugResponse, type Drug } from "@/lib/api"
import { cn } from "@/lib/utils"
import {
  BarChart3,
  TrendingUp,
  DollarSign,
  Pill,
  FileDown,
  Calendar,
  ChevronDown,
  Loader2,
  ArrowUpRight,
  ArrowDownRight,
  Package,
  AlertTriangle,
  Clock,
  FileText,
  CreditCard,
  Wallet,
  Activity,
} from "lucide-react"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts"

const PIE_COLORS = ["#22c55e", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6", "#f97316"]

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount)
}

function formatNumber(n: number) {
  return new Intl.NumberFormat("en-US").format(n)
}

type Tab = "sales" | "top-drugs" | "revenue" | "inventory" | "profit" | "profit-by-drug"

const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "sales", label: "Sales Report", icon: DollarSign },
  { id: "top-drugs", label: "Top Selling Drugs", icon: TrendingUp },
  { id: "revenue", label: "Revenue Analytics", icon: BarChart3 },
  { id: "inventory", label: "Inventory Report", icon: Pill },
  { id: "profit", label: "Profit Report", icon: TrendingUp },
  { id: "profit-by-drug", label: "Top Profit Drugs", icon: DollarSign },
]

function DateRangeSelector({
  dateFrom,
  dateTo,
  onChange,
}: {
  dateFrom: string
  dateTo: string
  onChange: (from: string, to: string) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <Calendar className="size-4 text-muted-foreground" />
      <Input
        type="date"
        value={dateFrom}
        onChange={(e) => onChange(e.target.value, dateTo)}
        className="h-8 w-[140px] text-xs"
      />
      <span className="text-xs text-muted-foreground">to</span>
      <Input
        type="date"
        value={dateTo}
        onChange={(e) => onChange(dateFrom, e.target.value)}
        className="h-8 w-[140px] text-xs"
      />
    </div>
  )
}

// ── Sales Report Tab ──────────────────────────────────────────────
function SalesReportTab() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<SalesReportResponse | null>(null)
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("daily")
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 30)
    return d.toISOString().split("T")[0]
  })
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split("T")[0])

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const res = await api.sales.reports({ period, date_from: dateFrom, date_to: dateTo })
        setData(res)
      } catch (err) {
        console.error("Failed to fetch sales report:", err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [period, dateFrom, dateTo])

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full rounded-lg" />
        ))}
      </div>
    )
  }

  if (!data || data.reports.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <DollarSign className="mb-3 size-12 text-muted-foreground/30" />
        <p className="text-sm font-medium">No sales data</p>
        <p className="text-xs text-muted-foreground mt-1">
          Try adjusting the date range
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Period Selector & Date Range */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex overflow-hidden rounded-md border">
          {(["daily", "weekly", "monthly"] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={cn(
                "px-3 py-1.5 text-xs font-medium transition-colors",
                period === p
                  ? "bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-muted",
              )}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>
        <DateRangeSelector dateFrom={dateFrom} dateTo={dateTo} onChange={(from, to) => { setDateFrom(from); setDateTo(to) }} />
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Sales</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold tracking-tight">{formatCurrency(data.summary.totalSales)}</div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {formatNumber(data.summary.totalTransactions)} transactions
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-xs font-medium text-muted-foreground">Avg. Transaction</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold tracking-tight">{formatCurrency(data.summary.avgTransaction)}</div>
            <p className="mt-0.5 text-xs text-muted-foreground">Per transaction average</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-xs font-medium text-muted-foreground">Periods</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold tracking-tight">{data.reports.length}</div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {period === "daily" ? "Days" : period === "weekly" ? "Weeks" : "Months"} with data
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Sales Trend</CardTitle>
        </CardHeader>
        <CardContent className="pl-0">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data.reports}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
              <XAxis
                dataKey="period"
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "var(--radius)",
                  fontSize: 12,
                }}
                formatter={(v: number) => [formatCurrency(v), "Sales"]}
              />
              <Bar dataKey="totalSales" radius={[4, 4, 0, 0]} fill="hsl(var(--primary))" maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Payment Method Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Payment Method Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: "Cash", value: data.reports.reduce((s, r) => s + r.cashTotal, 0), color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-950/30" },
              { label: "Card", value: data.reports.reduce((s, r) => s + r.cardTotal, 0), color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-950/30" },
              { label: "Insurance", value: data.reports.reduce((s, r) => s + r.insuranceTotal, 0), color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-950/30" },
            ].map((m) => (
              <div key={m.label} className={cn("rounded-lg border p-3", m.bg)}>
                <p className={cn("text-xs font-medium", m.color)}>{m.label}</p>
                <p className="mt-1 text-lg font-semibold">{formatCurrency(m.value)}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Data Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Detailed Breakdown</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Period</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Sales</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Transactions</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Avg</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">
                    <span className="text-emerald-600">Cash</span>
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">
                    <span className="text-blue-600">Card</span>
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">
                    <span className="text-amber-600">Insurance</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.reports.map((r) => (
                  <tr key={r.period} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2.5 font-medium">{r.period}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatCurrency(r.totalSales)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{r.transactionCount}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatCurrency(r.avgTransaction)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-emerald-600">{formatCurrency(r.cashTotal)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-blue-600">{formatCurrency(r.cardTotal)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-amber-600">{formatCurrency(r.insuranceTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ── Top Selling Drugs Tab ─────────────────────────────────────────
function TopDrugsTab() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<TopDrugsResponse | null>(null)
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 30)
    return d.toISOString().split("T")[0]
  })
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split("T")[0])

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const res = await api.sales.topDrugs({ limit: 20, date_from: dateFrom, date_to: dateTo })
        setData(res)
      } catch (err) {
        console.error("Failed to fetch top drugs:", err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [dateFrom, dateTo])

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full rounded-lg" />
        ))}
      </div>
    )
  }

  if (!data || data.topDrugs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <TrendingUp className="mb-3 size-12 text-muted-foreground/30" />
        <p className="text-sm font-medium">No drug sales data</p>
        <p className="text-xs text-muted-foreground mt-1">
          Start making sales to see top-selling drugs
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Date Range & Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateRangeSelector dateFrom={dateFrom} dateTo={dateTo} onChange={(from, to) => { setDateFrom(from); setDateTo(to) }} />
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-xs">
            Total: {formatCurrency(data.totalRevenue)}
          </Badge>
        </div>
      </div>

      {/* Pie Chart */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Revenue Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={data.topDrugs.slice(0, 8)}
                  dataKey="totalRevenue"
                  nameKey="drugName"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  innerRadius={50}
                  paddingAngle={2}
                >
                  {data.topDrugs.slice(0, 8).map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "var(--radius)",
                    fontSize: 12,
                  }}
                  formatter={(v: number) => [formatCurrency(v), "Revenue"]}
                />
                <Legend
                  wrapperStyle={{ fontSize: 11 }}
                  formatter={(value: string) => (
                    <span className="text-xs text-muted-foreground">{value}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Horizontal Bar Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Quantity Sold</CardTitle>
          </CardHeader>
          <CardContent className="pl-0">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.topDrugs.slice(0, 10)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                <XAxis type="number" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis
                  dataKey="drugName"
                  type="category"
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={120}
                />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "var(--radius)",
                    fontSize: 12,
                  }}
                  formatter={(v: number) => [formatNumber(v), "Quantity"]}
                />
                <Bar dataKey="totalQuantity" radius={[0, 4, 4, 0]} fill="hsl(var(--primary))" maxBarSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Top Drugs Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Top Selling Drugs</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">#</th>
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Drug</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Qty Sold</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Revenue</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">% of Total</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Sales</th>
                </tr>
              </thead>
              <tbody>
                {data.topDrugs.map((drug) => (
                  <tr key={drug.drugId} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2.5">
                      <span className={cn(
                        "flex size-5 items-center justify-center rounded-full text-[10px] font-medium",
                        drug.rank <= 3 ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
                      )}>
                        {drug.rank}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-medium">{drug.drugName}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatNumber(drug.totalQuantity)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-medium">{formatCurrency(drug.totalRevenue)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      <div className="flex items-center justify-end gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${Math.min(drug.percentage, 100)}%` }}
                          />
                        </div>
                        <span className="text-muted-foreground">{drug.percentage}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{drug.saleCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ── Revenue Analytics Tab ─────────────────────────────────────────
function RevenueAnalyticsTab() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<RevenueResponse | null>(null)
  const [granularity, setGranularity] = useState<"daily" | "weekly" | "monthly">("daily")
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 90)
    return d.toISOString().split("T")[0]
  })
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split("T")[0])

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const res = await api.sales.revenue({ granularity, date_from: dateFrom, date_to: dateTo })
        setData(res)
      } catch (err) {
        console.error("Failed to fetch revenue analytics:", err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [granularity, dateFrom, dateTo])

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-lg" />
        ))}
        <div className="col-span-full">
          <Skeleton className="h-[300px] rounded-lg" />
        </div>
      </div>
    )
  }

  if (!data || data.trend.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <BarChart3 className="mb-3 size-12 text-muted-foreground/30" />
        <p className="text-sm font-medium">No revenue data</p>
        <p className="text-xs text-muted-foreground mt-1">
          Expand your date range to see trends
        </p>
      </div>
    )
  }

  const summaryCards = [
    {
      title: "Total Revenue",
      value: formatCurrency(data.summary.totalRevenue),
      icon: DollarSign,
      color: "text-emerald-600",
      bg: "bg-emerald-50 dark:bg-emerald-950/30",
    },
    {
      title: "Total Transactions",
      value: formatNumber(data.summary.totalTransactions),
      icon: Activity,
      color: "text-blue-600",
      bg: "bg-blue-50 dark:bg-blue-950/30",
    },
    {
      title: "Avg. Revenue / Period",
      value: formatCurrency(data.summary.averageRevenue),
      icon: Wallet,
      color: "text-violet-600",
      bg: "bg-violet-50 dark:bg-violet-950/30",
      trend: data.summary.growthRate,
    },
    {
      title: "Growth Rate",
      value: `${data.summary.growthRate > 0 ? "+" : ""}${data.summary.growthRate}%`,
      icon: data.summary.growthRate >= 0 ? ArrowUpRight : ArrowDownRight,
      color: data.summary.growthRate >= 0 ? "text-emerald-600" : "text-rose-600",
      bg: data.summary.growthRate >= 0
        ? "bg-emerald-50 dark:bg-emerald-950/30"
        : "bg-rose-50 dark:bg-rose-950/30",
    },
  ]

  return (
    <div className="space-y-6">
      {/* Granularity & Date */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex overflow-hidden rounded-md border">
          {(["daily", "weekly", "monthly"] as const).map((g) => (
            <button
              key={g}
              onClick={() => setGranularity(g)}
              className={cn(
                "px-3 py-1.5 text-xs font-medium transition-colors",
                granularity === g
                  ? "bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-muted",
              )}
            >
              {g.charAt(0).toUpperCase() + g.slice(1)}
            </button>
          ))}
        </div>
        <DateRangeSelector dateFrom={dateFrom} dateTo={dateTo} onChange={(from, to) => { setDateFrom(from); setDateTo(to) }} />
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summaryCards.map((card) => (
          <Card key={card.title} size="sm">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs font-medium text-muted-foreground">{card.title}</CardTitle>
                <div className={cn("rounded p-1", card.bg)}>
                  <card.icon className={cn("size-3.5", card.color)} />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className={cn("text-lg font-semibold tracking-tight", card.color)}>{card.value}</div>
              {card.trend !== undefined && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Vs. previous period
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Revenue Line Chart */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">Revenue Trend</CardTitle>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="size-2.5 rounded bg-primary" /> Revenue
              </span>
              <span className="flex items-center gap-1">
                <span className="size-2.5 rounded bg-amber-400" /> Taxes
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pl-0">
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data.trend}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
              <XAxis
                dataKey="period"
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "var(--radius)",
                  fontSize: 12,
                }}
                formatter={(v: number, name: string) => {
                  if (name === "revenue") return [formatCurrency(v), "Revenue"]
                  if (name === "taxes") return [formatCurrency(v), "Taxes"]
                  return [v, name]
                }}
              />
              <Line
                type="monotone"
                dataKey="revenue"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: "hsl(var(--primary))" }}
              />
              <Line
                type="monotone"
                dataKey="taxes"
                stroke="#f59e0b"
                strokeWidth={1.5}
                dot={false}
                strokeDasharray="4 4"
                activeDot={{ r: 3, fill: "#f59e0b" }}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Revenue Breakdown */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Discounts vs Revenue</CardTitle>
          </CardHeader>
          <CardContent className="pl-0">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data.trend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="period" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={50} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "var(--radius)",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="revenue" radius={[3, 3, 0, 0]} fill="hsl(var(--primary))" maxBarSize={30} />
                <Bar dataKey="discounts" radius={[3, 3, 0, 0]} fill="#f43f5e" maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Transaction Count</CardTitle>
          </CardHeader>
          <CardContent className="pl-0">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data.trend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="period" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={30} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "var(--radius)",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="transactions" radius={[3, 3, 0, 0]} fill="#3b82f6" maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ── Helper: download CSV from array data ──────────────────────────
function downloadCsvFromData(rows: Record<string, unknown>[], filename: string) {
  if (rows.length === 0) return
  const headers = Object.keys(rows[0])
  const csvContent = [
    headers.join(","),
    ...rows.map((row) =>
      headers.map((h) => {
        const val = row[h]
        const str = val == null ? "" : String(val)
        // Escape commas, quotes, newlines
        if (str.includes(",") || str.includes('"') || str.includes("\n")) {
          return `"${str.replace(/"/g, '""')}"`
        }
        return str
      }).join(",")
    ),
  ].join("\n")

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(link.href)
}

// ── Profit Report Tab ─────────────────────────────────────────────
function ProfitReportTab() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<ProfitResponse | null>(null)
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("daily")
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 30)
    return d.toISOString().split("T")[0]
  })
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split("T")[0])

  // Comparison mode
  const [compareMode, setCompareMode] = useState(false)
  const [compDateFrom, setCompDateFrom] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 60)
    return d.toISOString().split("T")[0]
  })
  const [compDateTo, setCompDateTo] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 31)
    return d.toISOString().split("T")[0]
  })
  const [compData, setCompData] = useState<ProfitResponse | null>(null)
  const [compLoading, setCompLoading] = useState(false)

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const res = await api.sales.profit({ period, date_from: dateFrom, date_to: dateTo })
        setData(res)
      } catch (err) {
        console.error("Failed to fetch profit data:", err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [period, dateFrom, dateTo])

  useEffect(() => {
    if (!compareMode) {
      setCompData(null)
      return
    }
    const fetchComp = async () => {
      setCompLoading(true)
      try {
        const res = await api.sales.profit({ period, date_from: compDateFrom, date_to: compDateTo })
        setCompData(res)
      } catch (err) {
        console.error("Failed to fetch comparison data:", err)
      } finally {
        setCompLoading(false)
      }
    }
    fetchComp()
  }, [compareMode, period, compDateFrom, compDateTo])

  const exportCsv = () => {
    if (!data) return
    const rows = data.profitData.map((e) => ({
      Period: e.period,
      Revenue: e.totalRevenue,
      Cost: e.totalCost,
      "Gross Profit": e.grossProfit,
      "Margin (%)": e.margin,
      Transactions: e.transactionCount,
    }))
    downloadCsvFromData(rows, `profit-report-${dateFrom}-to-${dateTo}.csv`)
  }

  const exportComparisonCsv = () => {
    if (!data || !compData) return
    const currentMap = new Map(data.profitData.map((e) => [e.period, e]))
    const rows = compData.profitData.map((e) => {
      const current = currentMap.get(e.period)
      return {
        Period: e.period,
        "Prev Revenue": e.totalRevenue,
        "Cur Revenue": current?.totalRevenue ?? "—",
        "Prev Cost": e.totalCost,
        "Cur Cost": current?.totalCost ?? "—",
        "Prev Profit": e.grossProfit,
        "Cur Profit": current?.grossProfit ?? "—",
        "Prev Margin (%)": e.margin,
        "Cur Margin (%)": current?.margin ?? "—",
      }
    })
    downloadCsvFromData(rows, `profit-comparison-${dateFrom}-to-${dateTo}.csv`)
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-[300px] rounded-lg" />
        <Skeleton className="h-[200px] rounded-lg" />
      </div>
    )
  }

  if (!data || data.profitData.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <DollarSign className="mb-3 size-12 text-muted-foreground/30" />
        <p className="text-sm font-medium">No profit data</p>
        <p className="text-xs text-muted-foreground mt-1">
          Sales must contain unitCost data to calculate profit
        </p>
      </div>
    )
  }

  const { summary } = data
  const isProfitable = summary.grossProfit >= 0

  const summaryCards = [
    {
      title: "Total Revenue",
      value: formatCurrency(summary.totalRevenue),
      icon: DollarSign,
      color: "text-blue-600",
      bg: "bg-blue-50 dark:bg-blue-950/30",
    },
    {
      title: "Total Cost",
      value: formatCurrency(summary.totalCost),
      icon: Package,
      color: "text-rose-600",
      bg: "bg-rose-50 dark:bg-rose-950/30",
    },
    {
      title: "Gross Profit",
      value: formatCurrency(summary.grossProfit),
      icon: TrendingUp,
      color: isProfitable ? "text-emerald-600" : "text-rose-600",
      bg: isProfitable
        ? "bg-emerald-50 dark:bg-emerald-950/30"
        : "bg-rose-50 dark:bg-rose-950/30",
    },
    {
      title: "Profit Margin",
      value: `${summary.overallMargin}%`,
      icon: Activity,
      color: summary.overallMargin >= 20
        ? "text-emerald-600"
        : summary.overallMargin >= 10
        ? "text-amber-600"
        : "text-rose-600",
      bg: "bg-violet-50 dark:bg-violet-950/30",
    },
  ]

  return (
    <div className="space-y-6">
      {/* Period Selector, Date Range, Export & Compare */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex overflow-hidden rounded-md border">
          {(["daily", "weekly", "monthly"] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={cn(
                "px-3 py-1.5 text-xs font-medium transition-colors",
                period === p
                  ? "bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-muted",
              )}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>
        <DateRangeSelector dateFrom={dateFrom} dateTo={dateTo} onChange={(from, to) => { setDateFrom(from); setDateTo(to) }} />
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            onClick={exportCsv}
            disabled={!data}
          >
            <FileDown className="size-3.5 mr-1" />
            Export CSV
          </Button>
          <button
            onClick={() => setCompareMode(!compareMode)}
            className={cn(
              "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
              compareMode
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground hover:bg-muted",
            )}
          >
            {compareMode ? "Comparing…" : "Compare"}
          </button>
        </div>
      </div>

      {/* Comparison Date Range (shown only in compare mode) */}
      {compareMode && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 px-4 py-2.5">
          <span className="text-xs font-medium text-muted-foreground">Previous period:</span>
          <DateRangeSelector dateFrom={compDateFrom} dateTo={compDateTo} onChange={(from, to) => { setCompDateFrom(from); setCompDateTo(to) }} />
          {compData && (
            <span className="text-xs text-muted-foreground">
              vs {compData.profitData.length} periods
            </span>
          )}
          {compLoading && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summaryCards.map((card) => (
          <Card key={card.title} size="sm">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs font-medium text-muted-foreground">{card.title}</CardTitle>
                <div className={cn("rounded p-1", card.bg)}>
                  <card.icon className={cn("size-3.5", card.color)} />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className={cn("text-lg font-semibold tracking-tight", card.color)}>{card.value}</div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {card.title === "Gross Profit" && `${summary.overallMargin}% margin`}
                {card.title === "Total Revenue" && `${summary.totalTransactions} transactions`}
                {card.title === "Total Cost" && `${formatCurrency(summary.totalRevenue - summary.grossProfit)} COGS`}
                {card.title === "Profit Margin" && (summary.overallMargin >= 20 ? "Healthy" : summary.overallMargin >= 10 ? "Moderate" : "Low")}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Comparison Summary Cards */}
      {compareMode && compData && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Revenue",
              current: data.summary.totalRevenue,
              previous: compData.summary.totalRevenue,
              fmt: formatCurrency,
              goodDir: "up",
              color: "text-blue-600",
            },
            {
              label: "Cost",
              current: data.summary.totalCost,
              previous: compData.summary.totalCost,
              fmt: formatCurrency,
              goodDir: "down",
              color: "text-rose-600",
            },
            {
              label: "Gross Profit",
              current: data.summary.grossProfit,
              previous: compData.summary.grossProfit,
              fmt: formatCurrency,
              goodDir: "up",
              color: "text-emerald-600",
            },
            {
              label: "Margin",
              current: data.summary.overallMargin,
              previous: compData.summary.overallMargin,
              fmt: (v: number) => `${v}%`,
              goodDir: "up",
              color: "text-violet-600",
            },
          ].map((m) => {
            const diff = m.current - m.previous
            const pctChange = m.previous !== 0
              ? Math.round((diff / Math.abs(m.previous)) * 10000) / 100
              : 0
            const isGood = m.goodDir === "up" ? diff >= 0 : diff <= 0
            return (
              <Card key={m.label} size="sm">
                <CardHeader>
                  <CardTitle className="text-xs font-medium text-muted-foreground">{m.label}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-1.5">
                  <div className="flex items-baseline justify-between">
                    <span className={cn("text-lg font-semibold tracking-tight", m.color)}>{m.fmt(m.current)}</span>
                    <span className="text-xs text-muted-foreground">
                      Prev: <span className="tabular-nums">{m.fmt(m.previous)}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={cn(
                      "inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium",
                      isGood
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                        : "bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400",
                    )}>
                      {diff >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
                      {formatCurrency(Math.abs(diff))}
                    </span>
                    <span className={cn(
                      "text-[11px] tabular-nums",
                      isGood ? "text-emerald-600" : "text-rose-600",
                    )}>
                      {pctChange > 0 ? "+" : ""}{pctChange}%
                    </span>
                    <span className="text-[11px] text-muted-foreground">vs previous</span>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Revenue vs Cost Bar Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Revenue vs Cost</CardTitle>
        </CardHeader>
        <CardContent className="pl-0">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data.profitData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
              <XAxis
                dataKey="period"
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "var(--radius)",
                  fontSize: 12,
                }}
                formatter={(v: number, name: string) => {
                  if (name === "totalRevenue") return [formatCurrency(v), "Revenue"]
                  if (name === "totalCost") return [formatCurrency(v), "Cost"]
                  return [v, name]
                }}
              />
              <Bar dataKey="totalRevenue" radius={[4, 4, 0, 0]} fill="#3b82f6" maxBarSize={40} name="totalRevenue" />
              <Bar dataKey="totalCost" radius={[4, 4, 0, 0]} fill="#f43f5e" maxBarSize={40} name="totalCost" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Profit Margin Line Chart + Transaction Count */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Profit Margin Trend</CardTitle>
          </CardHeader>
          <CardContent className="pl-0">
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={data.profitData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="period" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis
                  tick={{ fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "var(--radius)",
                    fontSize: 12,
                  }}
                  formatter={(v: number) => [`${v}%`, "Margin"]}
                />
                <Line
                  type="monotone"
                  dataKey="margin"
                  stroke="#22c55e"
                  strokeWidth={2}
                  dot={{ r: 3, fill: "#22c55e" }}
                  activeDot={{ r: 5, fill: "#22c55e" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Gross Profit per Period</CardTitle>
          </CardHeader>
          <CardContent className="pl-0">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data.profitData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="period" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(1)}k`} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "var(--radius)",
                    fontSize: 12,
                  }}
                  formatter={(v: number) => [formatCurrency(v), "Gross Profit"]}
                />
                <Bar dataKey="grossProfit" radius={[3, 3, 0, 0]} maxBarSize={36}>
                {data.profitData.map((entry, index) => (
                  <Cell key={index} fill={entry.grossProfit >= 0 ? "#22c55e" : "#ef4444"} />
                ))}
              </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Profit Breakdown Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">Period Breakdown</CardTitle>
            <Badge variant="secondary" className="text-xs">
              {summary.totalTransactions} transactions
            </Badge>
            {compareMode && compData && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={exportComparisonCsv}
              >
                <FileDown className="size-3 mr-1" />
                Export Comparison
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Period</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Revenue</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Cost</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Gross Profit</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Margin</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Transactions</th>
                </tr>
              </thead>
              <tbody>
                {data.profitData.map((entry) => (
                  <tr key={entry.period} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2.5 font-medium">{entry.period}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatCurrency(entry.totalRevenue)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-rose-600">{formatCurrency(entry.totalCost)}</td>
                    <td className={cn(
                      "px-4 py-2.5 text-right tabular-nums font-medium",
                      entry.grossProfit >= 0 ? "text-emerald-600" : "text-rose-600",
                    )}>
                      {formatCurrency(entry.grossProfit)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      <span className={cn(
                        "inline-flex items-center gap-1",
                        entry.margin >= 20 ? "text-emerald-600" : entry.margin >= 10 ? "text-amber-600" : "text-rose-600",
                      )}>
                        {entry.margin}%
                        {entry.margin >= 20 ? (
                          <ArrowUpRight className="size-3" />
                        ) : entry.margin < 0 ? (
                          <ArrowDownRight className="size-3" />
                        ) : null}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{entry.transactionCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ── Top Profit Drugs Tab ────────────────────────────────────────────
function TopProfitDrugsTab() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<ProfitByDrugResponse | null>(null)
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 30)
    return d.toISOString().split("T")[0]
  })
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split("T")[0])

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const res = await api.sales.profitByDrug({ limit: 20, date_from: dateFrom, date_to: dateTo })
        setData(res)
      } catch (err) {
        console.error("Failed to fetch top profit drugs:", err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [dateFrom, dateTo])

  const exportCsv = () => {
    if (!data) return
    const rows = data.drugs.map((d) => ({
      Rank: d.rank,
      Drug: d.drugName,
      "Qty Sold": d.totalQuantity,
      Revenue: d.totalRevenue,
      Cost: d.totalCost,
      "Gross Profit": d.grossProfit,
      "Margin (%)": d.margin,
      Sales: d.saleCount,
    }))
    downloadCsvFromData(rows, `top-profit-drugs-${dateFrom}-to-${dateTo}.csv`)
  }

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full rounded-lg" />
        ))}
      </div>
    )
  }

  if (!data || data.drugs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <DollarSign className="mb-3 size-12 text-muted-foreground/30" />
        <p className="text-sm font-medium">No profit data</p>
        <p className="text-xs text-muted-foreground mt-1">
          Sales must contain unitCost data to calculate per-drug profit
        </p>
      </div>
    )
  }

  const { summary } = data

  return (
    <div className="space-y-6">
      {/* Date Range & Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateRangeSelector dateFrom={dateFrom} dateTo={dateTo} onChange={(from, to) => { setDateFrom(from); setDateTo(to) }} />
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-xs">
            Total Profit: {formatCurrency(summary.totalProfit)}
          </Badge>
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={exportCsv}>
            <FileDown className="size-3 mr-1" />
            Export
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold tracking-tight text-blue-600">{formatCurrency(summary.totalRevenue)}</div>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Cost</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold tracking-tight text-rose-600">{formatCurrency(summary.totalCost)}</div>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-xs font-medium text-muted-foreground">Gross Profit</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={cn("text-lg font-semibold tracking-tight", summary.totalProfit >= 0 ? "text-emerald-600" : "text-rose-600")}>
              {formatCurrency(summary.totalProfit)}
            </div>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-xs font-medium text-muted-foreground">Overall Margin</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={cn(
              "text-lg font-semibold tracking-tight",
              summary.overallMargin >= 20 ? "text-emerald-600" : summary.overallMargin >= 10 ? "text-amber-600" : "text-rose-600",
            )}>
              {summary.overallMargin}%
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Profit Distribution Pie */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Profit Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={data.drugs.slice(0, 8)}
                  dataKey="grossProfit"
                  nameKey="drugName"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  innerRadius={50}
                  paddingAngle={2}
                >
                  {data.drugs.slice(0, 8).map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "var(--radius)",
                    fontSize: 12,
                  }}
                  formatter={(v: number) => [formatCurrency(v), "Profit"]}
                />
                <Legend
                  wrapperStyle={{ fontSize: 11 }}
                  formatter={(value: string) => (
                    <span className="text-xs text-muted-foreground">{value}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Horizontal Profit Bar Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Margin % by Drug</CardTitle>
          </CardHeader>
          <CardContent className="pl-0">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.drugs.slice(0, 10)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                <XAxis type="number" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                <YAxis
                  dataKey="drugName"
                  type="category"
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={120}
                />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "var(--radius)",
                    fontSize: 12,
                  }}
                  formatter={(v: number) => [`${v}%`, "Margin"]}
                />
                <Bar dataKey="margin" radius={[0, 4, 4, 0]} maxBarSize={16}>
                  {data.drugs.slice(0, 10).map((entry, i) => (
                    <Cell key={i} fill={entry.margin >= 20 ? "#22c55e" : entry.margin >= 10 ? "#f59e0b" : "#ef4444"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Drugs Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">Profit by Drug</CardTitle>
            <Badge variant="secondary" className="text-xs">
              {data.drugs.length} drugs
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">#</th>
                  <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Drug</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Qty Sold</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Revenue</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Cost</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Profit</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Margin</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">% of Profit</th>
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Sales</th>
                </tr>
              </thead>
              <tbody>
                {data.drugs.map((drug) => (
                  <tr key={drug.drugId} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2.5">
                      <span className={cn(
                        "flex size-5 items-center justify-center rounded-full text-[10px] font-medium",
                        drug.rank <= 3 ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
                      )}>
                        {drug.rank}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-medium">{drug.drugName}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatNumber(drug.totalQuantity)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatCurrency(drug.totalRevenue)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-rose-600">{formatCurrency(drug.totalCost)}</td>
                    <td className={cn(
                      "px-4 py-2.5 text-right tabular-nums font-medium",
                      drug.grossProfit >= 0 ? "text-emerald-600" : "text-rose-600",
                    )}>
                      {formatCurrency(drug.grossProfit)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      <span className={cn(
                        drug.margin >= 20 ? "text-emerald-600" : drug.margin >= 10 ? "text-amber-600" : "text-rose-600",
                      )}>
                        {drug.margin}%
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      <div className="flex items-center justify-end gap-2">
                        <div className="h-1.5 w-12 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${Math.min(drug.percentageOfProfit, 100)}%` }}
                          />
                        </div>
                        <span className="text-muted-foreground">{drug.percentageOfProfit}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{drug.saleCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ── Inventory Report Tab ──────────────────────────────────────────
function InventoryReportTab() {
  const [loading, setLoading] = useState(true)
  const [lowStock, setLowStock] = useState<Drug[]>([])
  const [expiring, setExpiring] = useState<Drug[]>([])
  const [inventory, setInventory] = useState<{ drugs: Drug[]; total: number } | null>(null)

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const [lowRes, expRes, invRes] = await Promise.allSettled([
          api.inventory.lowStock(),
          api.inventory.expiring(),
          api.inventory.list({ limit: 1000 }),
        ])
        if (lowRes.status === "fulfilled") setLowStock(lowRes.value.drugs)
        if (expRes.status === "fulfilled") setExpiring(expRes.value.drugs)
        if (invRes.status === "fulfilled") setInventory(invRes.value)
      } catch (err) {
        console.error("Failed to fetch inventory data:", err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-[250px] rounded-lg" />
      </div>
    )
  }

  const totalItems = inventory?.total ?? 0
  const lowStockCount = lowStock.length
  const expiringCount = expiring.length
  const healthyCount = totalItems - lowStockCount - expiringCount

  const stockHealthData = [
    { name: "Healthy Stock", value: Math.max(0, healthyCount), color: "#22c55e" },
    { name: "Low Stock", value: lowStockCount, color: "#f59e0b" },
    { name: "Expiring Soon", value: expiringCount, color: "#ef4444" },
  ]

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card size="sm">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-medium text-muted-foreground">Total Items</CardTitle>
              <Package className="size-3.5 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold tracking-tight">{totalItems}</div>
            <p className="mt-0.5 text-xs text-muted-foreground">Drugs in inventory</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-medium text-muted-foreground">Low Stock</CardTitle>
              <AlertTriangle className="size-3.5 text-amber-500" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold tracking-tight text-amber-600">{lowStockCount}</div>
            <p className="mt-0.5 text-xs text-muted-foreground">Items below minimum</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-medium text-muted-foreground">Expiring Soon</CardTitle>
              <Clock className="size-3.5 text-rose-500" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold tracking-tight text-rose-600">{expiringCount}</div>
            <p className="mt-0.5 text-xs text-muted-foreground">Within 30 days</p>
          </CardContent>
        </Card>
      </div>

      {/* Stock Health Chart */}
      {totalItems > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Stock Health</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={stockHealthData.filter((d) => d.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    innerRadius={50}
                    paddingAngle={2}
                  >
                    {stockHealthData.filter((d) => d.value > 0).map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "var(--radius)",
                      fontSize: 12,
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: 11 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Low Stock Items</CardTitle>
            </CardHeader>
            <CardContent className="max-h-[240px] overflow-y-auto">
              {lowStock.length === 0 ? (
                <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
                  All items are well stocked
                </div>
              ) : (
                <div className="space-y-2">
                  {lowStock.slice(0, 8).map((drug) => (
                    <div key={drug._id} className="flex items-center justify-between rounded border px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{drug.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {drug.stockQuantity} / {drug.minStockLevel} {drug.unit}
                        </p>
                      </div>
                      <Badge variant="outline" className="shrink-0 ml-2 text-xs bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800">
                        {drug.stockQuantity === 0 ? "Out of Stock" : "Low"}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Expiring Items Table */}
      {expiring.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-rose-500" />
              <CardTitle className="text-sm">Expiring Items</CardTitle>
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{expiringCount}</Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Drug</th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Strength</th>
                    <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Expiry Date</th>
                    <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Days Left</th>
                    <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {expiring.map((drug) => {
                    const expiryDate = drug.expiryDate ? new Date(drug.expiryDate) : null
                    const daysLeft = expiryDate
                      ? Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                      : null
                    const isExpired = daysLeft !== null && daysLeft <= 0
                    const isUrgent = daysLeft !== null && daysLeft > 0 && daysLeft <= 7
                    return (
                      <tr key={drug._id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="px-4 py-2.5 font-medium">{drug.name}</td>
                        <td className="px-4 py-2.5 text-muted-foreground">{drug.strength || "—"}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {expiryDate
                            ? expiryDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                            : "—"}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          <span className={cn(
                            "font-medium",
                            isExpired ? "text-rose-600" : isUrgent ? "text-amber-600" : "text-muted-foreground",
                          )}>
                            {daysLeft !== null
                              ? isExpired
                                ? "Expired"
                                : daysLeft === 0
                                ? "Today"
                                : `${daysLeft}d`
                              : "—"}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[10px] px-1.5 py-0",
                              isExpired
                                ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-800"
                                : isUrgent
                                ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800"
                                : "",
                            )}
                          >
                            {isExpired ? "Expired" : isUrgent ? "Urgent" : "Soon"}
                          </Badge>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ── Main Reports Page ─────────────────────────────────────────────
export function ReportsPage() {
  const [activeTab, setActiveTab] = useState<Tab>("sales")

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-medium tracking-tight">Reports</h1>
          <p className="text-sm text-muted-foreground">
            View and export pharmacy analytics
          </p>
        </div>
        <Button variant="outline" disabled>
          <FileDown className="size-4" />
          Export CSV
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex border-b">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors relative",
                isActive
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <tab.icon className="size-4" />
              {tab.label}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
              )}
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "sales" && <SalesReportTab />}
      {activeTab === "top-drugs" && <TopDrugsTab />}
      {activeTab === "revenue" && <RevenueAnalyticsTab />}
      {activeTab === "inventory" && <InventoryReportTab />}
      {activeTab === "profit" && <ProfitReportTab />}
      {activeTab === "profit-by-drug" && <TopProfitDrugsTab />}
    </div>
  )
}
