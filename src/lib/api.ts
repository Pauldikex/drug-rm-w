import axios from "axios"

const client = axios.create({
  baseURL: "http://localhost:9090/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
})

// Normalize axios errors so callers get the server's message (not "Request failed with status code 401")
client.interceptors.response.use(
  (r) => r,
  (error) => {
    const msg =
      axios.isAxiosError(error) && error.response?.data?.message
        ? error.response.data.message
        : error.message
    return Promise.reject(new Error(msg))
  },
)

interface AuthResponse {
  message?: string
  user: { id: string; email: string; name: string; role: string }
}

interface MessageResponse {
  message: string
}

// ── Customer types ──────────────────────────────────────────────
export interface Customer {
  _id: string
  name: string
  phone?: string
  email?: string
  address?: string
  dateOfBirth?: string
  allergies?: string
  notes?: string
  loyaltyPoints: number
  createdBy?: string
  createdAt: string
  updatedAt: string
}

interface CustomerListResponse {
  customers: Customer[]
  total: number
  page: number
  totalPages: number
}

interface CustomerResponse {
  message?: string
  customer: Customer
}

interface PointsResponse {
  message?: string
  customer: Customer
}

interface PrescriptionItem {
  drugId: { _id: string; name: string; sellingPrice?: number }
  drugName: string
  dosage: string
  quantity: number
  frequency?: string
  duration?: string
  instructions?: string
}

interface Prescription {
  _id: string
  customerId: string | { _id: string; name: string; phone?: string }
  doctorName: string
  diagnosis?: string
  notes?: string
  status: "active" | "completed" | "expired"
  issuedDate: string
  expiryDate?: string
  items: PrescriptionItem[]
  createdAt: string
  updatedAt?: string
}

interface PrescriptionListResponse {
  prescriptions: Prescription[]
  total: number
  page: number
  totalPages: number
}

interface PrescriptionSingleResponse {
  prescription: Prescription
}

interface PrescriptionResponse {
  message: string
  prescription: Prescription
}

interface PrescriptionCreateInput {
  customer_id: string
  doctor_name: string
  diagnosis?: string
  notes?: string
  items: Array<{
    drugId: string
    drugName: string
    dosage: string
    quantity: number
    frequency?: string
    duration?: string
    instructions?: string
  }>
  expiry_date?: string
}

interface PrescriptionUpdateInput {
  doctorName?: string
  diagnosis?: string
  notes?: string
  status?: "active" | "completed" | "expired"
  items?: Array<{
    drugId: string
    drugName: string
    dosage: string
    quantity: number
    frequency?: string
    duration?: string
    instructions?: string
  }>
  expiryDate?: string
}

// ── Download helper ─────────────────────────────────────────────
export async function downloadCsv(url: string, filename: string) {
  const response = await client.get(url, { responseType: "blob" })
  const blob = new Blob([response.data], { type: "text/csv" })
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(link.href)
}

// ── Points History types ────────────────────────────────────────
export interface PointsHistoryEntry {
  _id: string
  action: "points_added" | "points_deducted"
  points: number
  reason: string
  newBalance: number
  createdAt: string
}

// ── Drug types ─────────────────────────────────────────────────
export interface Drug {
  _id: string
  name: string
  genericName?: string
  category?: string
  manufacturer?: string
  dosageForm?: string
  strength?: string
  unit: string
  purchasePrice: number
  sellingPrice: number
  stockQuantity: number
  minStockLevel: number
  expiryDate?: string
  isActive: boolean
  isTaxExempt: boolean
  createdBy?: string
  createdAt: string
  updatedAt: string
}

interface DrugListResponse {
  drugs: Drug[]
  total: number
  page: number
  totalPages: number
}

interface DrugResponse {
  message?: string
  drug: Drug
}

interface CategoriesResponse {
  categories: string[]
}

// ── Alerts types ────────────────────────────────────────────────
export interface InventoryAlert {
  _id: string
  name: string
  stockQuantity?: number
  minStockLevel?: number
  expiryDate?: string
  unit?: string
}

