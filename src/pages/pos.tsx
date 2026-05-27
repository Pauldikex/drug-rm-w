import { useState, useEffect, useCallback, useRef } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { api, type Drug, type Customer, type Sale } from "@/lib/api"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Loader2,
  User,
  Check,
  Printer,
  X,
  DollarSign,
  CreditCard,
  Shield,
  Wallet,
  Receipt,
  Percent,
  Coins,
  TrendingUp,
  Banknote,
  Download,
  CalendarDays,
  UserPlus,
  Pencil,
  Phone,
  Mail,
  MapPin,
  Calendar,
  AlertTriangle,
  StickyNote,
  Award,
  ShieldAlert,
  Activity,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  ChevronRight,
} from "lucide-react"

// ── Helpers ─────────────────────────────────────────────────────
function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount)
}

function formatDate(dateStr: string) {
  if (!dateStr) return "N/A"
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return "N/A"
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

function formatTime(dateStr: string) {
  if (!dateStr) return ""
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return ""
  return d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  })
}

function preventNonNumeric(e: React.KeyboardEvent<HTMLInputElement>) {
  const allowed = ["Backspace", "Delete", "Tab", "Escape", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]
  if (allowed.includes(e.key)) return
  if ((e.ctrlKey || e.metaKey) && ["a", "c", "v", "x"].includes(e.key.toLowerCase())) return
  if (e.key === "." || e.key === ",") return
  if (!/^[0-9]$/.test(e.key)) {
    e.preventDefault()
  }
}

interface CartItem {
  drugId: string
  drugName: string
  quantity: number
  unitPrice: number
  stockQuantity: number
  isTaxExempt: boolean
}

type LocalTaxConfig = {
  _id: string
  name: string
  rate: number
  active: boolean
}

// ── Customer form schema (matches the customers page) ───────────
const customerFormSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be at most 100 characters")
    .trim(),
  phone: z
    .string()
    .max(20, "Phone must be at most 20 characters")
    .trim()
    .optional()
    .or(z.literal("")),
  email: z
    .string()
    .max(255, "Email must be at most 255 characters")
    .email("Enter a valid email address")
    .trim()
    .toLowerCase()
    .optional()
    .or(z.literal("")),
  address: z
    .string()
    .max(500, "Address must be at most 500 characters")
    .trim()
    .optional()
    .or(z.literal("")),
  dateOfBirth: z
    .string()
    .optional()
    .or(z.literal("")),
  allergies: z
    .string()
    .max(500, "Allergies must be at most 500 characters")
    .trim()
    .optional()
    .or(z.literal("")),
  notes: z
    .string()
    .max(1000, "Notes must be at most 1000 characters")
    .trim()
    .optional()
    .or(z.literal("")),
})

type CustomerFormValues = z.infer<typeof customerFormSchema>