interface AlertsResponse {
  lowStock: { drugs: InventoryAlert[]; total: number }
  expiring: { drugs: InventoryAlert[]; total: number }
}

interface DashboardStats {
  totalDrugs: number
  lowStockCount: number
  expiringCount: number
  categoriesCount: number
}

export interface TaxConfig {
  _id: string
  name: string
  rate: number
  active: boolean
}

// ── Report types ────────────────────────────────────────────────
export interface SalesReportResponse {
  reports: Array<{
    period: string
    totalSales: number
    transactionCount: number
    cashTotal: number
    cardTotal: number
    insuranceTotal: number
    avgTransaction: number
  }>
  summary: {
    totalSales: number
    totalTransactions: number
    avgTransaction: number
  }
  period: string
  dateFrom: string
  dateTo: string
}

export interface TopDrug {
  rank: number
  drugId: string
  drugName: string
  totalQuantity: number
  totalRevenue: number
  saleCount: number
  percentage: number
}

export interface TopDrugsResponse {
  topDrugs: TopDrug[]
  totalRevenue: number
  dateFrom: string
  dateTo: string
}

export interface RevenueTrend {
  period: string
  revenue: number
  transactions: number
  discounts: number
  taxes: number
}

export interface ProfitEntry {
  period: string
  totalRevenue: number
  totalCost: number
  grossProfit: number
  margin: number
  transactionCount: number
}

export interface ProfitByDrugEntry {
  rank: number
  drugId: string
  drugName: string
  totalQuantity: number
  totalRevenue: number
  totalCost: number
  grossProfit: number
  margin: number
  saleCount: number
  percentageOfProfit: number
}

export interface ProfitByDrugResponse {
  drugs: ProfitByDrugEntry[]
  summary: {
    totalRevenue: number
    totalCost: number
    totalProfit: number
    overallMargin: number
  }
  dateFrom: string
  dateTo: string
}

export interface ProfitResponse {
  profitData: ProfitEntry[]
  summary: {
    totalRevenue: number
    totalCost: number
    grossProfit: number
    overallMargin: number
    totalTransactions: number
  }
  period: string
  dateFrom: string
  dateTo: string
}

export interface RevenueResponse {
  trend: RevenueTrend[]
  summary: {
    totalRevenue: number
    totalTransactions: number
    totalDiscounts: number
    totalTaxes: number
    averageRevenue: number
    growthRate: number
  }
  granularity: string
  dateFrom: string
  dateTo: string
}

export interface PrescriptionCount {
  active: number
  expiringSoon: number
  total: number
}

// ── Supplier types ──────────────────────────────────────────────
export interface SuppliedDrug {
  drugId: string
  drugName: string
  price: number
  isPreferred: boolean
  minOrderQuantity: number
}

export interface Supplier {
  _id: string
  name: string
  contactPerson?: string
  email?: string
  phone?: string
  address?: string
  leadTimeDays: number
  notes?: string
  suppliedDrugs: SuppliedDrug[]
  isActive: boolean
  createdBy?: string
  createdAt: string
  updatedAt: string
}

interface SupplierListResponse {
  suppliers: Supplier[]
  total: number
  page: number
  totalPages: number
}

interface SupplierResponse {
  message?: string
  supplier: Supplier
}

interface AllSuppliersResponse {
  suppliers: Array<{ _id: string; name: string; phone?: string; email?: string; leadTimeDays: number }>
}

interface PriceComparisonResponse {
  drug: { _id: string; name: string; sellingPrice: number }
  suppliers: Array<{
    supplierId: string
    supplierName: string
    phone?: string
    email?: string
    leadTimeDays: number
    price: number
    isPreferred: boolean
    minOrderQuantity: number
  }>
}

// ── Purchase Order types ────────────────────────────────────────
export interface POItem {
  drugId: string
  drugName: string
  quantity: number
  unitPrice: number
  totalPrice: number
  quantityReceived: number
}