// ── Main POS Page ───────────────────────────────────────────────
export function POSPage() {
  // ── Drug search ──────────────────────────────────────────────
  const [drugs, setDrugs] = useState<Drug[]>([])
  const [drugsLoading, setDrugsLoading] = useState(true)
  const [drugSearch, setDrugSearch] = useState("")
  const searchRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ── Cart ─────────────────────────────────────────────────────
  const [cart, setCart] = useState<CartItem[]>([])
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [customerModalOpen, setCustomerModalOpen] = useState(false)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customersLoading, setCustomersLoading] = useState(false)
  const [customerSearch, setCustomerSearch] = useState("")

  // ── Payment ──────────────────────────────────────────────────
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "insurance">("cash")
  const [discountPercent, setDiscountPercent] = useState(0)
  const [taxConfigs, setTaxConfigs] = useState<LocalTaxConfig[]>([])
  const [taxSettingsOpen, setTaxSettingsOpen] = useState(false)
  const [taxesLoading, setTaxesLoading] = useState(true)
  const [showAddTax, setShowAddTax] = useState(false)
  const [newTaxName, setNewTaxName] = useState("")
  const [newTaxRate, setNewTaxRate] = useState("")
  const [redeemPoints, setRedeemPoints] = useState(false)
  const [pointsToRedeem, setPointsToRedeem] = useState(0)

  // ── Processing ───────────────────────────────────────────────
  const [submitting, setSubmitting] = useState(false)
  const [receiptSale, setReceiptSale] = useState<Sale | null>(null)
  const [receiptOpen, setReceiptOpen] = useState(false)

  // ── Sales History ────────────────────────────────────────────
  const [salesHistoryOpen, setSalesHistoryOpen] = useState(false)
  const [salesHistory, setSalesHistory] = useState<Sale[]>([])
  const [salesHistoryLoading, setSalesHistoryLoading] = useState(false)
  const [salesHistoryPage, setSalesHistoryPage] = useState(1)
  const [salesHistoryTotal, setSalesHistoryTotal] = useState(0)
  const [salesHistorySearch, setSalesHistorySearch] = useState("")
  // Date filter - separate year/month/day dropdowns
  const [fromDay, setFromDay] = useState("")
  const [fromMonth, setFromMonth] = useState("")
  const [fromYear, setFromYear] = useState("")
  const [toDay, setToDay] = useState("")
  const [toMonth, setToMonth] = useState("")
  const [toYear, setToYear] = useState("")
  const [filterPaymentMethod, setFilterPaymentMethod] = useState("")
  const [filterPaymentStatus, setFilterPaymentStatus] = useState("")

  // Build date strings from individual dropdowns for the API
  const buildDateFrom = useCallback(() => {
    if (!fromYear || !fromMonth || !fromDay) return undefined
    return `${fromYear}-${fromMonth.padStart(2, "0")}-${fromDay.padStart(2, "0")}`
  }, [fromYear, fromMonth, fromDay])
  const buildDateTo = useCallback(() => {
    if (!toYear || !toMonth || !toDay) return undefined
    return `${toYear}-${toMonth.padStart(2, "0")}-${toDay.padStart(2, "0")}`
  }, [toYear, toMonth, toDay])
  const salesHistorySearchRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ── Sale Detail ──────────────────────────────────────────────
  const [saleDetailOpen, setSaleDetailOpen] = useState(false)
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null)

  // ── Customer Purchase History ────────────────────────────────
  const [customerSalesOpen, setCustomerSalesOpen] = useState(false)
  const [customerSales, setCustomerSales] = useState<Sale[]>([])
  const [customerSalesLoading, setCustomerSalesLoading] = useState(false)
  // ── Add New Customer ─────────────────────────────────────────
  const [addCustomerOpen, setAddCustomerOpen] = useState(false)
  const [addCustomerSubmitting, setAddCustomerSubmitting] = useState(false)
  const customerForm = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: { name: "", phone: "", email: "", address: "", dateOfBirth: "", allergies: "", notes: "" },
  })

  // ── Edit Customer ────────────────────────────────────────────
  const [editCustomerOpen, setEditCustomerOpen] = useState(false)
  const [editCustomerSubmitting, setEditCustomerSubmitting] = useState(false)
  const editCustomerForm = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: { name: "", phone: "", email: "", address: "", dateOfBirth: "", allergies: "", notes: "" },
  })

  // ── Customer Info Modal ───────────────────────────────────────
  const [customerInfoOpen, setCustomerInfoOpen] = useState(false)

  // ── Allergies Modal ──────────────────────────────────────────
  const [allergiesModalOpen, setAllergiesModalOpen] = useState(false)

  // ── Points Adjustment ────────────────────────────────────────
  const [pointsAdjustOpen, setPointsAdjustOpen] = useState(false)
  const [pointsAdjustValue, setPointsAdjustValue] = useState("")
  const [pointsAdjustSubmitting, setPointsAdjustSubmitting] = useState(false)

  // ── Customer Purchase History ────────────────────────────────
  const [customerSalesPage, setCustomerSalesPage] = useState(1)
  const [customerSalesTotal, setCustomerSalesTotal] = useState(0)

  // ── Daily summary ────────────────────────────────────────────
  const [dailySummary, setDailySummary] = useState<{
    total_sales: number
    transaction_count: number
    cash_total: number
    card_total: number
    insurance_total: number
    average_transaction: number
  } | null>(null)

  // ── Fetch drugs ──────────────────────────────────────────────
  const fetchDrugs = useCallback(async (search?: string) => {
    setDrugsLoading(true)
    try {
      const res = await api.inventory.list({
        limit: 50,
        search: search || undefined,
      })
      setDrugs(res.drugs.filter((d) => d.isActive && d.stockQuantity > 0))
    } catch (err) {
      console.error("Failed to fetch drugs:", (err as Error).message)
    } finally {
      setDrugsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDrugs()
  }, [fetchDrugs])

  // ── Fetch tax configs ──────────────────────────────────────────
  const fetchTaxConfigs = useCallback(async () => {
    setTaxesLoading(true)
    try {
      const res = await api.taxes.list()
      setTaxConfigs(res.taxes)
    } catch (err) {
      console.error("Failed to fetch tax configs:", (err as Error).message)
    } finally {
      setTaxesLoading(false)
    }
  }, [])

  // ── Fetch daily summary ──────────────────────────────────────
  const fetchDailySummary = useCallback(async () => {
    try {
      const res = await api.sales.dailySummary()
      setDailySummary(res)
    } catch (err) {
      console.error("Failed to fetch daily summary:", (err as Error).message)
    }
  }, [])

  useEffect(() => {
    fetchTaxConfigs()
    fetchDailySummary()
  }, [fetchTaxConfigs, fetchDailySummary])

  // Debounced search
  useEffect(() => {
    if (searchRef.current) clearTimeout(searchRef.current)
    searchRef.current = setTimeout(() => {
      fetchDrugs(drugSearch || undefined)
    }, 300)
    return () => {
      if (searchRef.current) clearTimeout(searchRef.current)
    }
  }, [drugSearch, fetchDrugs])

  // ── Customer search ──────────────────────────────────────────
  const fetchCustomers = useCallback(async (search?: string) => {
    setCustomersLoading(true)
    try {
      const res = await api.customers.list({ limit: 20, search: search || undefined })
      setCustomers(res.customers)
    } catch (err) {
      console.error("Failed to fetch customers:", (err as Error).message)
    } finally {
      setCustomersLoading(false)
    }
  }, [])

  const openCustomerModal = () => {
    fetchCustomers()
    setCustomerSearch("")
    setCustomerModalOpen(true)
  }

  useEffect(() => {
    if (customerModalOpen && customerSearch) {
      const t = setTimeout(() => fetchCustomers(customerSearch || undefined), 300)
      return () => clearTimeout(t)
    }
  }, [customerSearch, customerModalOpen, fetchCustomers])

  // ── Cart operations ──────────────────────────────────────────
  const addToCart = (drug: Drug) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.drugId === drug._id)
      if (existing) {
        if (existing.quantity >= drug.stockQuantity) {
          toast.error(`Only ${drug.stockQuantity} in stock`)
          return prev
        }
        return prev.map((item) =>
          item.drugId === drug._id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      }
      return [
        ...prev,
        {
          drugId: drug._id,
          drugName: drug.name,
          quantity: 1,
          unitPrice: drug.sellingPrice,
          stockQuantity: drug.stockQuantity,
          isTaxExempt: drug.isTaxExempt ?? false,
        },
      ]
    })
  }

  const updateQuantity = (drugId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.drugId !== drugId) return item
          const newQty = item.quantity + delta
          if (newQty <= 0) return null
          if (newQty > item.stockQuantity) {
            toast.error(`Only ${item.stockQuantity} in stock`)
            return item
          }
          return { ...item, quantity: newQty }
        })
        .filter(Boolean) as CartItem[]
    )
  }

  const removeFromCart = (drugId: string) => {
    setCart((prev) => prev.filter((item) => item.drugId !== drugId))
  }

  // ── Tax helpers ──────────────────────────────────────────────
  const handleAddTax = async () => {
    const name = newTaxName.trim()
    const rate = parseFloat(newTaxRate)
    if (!name) {
      toast.error("Enter a tax name")
      return
    }
    if (!rate || rate <= 0) {
      toast.error("Enter a valid tax rate")
      return
    }
    try {
      const res = await api.taxes.create({ name, rate })
      setTaxConfigs((prev) => [...prev, res.tax])
      setNewTaxName("")
      setNewTaxRate("")
      setShowAddTax(false)
      toast.success(`${name} tax added`)
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const handleToggleTax = async (t: LocalTaxConfig) => {
    const newActive = !t.active
    try {
      await api.taxes.update(t._id, { active: newActive })
      setTaxConfigs((prev) =>
        prev.map((cfg) => ({
          ...cfg,
          active: cfg._id === t._id ? newActive : false,
        }))
      )
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const handleDeleteTax = async (t: LocalTaxConfig) => {
    try {
      await api.taxes.delete(t._id)
      setTaxConfigs((prev) => prev.filter((cfg) => cfg._id !== t._id))
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  // ── Calculations ─────────────────────────────────────────────
  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  const taxableSubtotal = cart
    .filter((item) => !item.isTaxExempt)
    .reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  const maxRedeemablePoints = customer ? Math.min(customer.loyaltyPoints, Math.floor(subtotal * 0.5)) : 0
  const loyaltyDiscount = redeemPoints ? Math.min(pointsToRedeem, maxRedeemablePoints) : 0
  const discountAmount = subtotal * (discountPercent / 100)
  const totalDiscount = discountAmount + loyaltyDiscount
  const activeTax = taxConfigs.find((t) => t.active) ?? null
  const taxAmount = activeTax && taxableSubtotal > 0 ? taxableSubtotal * (activeTax.rate / 100) : 0
  const total = Math.max(0, subtotal - totalDiscount + taxAmount)
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  // ── Complete sale ────────────────────────────────────────────
  const handleCompleteSale = async () => {
    if (cart.length === 0) {
      toast.error("Cart is empty")
      return
    }

    setSubmitting(true)
    try {
      const res = await api.sales.create({
        items: cart.map((item) => ({
          drugId: item.drugId,
          quantity: item.quantity,
        })),
        payment_method: paymentMethod,
        customer_id: customer?._id,
        discount: discountAmount,
        tax: taxAmount,
        tax_name: activeTax?.name,
        tax_rate: activeTax?.rate,
        loyalty_points_redeemed: loyaltyDiscount > 0 ? pointsToRedeem : undefined,
      })

      // Refresh data
      fetchDailySummary()
      fetchDrugs()

      // Show receipt
      setReceiptSale(res.sale)
      setReceiptOpen(true)

      // Reset cart
      setCart([])
      setCustomer(null)
      setDiscountPercent(0)
      setRedeemPoints(false)
      setPointsToRedeem(0)

      toast.success("Sale completed successfully!")
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  // ── Print receipt ────────────────────────────────────────────
  const handlePrint = () => {
    window.print()
  }

  // ── Fetch sales history ────────────────────────────────────────
  const fetchSalesHistory = useCallback(async (page = 1, search?: string, filters?: {
    date_from?: string
    date_to?: string
    payment_method?: string
    payment_status?: string
  }) => {
    setSalesHistoryLoading(true)
    try {
      const params: Record<string, string | number | undefined> = { page, limit: 50 }
      if (search?.trim()) params.search = search.trim()
      if (filters?.date_from) params.date_from = filters.date_from
      if (filters?.date_to) params.date_to = filters.date_to
      if (filters?.payment_method) params.payment_method = filters.payment_method
      if (filters?.payment_status) params.payment_status = filters.payment_status
      const res = await api.sales.list(params as any)
      setSalesHistory(res.sales)
      setSalesHistoryTotal(res.total)
      setSalesHistoryPage(res.page)
    } catch (err) {
      console.error("Failed to fetch sales history:", (err as Error).message)
    } finally {
      setSalesHistoryLoading(false)
    }
  }, [])

  const openSalesHistory = () => {
    setSalesHistorySearch("")
    setFromDay(""); setFromMonth(""); setFromYear("")
    setToDay(""); setToMonth(""); setToYear("")
    setFilterPaymentMethod("")
    setFilterPaymentStatus("")
    setSalesHistoryOpen(true)
    fetchSalesHistory()
  }

  // ── Quick date filter presets ────────────────────────────────
  const applyQuickFilter = (preset: "today" | "week" | "month") => {
    const now = new Date()
    const y = String(now.getFullYear())
    const m = String(now.getMonth() + 1)
    const d = String(now.getDate())

    if (preset === "today") {
      setFromYear(y); setFromMonth(m); setFromDay(d)
      setToYear(y); setToMonth(m); setToDay(d)
    } else if (preset === "week") {
      const from = new Date(now)
      from.setDate(from.getDate() - from.getDay()) // Sunday of this week
      setFromYear(String(from.getFullYear()))
      setFromMonth(String(from.getMonth() + 1))
      setFromDay(String(from.getDate()))
      setToYear(y); setToMonth(m); setToDay(d)
    } else {
      setFromYear(y); setFromMonth(m); setFromDay("1")
      setToYear(y); setToMonth(m); setToDay(d)
    }
  }

  // ── Export Sales History as CSV ──────────────────────────────
  const exportSalesCSV = () => {
    if (salesHistory.length === 0) {
      toast.error("No sales data to export")
      return
    }
    const headers = ["Invoice #", "Date", "Time", "Customer", "Items", "Subtotal", "Discount", "Tax", "Total", "Payment", "Status"]
    const escapeCsv = (val: string) => {
      if (val.includes(",") || val.includes('"') || val.includes("\n")) {
        return `"${val.replace(/"/g, '""')}"`
      }
      return val
    }
    const rows = salesHistory.map((s) => {
      const customerName =
        s.customerId && typeof s.customerId === "object"
          ? escapeCsv(s.customerId.name)
          : ""
      return [
        escapeCsv(s.invoiceNumber),
        escapeCsv(formatDate(s.createdAt)),
        escapeCsv(formatTime(s.createdAt)),
        customerName,
        String(s.items.length),
        s.subtotal.toFixed(2),
        s.discount.toFixed(2),
        s.tax.toFixed(2),
        s.total.toFixed(2),
        s.paymentMethod,
        s.paymentStatus,
      ].join(",")
    })
    const csv = [headers.join(","), ...rows].join("\n")
    const blob = new Blob([csv], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `sales-export-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast.success("Sales exported as CSV")
  }

  // Debounced sales history search + filters
  useEffect(() => {
    if (!salesHistoryOpen) return
    if (salesHistorySearchRef.current) clearTimeout(salesHistorySearchRef.current)
    salesHistorySearchRef.current = setTimeout(() => {
      fetchSalesHistory(1, salesHistorySearch || undefined, {
        date_from: buildDateFrom(),
        date_to: buildDateTo(),
        payment_method: filterPaymentMethod || undefined,
        payment_status: filterPaymentStatus || undefined,
      })
    }, 300)
    return () => {
      if (salesHistorySearchRef.current) clearTimeout(salesHistorySearchRef.current)
    }
  }, [salesHistorySearch, salesHistoryOpen, fetchSalesHistory, buildDateFrom, buildDateTo, filterPaymentMethod, filterPaymentStatus])

  // ── Fetch customer purchase history ────────────────────────────
  const fetchCustomerSales = useCallback(async (customerId: string, page = 1) => {
    setCustomerSalesLoading(true)
    try {
      const res = await api.sales.list({ limit: 50, customer_id: customerId, page })
      setCustomerSales(res.sales)
      setCustomerSalesTotal(res.total)
      setCustomerSalesPage(res.page)
    } catch (err) {
      console.error("Failed to fetch customer sales:", (err as Error).message)
    } finally {
      setCustomerSalesLoading(false)
    }
  }, [])

  // ── Add New Customer ─────────────────────────────────────────
  const handleAddCustomer = async (data: CustomerFormValues) => {
    setAddCustomerSubmitting(true)
    try {
      const res = await api.customers.create({
        name: data.name,
        phone: data.phone || undefined,
        email: data.email || undefined,
        address: data.address || undefined,
        dateOfBirth: data.dateOfBirth || undefined,
        allergies: data.allergies || undefined,
        notes: data.notes || undefined,
      })
      setCustomer(res.customer)
      setAddCustomerOpen(false)
      customerForm.reset()
      toast.success(`${res.customer.name} added as a customer`)
    } catch (err) {
      customerForm.setError("root", { message: (err as Error).message })
    } finally {
      setAddCustomerSubmitting(false)
    }
  }

  // ── Edit Customer ────────────────────────────────────────────
  const openEditCustomer = () => {
    if (!customer) return
    editCustomerForm.reset({
      name: customer.name,
      phone: customer.phone ?? "",
      email: customer.email ?? "",
      address: customer.address ?? "",
      dateOfBirth: customer.dateOfBirth
        ? new Date(customer.dateOfBirth).toISOString().split("T")[0]
        : "",
      allergies: customer.allergies ?? "",
      notes: customer.notes ?? "",
    })
    setEditCustomerOpen(true)
  }

  const handleEditCustomer = async (data: CustomerFormValues) => {
    if (!customer) return
    setEditCustomerSubmitting(true)
    try {
      const res = await api.customers.update(customer._id, {
        name: data.name,
        phone: data.phone || undefined,
        email: data.email || undefined,
        address: data.address || undefined,
        dateOfBirth: data.dateOfBirth || undefined,
        allergies: data.allergies || undefined,
        notes: data.notes || undefined,
      })
      setCustomer(res.customer)
      setEditCustomerOpen(false)
      editCustomerForm.reset()
      toast.success(`${res.customer.name}'s profile updated`)
    } catch (err) {
      editCustomerForm.setError("root", { message: (err as Error).message })
    } finally {
      setEditCustomerSubmitting(false)
    }
  }

  // ── Points Adjustment ────────────────────────────────────────
  const handleAdjustPoints = async (points: number) => {
    if (!customer) return
    setPointsAdjustSubmitting(true)
    try {
      const res = await api.customers.adjustPoints(customer._id, points, "POS adjustment")
      setCustomer(res.customer)
      setPointsAdjustValue("")
      setPointsAdjustOpen(false)
      toast.success(points > 0 ? `Added ${points} points` : `Deducted ${Math.abs(points)} points`)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setPointsAdjustSubmitting(false)
    }
  }

  const openCustomerSales = () => {
    if (!customer) return
    setCustomerSalesPage(1)
    setCustomerSalesOpen(true)
    fetchCustomerSales(customer._id, 1)
  }

  // ── Sale Detail ──────────────────────────────────────────────
  const openSaleDetail = async (sale: Sale) => {
    try {
      const res = await api.sales.get(sale._id)
      setSelectedSale(res.sale)
      setSaleDetailOpen(true)
    } catch (err) {
      toast.error("Failed to load sale details")
    }
  }

  // ── Calculate loyalty points earned ──────────────────────────
  const pointsEarned = Math.floor(total * 0.1)

  // ── Render ───────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-medium tracking-tight">Point of Sale</h1>
          <p className="text-sm text-muted-foreground">
            Process sales and generate invoices
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={openSalesHistory}
            className="gap-1.5"
          >
            <Receipt className="size-3.5" />
            Sales History
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setTaxSettingsOpen(true)}
            className="gap-1.5"
          >
            <Percent className="size-3.5" />
            Tax Settings
            {activeTax && (
              <span className="ml-0.5 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                {activeTax.name} {activeTax.rate}%
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* Daily Summary */}
      {dailySummary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-lg border bg-card px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-0.5">
              <TrendingUp className="size-3" />
              Today's Sales
            </div>
            <p className="text-lg font-semibold tabular-nums">{formatCurrency(dailySummary.total_sales)}</p>
          </div>
          <div className="rounded-lg border bg-card px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-0.5">
              <Receipt className="size-3" />
              Transactions
            </div>
            <p className="text-lg font-semibold tabular-nums">{dailySummary.transaction_count}</p>
          </div>
          <div className="rounded-lg border bg-card px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-0.5">
              <Banknote className="size-3" />
              Cash
            </div>
            <p className="text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatCurrency(dailySummary.cash_total)}
            </p>
          </div>
          <div className="rounded-lg border bg-card px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-0.5">
              <CreditCard className="size-3" />
              Card
            </div>
            <p className="text-lg font-semibold tabular-nums text-blue-600 dark:text-blue-400">
              {formatCurrency(dailySummary.card_total)}
            </p>
          </div>
          <div className="rounded-lg border bg-card px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-0.5">
              <Shield className="size-3" />
              Insurance
            </div>
            <p className="text-lg font-semibold tabular-nums text-purple-600 dark:text-purple-400">
              {formatCurrency(dailySummary.insurance_total)}
            </p>
          </div>
    </div>
  )}

      {/* Main POS Layout */}
      <div className="grid gap-4 lg:grid-cols-3">

        {/* ── Left: Product Search & Grid ── */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardContent className="pt-4">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search products by name or scan barcode..."
                  className="pl-8"
                  value={drugSearch}
                  onChange={(e) => setDrugSearch(e.target.value)}
                  autoFocus
                />
              </div>
            </CardContent>
          </Card>

          {/* Product Grid */}
          {drugsLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="rounded-lg border bg-card p-3 space-y-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-16" />
                  <div className="flex items-center justify-between pt-2">
                    <Skeleton className="h-4 w-16" />
                    <Skeleton className="h-3 w-12" />
                  </div>
                </div>
              ))}
            </div>
          ) : drugs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <ShoppingCart className="mb-3 size-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                {drugSearch ? "No products match your search" : "No products available"}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {drugs.map((drug) => {
                const inCart = cart.find((c) => c.drugId === drug._id)
                const cartQty = inCart?.quantity || 0
                const remaining = drug.stockQuantity - cartQty
                return (
                  <button
                    key={drug._id}
                    onClick={() => addToCart(drug)}
                    disabled={remaining <= 0}
                    className="group relative flex flex-col items-start rounded-lg border bg-card p-3 text-left transition-all hover:border-primary hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {remaining <= 0 && (
                      <span className="absolute right-1.5 top-1.5 rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-medium text-destructive-foreground">
                        Out
                      </span>
                    )}
                    {cartQty > 0 && (
                      <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                        {cartQty}
                      </span>
                    )}
                    <p className="text-sm font-medium leading-tight line-clamp-2">{drug.name}</p>
                    {drug.strength && (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{drug.strength}</p>
                    )}
                    <div className="mt-auto pt-2 w-full flex items-center justify-between">
                      <span className="text-sm font-semibold tabular-nums text-primary">
                        {formatCurrency(drug.sellingPrice)}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        Stock: {remaining}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* ── Right: Cart Panel ── */}
        <div className="flex flex-col">
          <Card className="flex flex-col flex-1">
            {/* Cart Header */}
            <div className="border-b px-4 py-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="size-4 text-muted-foreground" />
                  <span className="text-sm font-medium">Current Sale</span>
                  {itemCount > 0 && (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                      {itemCount}
                    </Badge>
                  )}
                </div>
                {itemCount > 0 && (
                  <button
                    onClick={() => setCart([])}
                    className="text-xs text-muted-foreground hover:text-destructive transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Customer Selection */}
            <div className="border-b px-4 py-2.5">
              {customer ? (
                <div className="flex items-start justify-between">
                  <div onClick={() => setCustomerInfoOpen(true)} className="flex items-start gap-2 min-w-0 flex-1 cursor-pointer">
                    <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <User className="size-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate hover:underline">{customer.name}</p>
                      <button
                        onClick={(e) => { e.stopPropagation(); setPointsAdjustOpen(!pointsAdjustOpen) }}
                        className="text-[10px] text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
                      >
                        <Coins className="size-3" />
                        {customer.loyaltyPoints} pts
                        <span className="text-[9px] text-muted-foreground/60 underline decoration-dotted underline-offset-2">
                          adjust
                        </span>
                        {redeemPoints && loyaltyDiscount > 0 && (
                          <span className="text-emerald-600 dark:text-emerald-400 ml-1">
                            (-{formatCurrency(loyaltyDiscount)})
                          </span>
                        )}
                      </button>

                      {/* Points adjustment panel */}
                      {pointsAdjustOpen && (
                        <div className="mt-1.5 space-y-1.5">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min="1"
                              placeholder="Points"
                              className="h-6 w-16 rounded border px-1.5 text-[10px] bg-background"
                              value={pointsAdjustValue}
                              onChange={(e) => setPointsAdjustValue(e.target.value)}
                            />
                            <button
                              onClick={() => handleAdjustPoints(parseInt(pointsAdjustValue) || 0)}
                              disabled={!pointsAdjustValue || pointsAdjustSubmitting}
                              className="h-6 rounded bg-primary px-2 text-[10px] font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                            >
                              {pointsAdjustSubmitting ? (
                                <Loader2 className="size-3 animate-spin" />
                              ) : (
                                "Apply"
                              )}
                            </button>
                            <span className="text-[9px] text-muted-foreground/60">or</span>
                            <button
                              onClick={() => handleAdjustPoints(10)}
                              disabled={pointsAdjustSubmitting}
                              className="h-6 rounded border border bg-muted px-1.5 text-[10px] font-medium text-muted-foreground hover:bg-accent dark:border dark:bg-muted dark:text-muted-foreground dark:hover:bg-accent disabled:opacity-50 transition-colors"
                            >
                              +10
                            </button>
                            <button
                              onClick={() => handleAdjustPoints(-10)}
                              disabled={pointsAdjustSubmitting}
                              className="h-6 rounded border border bg-muted px-1.5 text-[10px] font-medium text-muted-foreground hover:bg-accent dark:border dark:bg-muted dark:text-muted-foreground dark:hover:bg-accent disabled:opacity-50 transition-colors"
                            >
                              -10
                            </button>
                          </div>
                          <p className="text-[9px] text-muted-foreground/60">Points can't go below 0</p>
                        </div>
                      )}

                      {customer.allergies && (
                        <div className="mt-1 flex items-start gap-1 cursor-pointer" onClick={(e) => { e.stopPropagation(); setAllergiesModalOpen(true) }}>
                          <span className="text-[9px] font-medium uppercase tracking-wider text-muted-foreground shrink-0">
                            Allergies:
                          </span>
                          <span className="text-[10px] text-muted-foreground/80 leading-tight line-clamp-1 hover:underline">
                            {customer.allergies}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={openCustomerSales}
                      className="flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      title="View purchase history"
                    >
                      <Receipt className="size-3.5" />
                      History
                    </button>
                    <button
                      onClick={openEditCustomer}
                      className="rounded p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      title="Edit customer"
                    >
                      <Pencil className="size-3" />
                    </button>
                    <button
                      onClick={() => {
                        setCustomer(null)
                        setCustomerSalesOpen(false)
                      }}
                      className="rounded p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <button
                    onClick={openCustomerModal}
                    className="flex w-full items-center gap-2 rounded-sm border border-dashed px-2.5 py-2 text-xs text-muted-foreground hover:border-primary hover:text-primary transition-colors"
                  >
                    <User className="size-3.5" />
                    Select customer for loyalty points
                  </button>
                  <button
                    onClick={() => {
                      customerForm.reset()
                      setAddCustomerOpen(true)
                    }}
                    className="flex w-full items-center gap-2 rounded-sm border border-dashed px-2.5 py-1.5 text-[10px] text-muted-foreground hover:border-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                  >
                    <UserPlus className="size-3" />
                    Add new customer
                  </button>
                </div>
              )}
            </div>

            {/* Cart Items */}
            <div className="flex-1 overflow-y-auto min-h-0">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <ShoppingCart className="mb-2 size-8 text-muted-foreground/30" />
                  <p className="text-xs text-muted-foreground">No items in cart</p>
                  <p className="text-[10px] text-muted-foreground/60 mt-0.5">
                    Search and click products to add
                  </p>
                </div>
              ) : (
                <div className="divide-y">
                  {cart.map((item) => (
                    <div key={item.drugId} className="px-4 py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium truncate">{item.drugName}</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">
                            {formatCurrency(item.unitPrice)} each
                          </p>
                        </div>
                        <button
                          onClick={() => removeFromCart(item.drugId)}
                          className="shrink-0 rounded p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between mt-1.5">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => updateQuantity(item.drugId, -1)}
                            disabled={item.quantity <= 1}
                            className="flex size-6 items-center justify-center rounded border text-muted-foreground hover:bg-muted transition-colors disabled:opacity-30"
                          >
                            <Minus className="size-3" />
                          </button>
                          <span className="w-6 text-center text-xs tabular-nums font-medium">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.drugId, 1)}
                            disabled={item.quantity >= item.stockQuantity}
                            className="flex size-6 items-center justify-center rounded border text-muted-foreground hover:bg-muted transition-colors disabled:opacity-30"
                          >
                            <Plus className="size-3" />
                          </button>
                        </div>
                        <span className="text-xs font-semibold tabular-nums">
                          {formatCurrency(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Payment & Totals */}
            {cart.length > 0 && (
              <div className="border-t">
                {/* Payment Method */}
                <div className="px-4 py-3 border-b">
                  <p className="text-[11px] font-medium text-muted-foreground mb-2">Payment Method</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      { key: "cash", label: "Cash", icon: Wallet },
                      { key: "card", label: "Card", icon: CreditCard },
                      { key: "insurance", label: "Insurance", icon: Shield },
                    ] as const).map(({ key, label, icon: Icon }) => (
                      <button
                        key={key}
                        onClick={() => setPaymentMethod(key)}
                        className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-xs transition-all ${
                          paymentMethod === key
                            ? "border-primary bg-primary/10 text-primary font-medium"
                            : "text-muted-foreground hover:border-muted-foreground/30"
                        }`}
                      >
                        <Icon className="size-4" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Loyalty Points */}
                {customer && customer.loyaltyPoints > 0 && (
                  <div className="px-4 py-2.5 border-b">
                    <button
                      onClick={() => {
                        setRedeemPoints(!redeemPoints)
                        if (!redeemPoints) setPointsToRedeem(Math.min(customer.loyaltyPoints, Math.floor(subtotal * 0.5)))
                      }}
                      className={`flex items-center gap-2 text-xs transition-colors ${
                        redeemPoints ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Coins className="size-3.5" />
                      <span>
                        {redeemPoints
                          ? `Redeeming ${pointsToRedeem} pts (${formatCurrency(loyaltyDiscount)} off)`
                          : `Redeem loyalty points (${customer.loyaltyPoints} available)`
                        }
                      </span>
                    </button>
                    {redeemPoints && (
                      <div className="flex items-center gap-2 mt-1.5">
                        <input
                          type="range"
                          min={0}
                          max={maxRedeemablePoints}
                          value={pointsToRedeem}
                          onChange={(e) => setPointsToRedeem(parseInt(e.target.value))}
                          className="flex-1 h-1"
                        />
                        <span className="text-[10px] text-muted-foreground tabular-nums w-16 text-right">
                          {formatCurrency(loyaltyDiscount)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Discount */}
                <div className="px-4 py-2.5 border-b">
                  <div className="space-y-1">
                    <Label className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <Percent className="size-3" />
                      Discount (%)
                    </Label>
                    <div className="relative">
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        step="0.1"
                        value={discountPercent || ""}
                        onKeyDown={preventNonNumeric}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value)
                          setDiscountPercent(isNaN(val) ? 0 : Math.min(100, Math.max(0, val)))
                        }}
                        className="h-7 text-xs pr-6"
                        placeholder="0"
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground pointer-events-none">
                        %
                      </span>
                    </div>
                    {discountPercent > 0 && (
                      <p className="text-[10px] text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(discountAmount)} off
                      </p>
                    )}
                  </div>
                </div>

                {/* Active Tax */}
                <div className="px-4 py-2.5 border-b">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <DollarSign className="size-3.5 text-muted-foreground" />
                      <span className="text-[10px] font-medium text-muted-foreground">Tax</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {activeTax ? (
                        <span className="text-xs font-medium">
                          {activeTax.name} @ {activeTax.rate}%
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">None</span>
                      )}
                      <button
                        onClick={() => setTaxSettingsOpen(true)}
                        className="rounded px-1.5 py-0.5 text-[10px] text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      >
                        Change
                      </button>
                    </div>
                  </div>
                </div>

                {/* Totals */}
                <div className="px-4 py-3 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="tabular-nums">{formatCurrency(subtotal)}</span>
                  </div>
                  {totalDiscount > 0 && (
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Discount</span>
                      <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
                        -{formatCurrency(totalDiscount)}
                      </span>
                    </div>
                  )}
                  {taxAmount > 0 && activeTax && (
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">{activeTax.name} ({activeTax.rate}%)</span>
                      <span className="tabular-nums">+{formatCurrency(taxAmount)}</span>
                    </div>
                  )}
                  <Separator />
                  <div className="flex justify-between text-sm font-semibold">
                    <span>Total</span>
                    <span className="tabular-nums">{formatCurrency(total)}</span>
                  </div>
                </div>

                {/* Complete Sale Button */}
                <div className="px-4 pb-4">
                  {customer && !redeemPoints && pointsEarned > 0 && (
                    <p className="text-[10px] text-muted-foreground mb-1.5 text-center">
                      Customer earns <strong>{pointsEarned}</strong> loyalty points
                    </p>
                  )}
                  <Button
                    className="w-full h-10"
                    size="lg"
                    disabled={submitting}
                    onClick={handleCompleteSale}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="mr-2 size-4 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <Check className="mr-2 size-4" />
                        Complete Sale — {formatCurrency(total)}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* ── Customer Search Modal ── */}
      <Dialog open={customerModalOpen} onOpenChange={setCustomerModalOpen}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Select Customer</DialogTitle>
            <DialogDescription>
              Search and select a customer to apply loyalty points
            </DialogDescription>
          </DialogHeader>

          <div className="relative mb-3 px-6">
            <Search className="absolute left-8 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name or phone..."
              className="pl-7"
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              autoFocus
            />
          </div>

          <div className="flex-1 overflow-y-auto px-6 space-y-2 min-h-0">
            {customersLoading ? (
              <div className="space-y-1 px-6">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-lg border px-3 py-2.5">
                    <Skeleton className="size-9 rounded-full" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                ))}
              </div>
            ) : customers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <User className="mb-2 size-8 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">
                  {customerSearch ? "No customers match your search" : "No customers found"}
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {customers.map((c) => (
                  <button
                    key={c._id}
                    onClick={() => {
                      setCustomer(c)
                      setCustomerModalOpen(false)
                      setRedeemPoints(false)
                      setPointsToRedeem(0)
                    }}
                    className="flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors hover:bg-muted/50 hover:border-primary"
                  >
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <User className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{c.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.phone || "No phone"} • {c.loyaltyPoints} pts
                      </p>
                    </div>
                    {customer?._id === c._id && (
                      <Check className="size-4 text-primary shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            )}
            <div className="pb-2" />
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Add New Customer Modal (matches customers page form) ── */}
      <Dialog open={addCustomerOpen} onOpenChange={(open) => {
        setAddCustomerOpen(open)
        if (!open) customerForm.reset()
      }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh]">
          <form onSubmit={customerForm.handleSubmit(handleAddCustomer)}>
            <DialogHeader>
              <DialogTitle>Add New Customer</DialogTitle>
              <DialogDescription>
                Fill in the details to add a new customer to your pharmacy.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 px-6 py-4 overflow-y-auto">
              <div className="space-y-2">
                <Label htmlFor="pos-customer-name">
                  Full name <span className="text-destructive">*</span>
                </Label>
                <Input id="pos-customer-name" {...customerForm.register("name")} placeholder="John Doe" autoFocus />
                {customerForm.formState.errors.name && (
                  <p className="text-xs text-destructive">{customerForm.formState.errors.name.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="pos-customer-phone">Phone</Label>
                  <Input id="pos-customer-phone" {...customerForm.register("phone")} placeholder="+1 (555) 123-4567" type="tel" />
                  {customerForm.formState.errors.phone && (
                    <p className="text-xs text-destructive">{customerForm.formState.errors.phone.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pos-customer-email">Email</Label>
                  <Input id="pos-customer-email" {...customerForm.register("email")} placeholder="john@example.com" type="email" />
                  {customerForm.formState.errors.email && (
                    <p className="text-xs text-destructive">{customerForm.formState.errors.email.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="pos-customer-address">Address</Label>
                <Input id="pos-customer-address" {...customerForm.register("address")} placeholder="123 Main St, City" />
                {customerForm.formState.errors.address && (
                  <p className="text-xs text-destructive">{customerForm.formState.errors.address.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="pos-customer-dob">Date of Birth</Label>
                <Input id="pos-customer-dob" {...customerForm.register("dateOfBirth")} type="date" />
                {customerForm.formState.errors.dateOfBirth && (
                  <p className="text-xs text-destructive">{customerForm.formState.errors.dateOfBirth.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="pos-customer-allergies">Allergies</Label>
                <Input
                  id="pos-customer-allergies"
                  {...customerForm.register("allergies")}
                  placeholder="List any known allergies (e.g. Penicillin, Aspirin)"
                />
                {customerForm.formState.errors.allergies && (
                  <p className="text-xs text-destructive">{customerForm.formState.errors.allergies.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="pos-customer-notes">Notes</Label>
                <textarea
                  id="pos-customer-notes"
                  {...customerForm.register("notes")}
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  placeholder="Any additional notes about this customer..."
                />
                {customerForm.formState.errors.notes && (
                  <p className="text-xs text-destructive">{customerForm.formState.errors.notes.message}</p>
                )}
              </div>

              {customerForm.formState.errors.root && (
                <div className="rounded-lg border border bg-destructive/5 px-3 py-2 text-sm text-destructive">
                  {customerForm.formState.errors.root.message}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" type="button" onClick={() => { setAddCustomerOpen(false); customerForm.reset() }} disabled={addCustomerSubmitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={addCustomerSubmitting}>
                {addCustomerSubmitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <UserPlus className="mr-1.5 size-3.5" />
                    Create Customer
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Edit Customer Modal (matches customers page form) ── */}
      <Dialog open={editCustomerOpen} onOpenChange={(open) => {
        setEditCustomerOpen(open)
        if (!open) editCustomerForm.reset()
      }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh]">
          <form onSubmit={editCustomerForm.handleSubmit(handleEditCustomer)}>
            <DialogHeader>
              <DialogTitle>Edit Customer</DialogTitle>
              <DialogDescription>
                Update {customer?.name}'s information.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 px-6 py-4 overflow-y-auto">
              <div className="space-y-2">
                <Label htmlFor="pos-edit-name">
                  Full name <span className="text-destructive">*</span>
                </Label>
                <Input id="pos-edit-name" {...editCustomerForm.register("name")} placeholder="John Doe" autoFocus />
                {editCustomerForm.formState.errors.name && (
                  <p className="text-xs text-destructive">{editCustomerForm.formState.errors.name.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="pos-edit-phone">Phone</Label>
                  <Input id="pos-edit-phone" {...editCustomerForm.register("phone")} placeholder="+1 (555) 123-4567" type="tel" />
                  {editCustomerForm.formState.errors.phone && (
                    <p className="text-xs text-destructive">{editCustomerForm.formState.errors.phone.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pos-edit-email">Email</Label>
                  <Input id="pos-edit-email" {...editCustomerForm.register("email")} placeholder="john@example.com" type="email" />
                  {editCustomerForm.formState.errors.email && (
                    <p className="text-xs text-destructive">{editCustomerForm.formState.errors.email.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="pos-edit-address">Address</Label>
                <Input id="pos-edit-address" {...editCustomerForm.register("address")} placeholder="123 Main St, City" />
                {editCustomerForm.formState.errors.address && (
                  <p className="text-xs text-destructive">{editCustomerForm.formState.errors.address.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="pos-edit-dob">Date of Birth</Label>
                <Input id="pos-edit-dob" {...editCustomerForm.register("dateOfBirth")} type="date" />
                {editCustomerForm.formState.errors.dateOfBirth && (
                  <p className="text-xs text-destructive">{editCustomerForm.formState.errors.dateOfBirth.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="pos-edit-allergies">Allergies</Label>
                <Input
                  id="pos-edit-allergies"
                  {...editCustomerForm.register("allergies")}
                  placeholder="List any known allergies (e.g. Penicillin, Aspirin)"
                />
                {editCustomerForm.formState.errors.allergies && (
                  <p className="text-xs text-destructive">{editCustomerForm.formState.errors.allergies.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="pos-edit-notes">Notes</Label>
                <textarea
                  id="pos-edit-notes"
                  {...editCustomerForm.register("notes")}
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  placeholder="Any additional notes about this customer..."
                />
                {editCustomerForm.formState.errors.notes && (
                  <p className="text-xs text-destructive">{editCustomerForm.formState.errors.notes.message}</p>
                )}
              </div>

              {editCustomerForm.formState.errors.root && (
                <div className="rounded-lg border border bg-destructive/5 px-3 py-2 text-sm text-destructive">
                  {editCustomerForm.formState.errors.root.message}
                </div>
              )}
            </div>

            <DialogFooter>
              <div className="flex w-full gap-2">
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => {
                    setEditCustomerOpen(false)
                    editCustomerForm.reset()
                    openCustomerSales()
                  }}
                  disabled={editCustomerSubmitting}
                  className="gap-1.5"
                >
                  <Receipt className="size-3.5" />
                  History
                </Button>
                <Button variant="outline" type="button" onClick={() => { setEditCustomerOpen(false); editCustomerForm.reset() }} disabled={editCustomerSubmitting} className="flex-1">
                  Cancel
                </Button>
                <Button type="submit" disabled={editCustomerSubmitting} className="flex-1">
                  {editCustomerSubmitting ? (
                    <>
                      <Loader2 className="mr-2 size-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Pencil className="mr-1.5 size-3.5" />
                      Save Changes
                    </>
                  )}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Customer Info Modal ── */}
      {customer && (
        <CustomerInfoModal
          open={customerInfoOpen}
          onClose={() => setCustomerInfoOpen(false)}
          customer={customer}
          onEdit={openEditCustomer}
          onPurchaseHistory={() => {
            openCustomerSales()
          }}
          onDeselect={() => {
            setCustomer(null)
            setCustomerSalesOpen(false)
          }}
        />
      )}

      {/* ── Allergies Modal ── */}
      {customer && (
        <PosAllergiesModal
          open={allergiesModalOpen}
          onClose={() => setAllergiesModalOpen(false)}
          allergies={customer.allergies}
          customerName={customer.name}
        />
      )}

      {/* ── Tax Settings Modal ── */}
      <Dialog
        open={taxSettingsOpen}
        onOpenChange={(open) => {
          setTaxSettingsOpen(open)
          if (!open) {
            setShowAddTax(false)
            setNewTaxName("")
            setNewTaxRate("")
          }
        }}
      >
        <DialogContent className="sm:max-w-md max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Tax Settings</DialogTitle>
            <DialogDescription>
              Manage tax types and rates. Only one tax can be active at a time.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto min-h-0 px-6 space-y-2">
            {taxConfigs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <DollarSign className="mb-2 size-8 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">No taxes configured</p>
                <p className="text-xs text-muted-foreground/60 mt-0.5">
                  Add a tax rate to get started
                </p>
              </div>
            ) : (
              taxConfigs.map((t) => (
                <div
                  key={t._id}
                  className="flex items-center justify-between rounded-lg border px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.rate}% rate</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleTax(t)}
                      disabled={taxesLoading}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                        t.active ? "bg-primary" : "bg-muted"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block size-4 rounded-full bg-white shadow-sm ring-0 transition-transform ${
                          t.active ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </button>
                    <button
                      onClick={() => handleDeleteTax(t)}
                      disabled={taxesLoading}
                      className="rounded p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
            <div className="pb-2" />
          </div>

          {/* Add Tax Form */}
          <div className="border-t px-6 pt-3 pb-4">
            {showAddTax ? (
              <div className="space-y-2">
                <Input
                  placeholder="Tax name (e.g. VAT, GST...)"
                  className="h-8 text-xs"
                  value={newTaxName}
                  onChange={(e) => setNewTaxName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAddTax()
                  }}
                  autoFocus
                />
                <div className="relative">
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    placeholder="Rate"
                    className="h-8 text-xs pr-6"
                    value={newTaxRate}
                    onKeyDown={(e) => {
                      preventNonNumeric(e)
                      if (e.key === "Enter") handleAddTax()
                    }}
                    onChange={(e) => setNewTaxRate(e.target.value)}
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground pointer-events-none">
                    %
                  </span>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 h-7 text-xs"
                    onClick={() => {
                      setShowAddTax(false)
                      setNewTaxName("")
                      setNewTaxRate("")
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1 h-7 text-xs"
                    onClick={handleAddTax}
                  >
                    <Plus className="size-3 mr-1" />
                    Add Tax
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="w-full h-8 text-xs gap-1.5"
                onClick={() => setShowAddTax(true)}
              >
                <Plus className="size-3.5" />
                Add Tax
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Sales History Modal ── */}
      <Dialog open={salesHistoryOpen} onOpenChange={(open) => {
        setSalesHistoryOpen(open)
        if (!open) {
          setSalesHistory([])
          setSalesHistoryPage(1)
          setFromDay(""); setFromMonth(""); setFromYear("")
          setToDay(""); setToMonth(""); setToYear("")
          setFilterPaymentMethod("")
          setFilterPaymentStatus("")
        }
      }}>
        <DialogContent showCloseButton={false} className="sm:max-w-5xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle>Sales History</DialogTitle>
                <DialogDescription>
                  All completed sales transactions ({salesHistoryTotal} total)
                </DialogDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={exportSalesCSV}
                  className="h-7 text-xs gap-1"
                >
                  <Download className="size-3" />
                  Export CSV
                </Button>
                <DialogClose asChild>
                  <Button variant="ghost" size="sm" className="h-7 text-xs">
                    <X className="size-3.5 mr-1" />
                    Close
                  </Button>
                </DialogClose>
              </div>
            </div>
            <div className="relative mt-2">
              <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by invoice or customer name..."
                className="pl-7 h-8 text-xs"
                value={salesHistorySearch}
                onChange={(e) => setSalesHistorySearch(e.target.value)}
              />
            </div>
            {/* Advanced Filters */}
            <div className="px-4 pt-2 pb-2 space-y-3">
              {/* Quick filter chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-muted-foreground mr-1">Quick:</span>
                {[
                  { key: "today" as const, label: "Today" },
                  { key: "week" as const, label: "This Week" },
                  { key: "month" as const, label: "This Month" },
                ].map((chip) => {
                  const now = new Date()
                  const isActive =
                    (chip.key === "today" && fromYear === String(now.getFullYear()) && fromMonth === String(now.getMonth() + 1) && fromDay === String(now.getDate())) ||
                    (chip.key === "week" && false) ||
                    (chip.key === "month" && fromDay === "1" && fromMonth === String(now.getMonth() + 1) && fromYear === String(now.getFullYear()))
                  return (
                    <button
                      key={chip.key}
                      onClick={() => applyQuickFilter(chip.key)}
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                        isActive
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground"
                      }`}
                    >
                      {chip.label}
                    </button>
                  )
                })}
              </div>

              {/* Date Filters - Year / Month / Day for From and To */}
              <div className="flex flex-wrap items-start gap-6">
                {/* From Date */}
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-medium text-muted-foreground">From</span>
                  <div className="flex items-center gap-1">
                    <select
                      value={fromYear}
                      onChange={(e) => setFromYear(e.target.value)}
                      className="h-7 rounded-md border px-1.5 text-[10px] bg-background w-16"
                    >
                      <option value="">Year</option>
                      {Array.from({ length: 10 }, (_, i) => 2020 + i).map((y) => (
                        <option key={y} value={String(y)}>{y}</option>
                      ))}
                    </select>
                    <select
                      value={fromMonth}
                      onChange={(e) => setFromMonth(e.target.value)}
                      className="h-7 rounded-md border px-1.5 text-[10px] bg-background w-[72px]"
                    >
                      <option value="">Month</option>
                      {["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((m, i) => (
                        <option key={m} value={String(i + 1)}>{m}</option>
                      ))}
                    </select>
                    <select
                      value={fromDay}
                      onChange={(e) => setFromDay(e.target.value)}
                      className="h-7 rounded-md border px-1.5 text-[10px] bg-background w-14"
                    >
                      <option value="">Day</option>
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={String(d)}>{d}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* To Date */}
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-medium text-muted-foreground">To</span>
                  <div className="flex items-center gap-1">
                    <select
                      value={toYear}
                      onChange={(e) => setToYear(e.target.value)}
                      className="h-7 rounded-md border px-1.5 text-[10px] bg-background w-16"
                    >
                      <option value="">Year</option>
                      {Array.from({ length: 10 }, (_, i) => 2020 + i).map((y) => (
                        <option key={y} value={String(y)}>{y}</option>
                      ))}
                    </select>
                    <select
                      value={toMonth}
                      onChange={(e) => setToMonth(e.target.value)}
                      className="h-7 rounded-md border px-1.5 text-[10px] bg-background w-[72px]"
                    >
                      <option value="">Month</option>
                      {["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((m, i) => (
                        <option key={m} value={String(i + 1)}>{m}</option>
                      ))}
                    </select>
                    <select
                      value={toDay}
                      onChange={(e) => setToDay(e.target.value)}
                      className="h-7 rounded-md border px-1.5 text-[10px] bg-background w-14"
                    >
                      <option value="">Day</option>
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={String(d)}>{d}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Payment Method & Status */}
                <div className="flex items-center gap-2 pt-4">
                  <select
                    value={filterPaymentMethod}
                    onChange={(e) => setFilterPaymentMethod(e.target.value)}
                    className="h-7 rounded-md border px-2 text-xs bg-background"
                  >
                    <option value="">All Payments</option>
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="insurance">Insurance</option>
                  </select>
                  <select
                    value={filterPaymentStatus}
                    onChange={(e) => setFilterPaymentStatus(e.target.value)}
                    className="h-7 rounded-md border px-2 text-xs bg-background"
                  >
                    <option value="">All Statuses</option>
                    <option value="paid">Paid</option>
                    <option value="pending">Pending</option>
                    <option value="refunded">Refunded</option>
                  </select>
                </div>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto min-h-0 px-6 pb-4">
            {salesHistoryLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-4 rounded-lg border p-3">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-4 w-24 flex-1" />
                    <Skeleton className="h-4 w-20" />
                    <Skeleton className="h-4 w-16" />
                  </div>
                ))}
              </div>
            ) : salesHistory.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Receipt className="mb-3 size-10 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No sales found</p>
              </div>
            ) : (
              <div className="space-y-2">
                {/* Table head */}
                <div className="hidden sm:grid grid-cols-12 gap-3 px-3 py-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  <span className="col-span-2">Invoice</span>
                  <span className="col-span-2">Date</span>
                  <span className="col-span-2">Customer</span>
                  <span className="col-span-1 text-right">Items</span>
                  <span className="col-span-1 text-right">Disc.</span>
                  <span className="col-span-1 text-right">Tax</span>
                  <span className="col-span-2 text-right">Total</span>
                  <span className="col-span-1 text-right">Payment</span>
                </div>

                {salesHistory
                  .filter((sale) => {
                    if (!salesHistorySearch.trim()) return true
                    const q = salesHistorySearch.toLowerCase()
                    const customerName =
                      sale.customerId && typeof sale.customerId === "object"
                        ? sale.customerId.name
                        : ""
                    return customerName.toLowerCase().includes(q)
                  })
                  .map((sale) => {
                  const customerName =
                    sale.customerId && typeof sale.customerId === "object"
                      ? sale.customerId.name
                      : "—"
                  return (
                    <div
                      key={sale._id}
                      onClick={() => openSaleDetail(sale)}
                      className="grid grid-cols-2 sm:grid-cols-12 gap-1 sm:gap-3 rounded-lg border px-3 py-2.5 text-xs items-center hover:bg-muted/40 transition-colors cursor-pointer"
                    >
                      <span className="col-span-2 font-medium truncate text-primary">
                        {sale.invoiceNumber}
                      </span>
                      <span className="col-span-2 text-muted-foreground text-[10px]">
                        {formatDate(sale.createdAt)}
                        <span className="hidden sm:inline"> at {formatTime(sale.createdAt)}</span>
                      </span>
                      <span className="col-span-2 truncate">
                        {customerName}
                      </span>
                      <span className="col-span-1 text-right tabular-nums">
                        {sale.items.length}
                      </span>
                      <span className="col-span-1 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                        {sale.discount > 0 ? formatCurrency(sale.discount) : "—"}
                      </span>
                      <span className="col-span-1 text-right tabular-nums">
                        {sale.tax > 0 ? formatCurrency(sale.tax) : "—"}
                      </span>
                      <span className="col-span-2 text-right tabular-nums font-semibold">
                        {formatCurrency(sale.total)}
                      </span>
                      <span className="col-span-1 text-right capitalize">
                        <Badge
                          variant={
                            sale.paymentMethod === "cash"
                              ? "default"
                              : sale.paymentMethod === "card"
                              ? "secondary"
                              : "outline"
                          }
                          className="text-[9px] px-1 py-0"
                        >
                          {sale.paymentMethod}
                        </Badge>
                      </span>
                    </div>
                  )
                })}

                {/* Pagination */}
                {salesHistoryTotal > 50 && (
                  <div className="flex items-center justify-center gap-2 pt-3 pb-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={salesHistoryPage <= 1 || salesHistoryLoading}
                      onClick={() => fetchSalesHistory(salesHistoryPage - 1, salesHistorySearch || undefined, {
                        date_from: buildDateFrom(),
                        date_to: buildDateTo(),
                        payment_method: filterPaymentMethod || undefined,
                        payment_status: filterPaymentStatus || undefined,
                      })}
                      className="h-7 text-xs"
                    >
                      Previous
                    </Button>
                    <span className="text-[10px] text-muted-foreground px-2">
                      Page {salesHistoryPage} of {Math.ceil(salesHistoryTotal / 50)}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={salesHistoryPage >= Math.ceil(salesHistoryTotal / 50) || salesHistoryLoading}
                      onClick={() => fetchSalesHistory(salesHistoryPage + 1, salesHistorySearch || undefined, {
                        date_from: buildDateFrom(),
                        date_to: buildDateTo(),
                        payment_method: filterPaymentMethod || undefined,
                        payment_status: filterPaymentStatus || undefined,
                      })}
                      className="h-7 text-xs"
                    >
                      Next
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Customer Purchase History Modal ── */}
      <Dialog open={customerSalesOpen} onOpenChange={(open) => {
        setCustomerSalesOpen(open)
        if (!open) setCustomerSales([])
      }}>
        <DialogContent className="sm:max-w-4xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Purchase History — {customer?.name || "Customer"}</DialogTitle>
            <DialogDescription>
              All sales made by this customer
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto min-h-0 px-6 pb-4">
            {customerSalesLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-4 rounded-lg border p-3">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-4 w-20 flex-1" />
                    <Skeleton className="h-4 w-16" />
                    <Skeleton className="h-4 w-20" />
                  </div>
                ))}
              </div>
            ) : customerSales.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Receipt className="mb-3 size-10 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No purchase history for this customer</p>
              </div>
            ) : (
              <div className="space-y-2">
                {/* Table head */}
                <div className="hidden sm:grid grid-cols-12 gap-3 px-3 py-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  <span className="col-span-2">Invoice</span>
                  <span className="col-span-2">Date</span>
                  <span className="col-span-2 text-right">Items</span>
                  <span className="col-span-2 text-right">Discount</span>
                  <span className="col-span-2 text-right">Total</span>
                  <span className="col-span-2 text-right">Payment</span>
                </div>

                {customerSales.map((sale) => (
                  <div
                    key={sale._id}
                    className="grid grid-cols-2 sm:grid-cols-12 gap-1 sm:gap-3 rounded-lg border px-3 py-2.5 text-xs items-center hover:bg-muted/40 transition-colors"
                  >
                    <span className="col-span-2 font-medium truncate text-primary">
                      {sale.invoiceNumber}
                    </span>
                    <span className="col-span-2 text-muted-foreground text-[10px]">
                      {formatDate(sale.createdAt)} at {formatTime(sale.createdAt)}
                    </span>
                    <span className="col-span-2 text-right tabular-nums">
                      {sale.items.length} items
                    </span>
                    <span className="col-span-2 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                      {sale.discount > 0 ? formatCurrency(sale.discount) : "—"}
                    </span>
                    <span className="col-span-2 text-right tabular-nums font-semibold">
                      {formatCurrency(sale.total)}
                    </span>
                    <span className="col-span-2 text-right capitalize">
                      <Badge
                        variant={
                          sale.paymentMethod === "cash"
                            ? "default"
                            : sale.paymentMethod === "card"
                            ? "secondary"
                            : "outline"
                        }
                        className="text-[9px] px-1 py-0"
                      >
                        {sale.paymentMethod}
                      </Badge>
                    </span>
                  </div>
                ))}

                {/* Pagination */}
                {customerSalesTotal > 50 && (
                  <div className="flex items-center justify-center gap-2 pt-3 pb-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={customerSalesPage <= 1 || customerSalesLoading}
                      onClick={() => {
                        if (customer) fetchCustomerSales(customer._id, customerSalesPage - 1)
                      }}
                      className="h-7 text-xs"
                    >
                      Previous
                    </Button>
                    <span className="text-[10px] text-muted-foreground px-2">
                      Page {customerSalesPage} of {Math.ceil(customerSalesTotal / 50)}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={customerSalesPage >= Math.ceil(customerSalesTotal / 50) || customerSalesLoading}
                      onClick={() => {
                        if (customer) fetchCustomerSales(customer._id, customerSalesPage + 1)
                      }}
                      className="h-7 text-xs"
                    >
                      Next
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Sale Detail Modal ── */}
      <Dialog open={saleDetailOpen} onOpenChange={(open) => {
        setSaleDetailOpen(open)
        if (!open) setSelectedSale(null)
      }}>
        <DialogContent className="sm:max-w-4xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Sale Details</DialogTitle>
            <DialogDescription>
              {selectedSale?.invoiceNumber || ""}
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto min-h-0 px-6 pb-4">
            {!selectedSale ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="size-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="space-y-6">
                {/* Header Info */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground mb-0.5">Invoice #</p>
                    <p className="text-sm font-semibold text-primary">{selectedSale.invoiceNumber}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground mb-0.5">Date</p>
                    <p className="text-sm">{formatDate(selectedSale.createdAt)}</p>
                    <p className="text-[10px] text-muted-foreground">{formatTime(selectedSale.createdAt)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground mb-0.5">Payment</p>
                    <Badge
                      variant={
                        selectedSale.paymentMethod === "cash"
                          ? "default"
                          : selectedSale.paymentMethod === "card"
                          ? "secondary"
                          : "outline"
                      }
                      className="text-[10px] capitalize"
                    >
                      {selectedSale.paymentMethod}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground mb-0.5">Status</p>
                    <Badge
                      variant={
                        selectedSale.paymentStatus === "paid"
                          ? "default"
                          : selectedSale.paymentStatus === "pending"
                          ? "secondary"
                          : "destructive"
                      }
                      className="text-[10px] capitalize"
                    >
                      {selectedSale.paymentStatus}
                    </Badge>
                  </div>
                </div>

                <Separator />

                {/* Customer & Sold By */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5">Customer</p>
                    {selectedSale.customerId && typeof selectedSale.customerId === "object" ? (
                      <div className="flex items-center gap-2">
                        <div className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <User className="size-3.5" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">{selectedSale.customerId.name}</p>
                          {selectedSale.customerId.phone && (
                            <p className="text-xs text-muted-foreground">{selectedSale.customerId.phone}</p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">Walk-in Customer</p>
                    )}
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5">Sold By</p>
                    {selectedSale.soldBy && typeof selectedSale.soldBy === "object" ? (
                      <p className="text-sm font-medium">{selectedSale.soldBy.name}</p>
                    ) : (
                      <p className="text-sm text-muted-foreground">—</p>
                    )}
                  </div>
                </div>

                <Separator />

                {/* Items */}
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                    Items ({selectedSale.items.length})
                  </p>
                  <div className="rounded-lg border divide-y">
                    {/* Header */}
                    <div className="hidden sm:grid grid-cols-12 gap-2 px-3 py-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground bg-muted/30">
                      <span className="col-span-4">Item</span>
                      <span className="col-span-2 text-right">Qty</span>
                      <span className="col-span-3 text-right">Unit Price</span>
                      <span className="col-span-3 text-right">Total</span>
                    </div>
                    {selectedSale.items.map((item, idx) => (
                      <div key={idx} className="grid grid-cols-2 sm:grid-cols-12 gap-2 px-3 py-2.5 text-xs items-center">
                        <span className="col-span-4 font-medium truncate">{item.drugName}</span>
                        <span className="col-span-2 text-right tabular-nums">{item.quantity}</span>
                        <span className="col-span-3 text-right tabular-nums text-muted-foreground">{formatCurrency(item.unitPrice)}</span>
                        <span className="col-span-3 text-right tabular-nums font-medium">{formatCurrency(item.totalPrice)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <Separator />

                {/* Totals */}
                <div className="space-y-1.5 text-sm max-w-xs ml-auto">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="tabular-nums font-medium">{formatCurrency(selectedSale.subtotal)}</span>
                  </div>
                  {selectedSale.discount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Discount</span>
                      <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
                        -{formatCurrency(selectedSale.discount)}
                      </span>
                    </div>
                  )}
                  {selectedSale.tax > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        {selectedSale.taxName || "Tax"}
                        {selectedSale.taxRate != null ? ` (${selectedSale.taxRate}%)` : ""}
                      </span>
                      <span className="tabular-nums">+{formatCurrency(selectedSale.tax)}</span>
                    </div>
                  )}
                  {selectedSale.loyaltyPointsUsed > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Loyalty Redeemed</span>
                      <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
                        -{selectedSale.loyaltyPointsUsed} pts
                      </span>
                    </div>
                  )}
                  <Separator />
                  <div className="flex justify-between text-base font-bold">
                    <span>Total</span>
                    <span className="tabular-nums">{formatCurrency(selectedSale.total)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => { setSaleDetailOpen(false); setSelectedSale(null) }}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Receipt / Invoice Modal ── */}
      <Dialog open={receiptOpen} onOpenChange={setReceiptOpen}>
        <DialogContent className="sm:max-w-md max-h-[90vh] flex flex-col">
          {receiptSale && (
            <>
              <DialogHeader className="text-center pb-0">
                <div className="flex items-center justify-center mb-1">
                  <div className="flex size-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400">
                    <Check className="size-5" />
                  </div>
                </div>
                <DialogTitle className="text-lg">Payment Successful</DialogTitle>
                <DialogDescription>
                  Invoice #{receiptSale.invoiceNumber}
                </DialogDescription>
              </DialogHeader>

              {/* Receipt Content */}
              <div className="flex-1 overflow-y-auto min-h-0 px-6 py-4 space-y-4">
                {/* Pharmacy Info */}
                <div className="text-center">
                  <p className="text-sm font-semibold">DrugRM Pharmacy</p>
                  <p className="text-[10px] text-muted-foreground">
                    {formatDate(receiptSale.createdAt)} at {formatTime(receiptSale.createdAt)}
                  </p>
                </div>

                <Separator />

                {/* Customer */}
                {receiptSale.customerId && typeof receiptSale.customerId === "object" && (
                  <div className="text-xs">
                    <span className="text-muted-foreground">Customer: </span>
                    <span className="font-medium">{receiptSale.customerId.name}</span>
                  </div>
                )}

                {/* Items */}
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Items
                  </p>
                  {receiptSale.items.map((item, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-2 text-xs">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate">{item.drugName}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {item.quantity} × {formatCurrency(item.unitPrice)}
                        </p>
                      </div>
                      <span className="tabular-nums font-medium shrink-0">
                        {formatCurrency(item.totalPrice)}
                      </span>
                    </div>
                  ))}
                </div>

                <Separator />

                {/* Totals */}
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="tabular-nums">{formatCurrency(receiptSale.subtotal)}</span>
                  </div>
                  {receiptSale.discount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Discount</span>
                      <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
                        -{formatCurrency(receiptSale.discount)}
                      </span>
                    </div>
                  )}
                  {receiptSale.tax > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        {receiptSale.taxName || "Tax"}
                        {receiptSale.taxRate != null ? ` (${receiptSale.taxRate}%)` : ""}
                      </span>
                      <span className="tabular-nums">+{formatCurrency(receiptSale.tax)}</span>
                    </div>
                  )}
                  <Separator />
                  <div className="flex justify-between text-sm font-semibold">
                    <span>Total</span>
                    <span className="tabular-nums">{formatCurrency(receiptSale.total)}</span>
                  </div>
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>Payment</span>
                    <span className="capitalize">{receiptSale.paymentMethod}</span>
                  </div>
                </div>

                {receiptSale.loyaltyPointsUsed > 0 && (
                  <div className="rounded-lg bg-emerald-50 px-3 py-2 text-center text-[10px] text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400">
                    {receiptSale.loyaltyPointsUsed} loyalty points redeemed
                  </div>
                )}
              </div>

              {/* Footer Buttons */}
              <DialogFooter className="gap-2 no-print">
                <Button variant="outline" onClick={handlePrint} className="flex-1">
                  <Printer className="mr-1.5 size-3.5" />
                  Print Receipt
                </Button>
                <Button onClick={() => setReceiptOpen(false)} className="flex-1">
                  New Sale
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
// ── POS-specific Allergies Modal ────────────────────────────────
function PosAllergiesModal({
  open,
  onClose,
  allergies,
  customerName,
}: {
  open: boolean
  onClose: () => void
  allergies?: string
  customerName: string
}) {
  const allergyList = allergies
    ? allergies.split(/[,;]/).map((a) => a.trim()).filter(Boolean)
    : []

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh]">
        <div className="flex flex-col">
          {/* Header */}
          <DialogHeader className="pb-0">
            <div className="flex items-center gap-4">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border bg-muted">
                <ShieldAlert className="size-7 text-muted-foreground" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-lg">Allergies &amp; Sensitivities</DialogTitle>
                <DialogDescription className="text-xs mt-0.5">
                  {customerName}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto min-h-0 px-6 py-4 space-y-5">
            {!allergies ? (
              /* ── No Allergies ── */
              <div className="flex flex-col items-center justify-center py-8">
                <div className="flex size-16 items-center justify-center rounded-full bg-muted mb-4">
                  <CheckCircle2 className="size-8 text-muted-foreground" />
                </div>
                <p className="text-base font-semibold text-foreground">
                  No Known Allergies
                </p>
                <p className="text-sm text-muted-foreground mt-1 text-center max-w-xs">
                  No allergies or sensitivities have been recorded for this customer.
                </p>
              </div>
            ) : (
              <>
                {/* Warning Banner */}
                <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-950/30">
                  <AlertTriangle className="size-5 shrink-0 mt-0.5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      Documented Allergies
                    </p>
                    <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                      {allergyList.length} allergen{allergyList.length !== 1 ? "s" : ""} recorded. Verify with customer before dispensing.
                    </p>
                  </div>
                </div>

                {/* Allergy Tags */}
                {allergyList.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2.5">
                      Allergens
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {allergyList.map((allergy, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground ring-1 ring-border"
                        >
                          <AlertCircle className="size-3" />
                          {allergy}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Full Details Card */}
                <div className="rounded-lg border bg-card">
                  <div className="flex items-center gap-1.5 px-4 py-2.5 border-b">
                    <StickyNote className="size-3.5 text-muted-foreground" />
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Full Details
                    </h4>
                  </div>
                  <div className="px-4 py-3">
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">{allergies}</p>
                  </div>
                </div>

                {/* Caution notice */}
                <div className="flex items-start gap-2.5 rounded-lg border border bg-muted/50 px-4 py-3">
                  <Activity className="size-4 shrink-0 mt-0.5 text-muted-foreground" />
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Always verify allergies with the customer before dispensing any medication. This information should be reviewed regularly and updated as needed.
                  </p>
                </div>
              </>
            )}
          </div>

          <DialogFooter className="border-t p-4">
            <Button variant="default" className="w-full" onClick={onClose}>
              <CheckCircle2 className="mr-2 size-4" />
              Got it
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Customer Info Modal ─────────────────────────────────────────
function CustomerInfoModal({
  open,
  onClose,
  customer,
  onEdit,
  onPurchaseHistory,
  onDeselect,
}: {
  open: boolean
  onClose: () => void
  customer: Customer
  onEdit: () => void
  onPurchaseHistory: () => void
  onDeselect: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh]">
        <div className="flex flex-col">
          {/* Header */}
          <DialogHeader className="pb-0">
            <div className="flex items-center gap-4">
              <div className="relative flex size-14 shrink-0 items-center justify-center rounded-xl border bg-muted text-lg font-semibold text-foreground">
                {customer.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                {customer.loyaltyPoints >= 100 && (
                  <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-muted-foreground text-[8px] text-background shadow-sm">
                    ★
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-lg truncate">{customer.name}</DialogTitle>
                <DialogDescription className="text-xs mt-0.5">
                  Customer since {customer.createdAt ? new Date(customer.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "—"}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto min-h-0 px-6 py-4 space-y-4">
            {/* Quick Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border px-3 py-2.5 text-center">
                <p className="text-lg font-semibold tabular-nums text-foreground">
                  {customer.loyaltyPoints ?? 0}
                </p>
                <p className="text-[10px] text-muted-foreground">Loyalty Points</p>
              </div>
              <div className="rounded-lg border px-3 py-2.5 text-center">
                <p className="text-lg font-semibold tabular-nums">
                  {customer.allergies ? (
                    <span className="text-muted-foreground">!</span>
                  ) : (
                    <span className="text-muted-foreground">✓</span>
                  )}
                </p>
                <p className="text-[10px] text-muted-foreground">Allergies</p>
              </div>
              <div className="rounded-lg border px-3 py-2.5 text-center">
                <p className="text-lg font-semibold tabular-nums">
                  {customer.notes ? (
                    <span className="text-muted-foreground">!</span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </p>
                <p className="text-[10px] text-muted-foreground">Notes</p>
              </div>
            </div>

            {/* Contact Info */}
            <div className="rounded-lg border">
              <div className="border-b bg-muted/30 px-4 py-2.5">
                <h4 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Contact Information
                </h4>
              </div>
              <div className="divide-y">
                <div className="flex items-center gap-3 px-4 py-2.5 text-xs">
                  <Phone className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className={customer.phone ? "" : "text-muted-foreground italic"}>
                    {customer.phone || "No phone number"}
                  </span>
                </div>
                <div className="flex items-center gap-3 px-4 py-2.5 text-xs">
                  <Mail className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className={customer.email ? "truncate" : "text-muted-foreground italic"}>
                    {customer.email || "No email address"}
                  </span>
                </div>
                <div className="flex items-center gap-3 px-4 py-2.5 text-xs">
                  <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className={customer.address ? "" : "text-muted-foreground italic"}>
                    {customer.address || "No address on file"}
                  </span>
                </div>
                <div className="flex items-center gap-3 px-4 py-2.5 text-xs">
                  <Calendar className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className={customer.dateOfBirth ? "" : "text-muted-foreground italic"}>
                    {customer.dateOfBirth ? new Date(customer.dateOfBirth).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "Date of birth not recorded"}
                  </span>
                </div>
              </div>
            </div>

            {/* Allergies Card */}
            {customer.allergies && (
              <div className="rounded-lg border">
                <div className="flex items-center gap-1.5 border-b bg-muted/30 px-4 py-2.5">
                  <AlertTriangle className="size-3.5 text-muted-foreground" />
                  <h4 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    Allergies
                  </h4>
                </div>
                <div className="px-4 py-2.5">
                  <p className="text-xs line-clamp-2">{customer.allergies}</p>
                </div>
              </div>
            )}

            {/* Notes Card */}
            {customer.notes && (
              <div className="rounded-lg border">
                <div className="flex items-center gap-1.5 border-b bg-muted/30 px-4 py-2.5">
                  <StickyNote className="size-3.5 text-muted-foreground" />
                  <h4 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    Notes
                  </h4>
                </div>
                <div className="px-4 py-2.5">
                  <p className="text-xs whitespace-pre-wrap line-clamp-3">{customer.notes}</p>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <DialogFooter className="border-t p-4">
            <div className="flex w-full gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => {
                  onClose()
                  setTimeout(onEdit, 100)
                }}
              >
                <Pencil className="mr-1.5 size-3.5" />
                Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => {
                  onClose()
                  setTimeout(onPurchaseHistory, 100)
                }}
              >
                <Receipt className="mr-1.5 size-3.5" />
                History
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="flex-1 text-muted-foreground hover:text-destructive"
                onClick={() => {
                  onClose()
                  setTimeout(onDeselect, 100)
                }}
              >
                <X className="mr-1.5 size-3.5" />
                Remove
              </Button>
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