export interface PurchaseOrder {
  _id: string
  poNumber: string
  supplierId: { _id: string; name: string; phone?: string; email?: string } | string
  supplierName: string
  items: POItem[]
  subtotal: number
  tax: number
  total: number
  status: "draft" | "pending" | "approved" | "ordered" | "received" | "cancelled"
  notes?: string
  autoGenerated: boolean
  orderedDate?: string
  receivedDate?: string
  createdBy?: { _id: string; name: string } | string
  createdAt: string
  updatedAt: string
}

interface POListResponse {
  orders: PurchaseOrder[]
  total: number
  page: number
  totalPages: number
}

interface POResponse {
  message?: string
  order: PurchaseOrder
}

interface AutoGenerateResponse {
  suggestions: Array<{
    drugId: string
    drugName: string
    currentStock: number
    minStockLevel: number
    suggestedQuantity: number
    supplierId: string | null
    supplierName: string
    unitPrice: number
    totalPrice: number
  }>
  totalItems: number
  estimatedTotal: number
  message: string
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      client.post<AuthResponse>("/auth/login", { email, password }).then((r) => r.data),

    register: (email: string, password: string, name: string) =>
      client.post<AuthResponse>("/auth/register", { email, password, name }).then((r) => r.data),

    logout: () =>
      client.post<MessageResponse>("/auth/logout").then((r) => r.data),

    me: () =>
      client.get<AuthResponse>("/auth/me").then((r) => r.data),
  },

  customers: {
    list: (params?: { page?: number; limit?: number; search?: string }) =>
      client.get<CustomerListResponse>("/customers", { params }).then((r) => r.data),

    get: (id: string) =>
      client.get<CustomerResponse>(`/customers/${id}`).then((r) => r.data),

    create: (data: Partial<Customer>) =>
      client.post<CustomerResponse>("/customers", data).then((r) => r.data),

    update: (id: string, data: Partial<Customer>) =>
      client.put<CustomerResponse>(`/customers/${id}`, data).then((r) => r.data),

    delete: (id: string) =>
      client.delete<MessageResponse>(`/customers/${id}`).then((r) => r.data),

    prescriptions: (id: string) =>
      client.get<{ prescriptions: Prescription[] }>(`/customers/${id}/prescriptions`).then((r) => r.data),

    adjustPoints: (id: string, points: number, reason?: string) =>
      client.patch<PointsResponse>(`/customers/${id}/points`, { points, reason }).then((r) => r.data),

    pointsHistory: (id: string) =>
      client.get<{ history: PointsHistoryEntry[] }>(`/customers/${id}/points-history`).then((r) => r.data),

    exportCsv: (search?: string) =>
      downloadCsv(`/customers/export${search ? `?search=${encodeURIComponent(search)}` : ""}`, `customers-${Date.now()}.csv`),
  },

  inventory: {
    list: (params?: { page?: number; limit?: number; search?: string; category?: string; sortBy?: string; sortOrder?: string }) =>
      client.get<DrugListResponse>("/inventory", { params }).then((r) => r.data),

    get: (id: string) =>
      client.get<DrugResponse>(`/inventory/${id}`).then((r) => r.data),

    create: (data: Partial<Drug>) =>
      client.post<DrugResponse>("/inventory", data).then((r) => r.data),

    update: (id: string, data: Partial<Drug>) =>
      client.put<DrugResponse>(`/inventory/${id}`, data).then((r) => r.data),

    delete: (id: string) =>
      client.delete<MessageResponse>(`/inventory/${id}`).then((r) => r.data),

    categories: () =>
      client.get<CategoriesResponse>("/inventory/categories").then((r) => r.data),

    lowStock: () =>
      client.get<{ drugs: Drug[]; total: number }>("/inventory/low-stock").then((r) => r.data),

    expiring: () =>
      client.get<{ drugs: Drug[]; total: number }>("/inventory/expiring").then((r) => r.data),

    exportCsv: (search?: string, category?: string) => {
      const params = new URLSearchParams()
      if (search) params.set("search", search)
      if (category) params.set("category", category)
      const qs = params.toString()
      return downloadCsv(`/inventory/export${qs ? `?${qs}` : ""}`, `inventory-${Date.now()}.csv`)
    },

    alerts: () =>
      client.get<AlertsResponse>("/inventory/alerts").then((r) => r.data),

    dashboard: () =>
      client.get<DashboardStats>("/inventory/dashboard").then((r) => r.data),

    valuation: () =>
      client.get<{
        totalCostValue: number
        totalRetailValue: number
        potentialProfit: number
        totalItems: number
        drugCount: number
      }>("/inventory/valuation").then((r) => r.data),
  },

  taxes: {
    list: () =>
      client.get<{ taxes: TaxConfig[] }>("/taxes").then((r) => r.data),

    create: (data: { name: string; rate: number; active?: boolean }) =>
      client.post<{ message: string; tax: TaxConfig }>("/taxes", data).then((r) => r.data),

    update: (id: string, data: { name?: string; rate?: number; active?: boolean }) =>
      client.put<{ message: string; tax: TaxConfig }>(`/taxes/${id}`, data).then((r) => r.data),

    delete: (id: string) =>
      client.delete<{ message: string }>(`/taxes/${id}`).then((r) => r.data),
  },

  sales: {
    list: (params?: {
      page?: number
      limit?: number
      search?: string
      customer_id?: string
      date_from?: string
      date_to?: string
      payment_method?: string
      payment_status?: string
    }) =>
      client.get<{ sales: Sale[]; total: number; page: number; totalPages: number }>("/sales", { params }).then((r) => r.data),

    get: (id: string) =>
      client.get<{ sale: Sale }>(`/sales/${id}`).then((r) => r.data),

    create: (data: {
      items: Array<{ drugId: string; quantity: number }>
      payment_method: "cash" | "card" | "insurance"
      customer_id?: string
      discount?: number
      tax?: number
      tax_name?: string
      tax_rate?: number
      loyalty_points_redeemed?: number
      payment_status?: string
    }) =>
      client.post<{ message: string; sale: Sale }>("/sales", data).then((r) => r.data),

    today: () =>
      client.get<{ total_sales: number; transaction_count: number }>("/sales/today").then((r) => r.data),

    dailySummary: () =>
      client.get<{
        total_sales: number
        transaction_count: number
        cash_total: number
        card_total: number
        insurance_total: number
        average_transaction: number
      }>("/sales/daily-summary").then((r) => r.data),

    reports: (params?: { period?: string; date_from?: string; date_to?: string }) =>
      client.get<SalesReportResponse>("/sales/reports", { params }).then((r) => r.data),

    topDrugs: (params?: { limit?: number; date_from?: string; date_to?: string }) =>
      client.get<TopDrugsResponse>("/sales/top-drugs", { params }).then((r) => r.data),

    revenue: (params?: { granularity?: string; date_from?: string; date_to?: string }) =>
      client.get<RevenueResponse>("/sales/revenue", { params }).then((r) => r.data),

    profit: (params?: { period?: string; date_from?: string; date_to?: string }) =>
      client.get<ProfitResponse>("/sales/profit", { params }).then((r) => r.data),

    profitByDrug: (params?: { limit?: number; date_from?: string; date_to?: string }) =>
      client.get<ProfitByDrugResponse>("/sales/profit-by-drug", { params }).then((r) => r.data),

    recent: () =>
      client.get<{
        sales: Array<{
          _id: string
          invoiceNumber: string
          total: number
          paymentMethod: string
          paymentStatus: string
          customerName: string
          soldByName?: string
          itemCount: number
          createdAt: string
        }>
      }>("/sales/recent").then((r) => r.data),

    profitToday: () =>
      client.get<{
        totalRevenue: number
        totalCost: number
        grossProfit: number
        overallMargin: number
        transactionCount: number
        cashTotal: number
        cardTotal: number
        insuranceTotal: number
      }>("/sales/profit/today").then((r) => r.data),
  },

  suppliers: {
    list: (params?: { page?: number; limit?: number; search?: string }) =>
      client.get<SupplierListResponse>("/suppliers", { params }).then((r) => r.data),

    all: () =>
      client.get<AllSuppliersResponse>("/suppliers/all").then((r) => r.data),

    get: (id: string) =>
      client.get<SupplierResponse>(`/suppliers/${id}`).then((r) => r.data),

    create: (data: Partial<Supplier>) =>
      client.post<SupplierResponse>("/suppliers", data).then((r) => r.data),

    update: (id: string, data: Partial<Supplier>) =>
      client.put<SupplierResponse>(`/suppliers/${id}`, data).then((r) => r.data),

    delete: (id: string) =>
      client.delete<{ message: string }>(`/suppliers/${id}`).then((r) => r.data),

    priceComparison: (drugId: string) =>
      client.get<PriceComparisonResponse>(`/suppliers/price-comparison/${drugId}`).then((r) => r.data),
  },

  purchaseOrders: {
    list: (params?: { page?: number; limit?: number; status?: string; search?: string }) =>
      client.get<POListResponse>("/purchase-orders", { params }).then((r) => r.data),

    get: (id: string) =>
      client.get<POResponse>(`/purchase-orders/${id}`).then((r) => r.data),

    create: (data: { supplierId: string; items: Array<{ drugId: string; drugName: string; quantity: number; unitPrice: number }>; notes?: string; tax?: number }) =>
      client.post<POResponse>("/purchase-orders", data).then((r) => r.data),

    updateStatus: (id: string, status: string, notes?: string) =>
      client.put<{ message: string; order: PurchaseOrder }>(`/purchase-orders/${id}/status`, { status, notes }).then((r) => r.data),

    update: (id: string, data: { items?: Array<{ drugId: string; drugName: string; quantity: number; unitPrice: number }>; notes?: string; tax?: number }) =>
      client.put<{ message: string; order: PurchaseOrder }>(`/purchase-orders/${id}`, data).then((r) => r.data),

    delete: (id: string) =>
      client.delete<{ message: string }>(`/purchase-orders/${id}`).then((r) => r.data),

    autoGenerate: () =>
      client.get<AutoGenerateResponse>("/purchase-orders/auto-generate").then((r) => r.data),

    summary: () =>
      client.get<{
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
      }>("/purchase-orders/summary").then((r) => r.data),

    createFromSuggestions: (suggestions: Array<{
      drugId: string
      drugName: string
      suggestedQuantity: number
      unitPrice: number
      supplierId: string | null
      supplierName: string
    }>, notes?: string) =>
      client.post<{ message: string; orders: PurchaseOrder[] }>("/purchase-orders/create-from-suggestions", { suggestions, notes }).then((r) => r.data),
  },

  prescriptions: {
    list: (params?: { page?: number; limit?: number; status?: string; search?: string }) =>
      client.get<PrescriptionListResponse>("/prescriptions", { params }).then((r) => r.data),

    get: (id: string) =>
      client.get<PrescriptionSingleResponse>(`/prescriptions/${id}`).then((r) => r.data),

    create: (data: Partial<PrescriptionCreateInput>) =>
      client.post<PrescriptionResponse>("/prescriptions", data).then((r) => r.data),

    update: (id: string, data: Partial<PrescriptionUpdateInput>) =>
      client.put<PrescriptionResponse>(`/prescriptions/${id}`, data).then((r) => r.data),

    activeCount: () =>
      client.get<PrescriptionCount>("/prescriptions/active-count").then((r) => r.data),
  },
}

// ── Sale types ─────────────────────────────────────────────────
export interface SaleItem {
  drugId: string
  drugName: string
  quantity: number
  unitPrice: number
  totalPrice: number
}

export interface Sale {
  _id: string
  invoiceNumber: string
  customerId?: { _id: string; name: string; phone?: string } | string
  prescriptionId?: string
  subtotal: number
  discount: number
  tax: number
  taxName?: string
  taxRate?: number
  total: number
  paymentMethod: "cash" | "card" | "insurance"
  paymentStatus: "paid" | "pending" | "refunded"
  loyaltyPointsUsed: number
  items: SaleItem[]
  soldBy?: { _id: string; name: string } | string
  createdAt: string
}
