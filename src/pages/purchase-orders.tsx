import { useState, useEffect, useCallback, useRef } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Skeleton } from "@/components/ui/skeleton"
import { Separator } from "@/components/ui/separator"
import { api, type PurchaseOrder, type Supplier } from "@/lib/api"
import {
  Plus,
  Search,
  ShoppingCart,
  Truck,
  Clock,
  DollarSign,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Trash2,
  Package,
  Building2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  FileText,
  Sparkles,
  Ban,
  Send,
  CheckCheck,
  Timer,
  Pill,
  ArrowUp,
  ArrowDown,
} from "lucide-react"

// ── Drug form schema (same as inventory page) ───────────────────
const drugFormSchema = z.object({
  name: z
    .string()
    .min(1, "Drug name is required")
    .min(2, "Drug name must be at least 2 characters")
    .max(200, "Drug name must be at most 200 characters")
    .trim(),
  genericName: z.string().max(200).trim().optional().or(z.literal("")),
  category: z.string().max(100).trim().optional().or(z.literal("")),
  manufacturer: z.string().max(200).trim().optional().or(z.literal("")),
  dosageForm: z.string().max(100).trim().optional().or(z.literal("")),
  strength: z.string().max(100).trim().optional().or(z.literal("")),
  unit: z.string().max(50).trim().default("tablet"),
  purchasePrice: z.coerce.number().min(0, "Purchase price cannot be negative").default(0),
  sellingPrice: z.coerce.number().min(0, "Selling price cannot be negative"),
  stockQuantity: z.coerce.number().int().min(0, "Stock cannot be negative").default(0),
  minStockLevel: z.coerce.number().int().min(0, "Min stock cannot be negative").default(10),
  expiryDate: z.string().optional().or(z.literal("")),
})

type DrugFormValues = z.infer<typeof drugFormSchema>

// ── Helpers ─────────────────────────────────────────────────────
function formatDate(dateStr?: string) {
  if (!dateStr) return "—"
  return new Date(dateStr).toLocaleDateString("en-US", {
    year: "numeric", month: "short", day: "numeric",
  })
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD",
  }).format(amount)
}

function getStatusConfig(status: string) {
  const configs: Record<string, { label: string; className: string; icon: any }> = {
    draft: { label: "Draft", className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300", icon: FileText },
    pending: { label: "Pending", className: "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400", icon: Clock },
    approved: { label: "Approved", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400", icon: CheckCircle2 },
    ordered: { label: "Ordered", className: "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400", icon: Send },
    received: { label: "Received", className: "bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-400", icon: CheckCheck },
    cancelled: { label: "Cancelled", className: "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400", icon: XCircle },
  }
  return configs[status] || configs.draft
}

const STATUS_ACTIONS: Record<string, { next: string; label: string; icon: any; variant?: "default" | "destructive" | "outline" | "secondary" }[]> = {
  draft: [
    { next: "pending", label: "Submit", icon: Send },
  ],
  pending: [
    { next: "approved", label: "Approve", icon: CheckCircle2, variant: "default" },
    { next: "cancelled", label: "Cancel", icon: Ban, variant: "destructive" },
  ],
  approved: [
    { next: "ordered", label: "Mark Ordered", icon: Truck, variant: "secondary" },
    { next: "cancelled", label: "Cancel", icon: Ban, variant: "destructive" },
  ],
  ordered: [
    { next: "received", label: "Mark Received", icon: CheckCheck, variant: "default" },
  ],
}

// ── Dialog modes ────────────────────────────────────────────────
type DialogMode = "closed" | "view" | "create" | "auto-generate"

// ── Main Page ───────────────────────────────────────────────────
export function PurchaseOrdersPage() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const searchRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const [dialogMode, setDialogMode] = useState<DialogMode>("closed")
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null)

  const fetchOrders = useCallback(async (p: number, q: string, st: string) => {
    setLoading(true)
    setError(false)
    try {
      const res = await api.purchaseOrders.list({
        page: p, limit: 15,
        search: q || undefined,
        status: st !== "all" ? st : undefined,
      })
      setOrders(res.orders)
      setTotal(res.total)
      setTotalPages(res.totalPages)
      setPage(res.page)
    } catch (err) {
      console.error("Failed to fetch POs:", (err as Error).message)
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchOrders(page, search, statusFilter) }, [page, search, statusFilter, fetchOrders])

  const handleSearch = (value: string) => {
    setSearch(value)
    if (searchRef.current) clearTimeout(searchRef.current)
    searchRef.current = setTimeout(() => {
      setPage(1)
      fetchOrders(1, value, statusFilter)
    }, 300)
  }

  const openView = (order: PurchaseOrder) => {
    setSelectedOrder(order)
    setDialogMode("view")
  }

  const closeDialog = () => {
    setDialogMode("closed")
    setSelectedOrder(null)
  }

  const handleStatusAction = async (id: string, newStatus: string) => {
    try {
      const res = await api.purchaseOrders.updateStatus(id, newStatus)
      setOrders((prev) => prev.map((o) => o._id === id ? res.order : o))
      setSelectedOrder(res.order)
      toast.success(`Purchase order ${newStatus}`)
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await api.purchaseOrders.delete(id)
      setOrders((prev) => prev.filter((o) => o._id !== id))
      setTotal((t) => t - 1)
      closeDialog()
      toast.success("Purchase order deleted")
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-medium tracking-tight">Purchase Orders</h1>
          <p className="text-sm text-muted-foreground">
            Order stock from suppliers & auto-generate reorder requests
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => setDialogMode("auto-generate")}>
            <Sparkles className="size-4" />
            Auto-Generate
          </Button>
          <Button onClick={() => setDialogMode("create")}>
            <Plus className="size-4" />
            New PO
          </Button>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by PO number or supplier..."
            className="pl-7"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {["all", "draft", "pending", "approved", "ordered", "received", "cancelled"].map((s) => (
            <button
              key={s}
              onClick={() => { setStatusFilter(s); setPage(1) }}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                statusFilter === s
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {s === "all" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400">
          Failed to load purchase orders
        </div>
      )}

      {/* Orders List */}
      <Card>
        {loading ? (
          <div className="divide-y">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-9 shrink-0 rounded-lg" />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <Skeleton className="h-4 w-[160px]" />
                  <Skeleton className="h-3 w-[100px]" />
                </div>
                <Skeleton className="hidden sm:block h-4 w-[80px]" />
                <Skeleton className="hidden md:block h-5 w-24 rounded-full" />
                <Skeleton className="size-7 shrink-0 rounded" />
              </div>
            ))}
          </div>
        ) : orders.length === 0 ? (
          <CardContent>
            <div className="flex flex-col items-center justify-center py-12">
              <ShoppingCart className="mb-3 size-8 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">
                {search || statusFilter !== "all" ? "No orders match your filters" : "No purchase orders yet"}
              </p>
              {!search && statusFilter === "all" && (
                <div className="flex gap-2 mt-4">
                  <Button variant="outline" size="sm" onClick={() => setDialogMode("auto-generate")}>
                    <Sparkles className="mr-1.5 size-3.5" />
                    Auto-Generate from Stock
                  </Button>
                  <Button variant="default" size="sm" onClick={() => setDialogMode("create")}>
                    <Plus className="mr-1.5 size-3.5" />
                    Create Manual PO
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b text-left text-xs font-medium text-muted-foreground">
                    <th className="px-4 py-3 font-medium">PO Number</th>
                    <th className="px-4 py-3 font-medium hidden sm:table-cell">Supplier</th>
                    <th className="px-4 py-3 font-medium hidden md:table-cell">Items</th>
                    <th className="px-4 py-3 font-medium hidden md:table-cell">Total</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium hidden lg:table-cell">Created</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => {
                    const statusCfg = getStatusConfig(order.status)
                    const StatusIcon = statusCfg.icon
                    return (
                      <tr
                        key={order._id}
                        className="border-b last:border-0 hover:bg-muted/50 cursor-pointer transition-colors"
                        onClick={() => openView(order)}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                              <FileText className="size-4" />
                            </div>
                            <p className="text-sm font-mono font-medium">{order.poNumber}</p>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm hidden sm:table-cell truncate max-w-[140px]">
                          {order.supplierName}
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          <span className="text-sm tabular-nums">{order.items.length} item{order.items.length !== 1 ? "s" : ""}</span>
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          <span className="text-sm font-medium tabular-nums">{formatCurrency(order.total)}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusCfg.className}`}>
                            <StatusIcon className="size-3" />
                            {statusCfg.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground hidden lg:table-cell">
                          {formatDate(order.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost" size="icon" className="size-7"
                                  onClick={(e) => { e.stopPropagation(); openView(order) }}
                                >
                                  <Eye className="size-3.5" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>View details</TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t px-4 py-3">
                <p className="text-xs text-muted-foreground">
                  Showing {(page - 1) * 15 + 1}–{Math.min(page * 15, total)} of {total}
                </p>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="icon" className="size-8"
                    disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                    <ChevronLeft className="size-4" />
                  </Button>
                  {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                    const start = Math.max(1, page - 2)
                    const p = start + i
                    if (p > totalPages) return null
                    return (
                      <Button key={p} variant={p === page ? "default" : "outline"}
                        size="icon" className="size-8 text-xs" onClick={() => setPage(p)}>
                        {p}
                      </Button>
                    )
                  })}
                  <Button variant="outline" size="icon" className="size-8"
                    disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {/* ── View Dialog ────────────────────────────────────────── */}
      <Dialog open={dialogMode === "view" && !!selectedOrder} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh]">
          {selectedOrder && (
            <ViewPurchaseOrder
              order={selectedOrder}
              onStatusAction={handleStatusAction}
              onDelete={handleDelete}
              onClose={closeDialog}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* ── Create Dialog ──────────────────────────────────────── */}
      <CreatePurchaseOrderDialog
        open={dialogMode === "create"}
        onOpenChange={(open) => !open && setDialogMode("closed")}
        onCreated={(order) => {
          setOrders((prev) => [order, ...prev])
          setTotal((t) => t + 1)
          setDialogMode("closed")
        }}
      />

      {/* ── Auto-Generate Dialog ───────────────────────────────── */}
      <AutoGenerateDialog
        open={dialogMode === "auto-generate"}
        onOpenChange={(open) => !open && setDialogMode("closed")}
        onGenerated={() => {
          setDialogMode("closed")
          fetchOrders(1, search, statusFilter)
        }}
      />
    </div>
  )
}

// ── View Purchase Order ─────────────────────────────────────────
function ViewPurchaseOrder({
  order, onStatusAction, onDelete, onClose,
}: {
  order: PurchaseOrder
  onStatusAction: (id: string, status: string) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onClose: () => void
}) {
  const statusCfg = getStatusConfig(order.status)
  const StatusIcon = statusCfg.icon
  const actions = STATUS_ACTIONS[order.status] || []
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const doAction = async (nextStatus: string) => {
    setActionLoading(nextStatus)
    await onStatusAction(order._id, nextStatus)
    setActionLoading(null)
  }

  const doDelete = async () => {
    setActionLoading("delete")
    await onDelete(order._id)
    setActionLoading(null)
  }

  return (
    <div className="flex flex-col">
      <DialogHeader className="pb-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border bg-primary/10">
              <FileText className="size-6 text-primary" />
            </div>
            <div>
              <DialogTitle className="text-lg font-mono">{order.poNumber}</DialogTitle>
              <div className="flex items-center gap-2 mt-0.5">
                <Building2 className="size-3 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">{order.supplierName}</p>
              </div>
            </div>
          </div>
          <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${statusCfg.className}`}>
            <StatusIcon className="size-3.5" />
            {statusCfg.label}
          </span>
        </div>
      </DialogHeader>

      <div className="flex-1 overflow-y-auto min-h-0 px-6 py-4 space-y-5">
        {/* Summary */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border bg-card px-2 py-2.5 text-center">
            <p className="text-lg font-semibold tabular-nums">{order.items.length}</p>
            <p className="text-xs text-muted-foreground">Items</p>
          </div>
          <div className="rounded-lg border bg-card px-2 py-2.5 text-center">
            <p className="text-lg font-semibold tabular-nums">{formatCurrency(order.total)}</p>
            <p className="text-xs text-muted-foreground">Total</p>
          </div>
          <div className="rounded-lg border bg-card px-2 py-2.5 text-center">
            <p className="text-sm font-semibold tabular-nums">
              {order.autoGenerated ? "Yes" : "No"}
            </p>
            <p className="text-xs text-muted-foreground">Auto-Generated</p>
          </div>
        </div>

        {/* Timeline */}
        {(order.orderedDate || order.receivedDate) && (
          <div className="rounded-lg border bg-card">
            <div className="px-4 py-2.5 border-b">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Timeline</h4>
            </div>
            <div className="divide-y">
              <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <Timer className="size-4 shrink-0 text-muted-foreground" />
                <span>Created: {formatDate(order.createdAt)}</span>
              </div>
              {order.orderedDate && (
                <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <Send className="size-4 shrink-0 text-blue-500" />
                  <span>Ordered: {formatDate(order.orderedDate)}</span>
                </div>
              )}
              {order.receivedDate && (
                <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <CheckCheck className="size-4 shrink-0 text-green-500" />
                  <span>Received: {formatDate(order.receivedDate)}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Items */}
        <div className="rounded-lg border bg-card">
          <div className="px-4 py-2.5 border-b flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Items</h4>
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
              {order.items.length} items
            </Badge>
          </div>
          <div className="divide-y">
            {order.items.map((item, idx) => (
              <div key={idx} className="px-4 py-2.5">
                <div className="flex items-center justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{item.drugName}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.quantity} × {formatCurrency(item.unitPrice)}
                      {order.status === "received" && (
                        <span className="ml-2 text-green-600">(Received: {item.quantityReceived})</span>
                      )}
                    </p>
                  </div>
                  <p className="text-sm font-medium tabular-nums shrink-0 ml-3">{formatCurrency(item.totalPrice)}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="border-t px-4 py-2.5 flex items-center justify-between">
            <span className="text-sm font-medium">Total</span>
            <span className="text-sm font-semibold tabular-nums">{formatCurrency(order.total)}</span>
          </div>
        </div>

        {order.notes && (
          <div className="rounded-lg border bg-card">
            <div className="px-4 py-2.5 border-b">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Notes</h4>
            </div>
            <div className="px-4 py-2.5 text-sm">{order.notes}</div>
          </div>
        )}
      </div>

      {/* Footer */}
      <DialogFooter className="gap-2 border-t p-4">
        {deleteConfirm ? (
          <div className="space-y-2 w-full">
            <p className="text-sm text-destructive flex items-center gap-1.5">
              <AlertTriangle className="size-4 shrink-0" />
              Delete {order.poNumber}? This cannot be undone.
            </p>
            <div className="flex gap-2">
              <Button variant="destructive" size="sm" className="flex-1"
                disabled={!!actionLoading} onClick={doDelete}>
                {actionLoading === "delete" ? <><Loader2 className="mr-2 size-4 animate-spin" />Deleting...</> : <><Trash2 className="mr-1.5 size-3.5" />Delete</>}
              </Button>
              <Button variant="outline" size="sm" className="flex-1"
                onClick={() => setDeleteConfirm(false)} disabled={!!actionLoading}>Cancel</Button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2 w-full">
            {actions.map((action) => (
              <Button
                key={action.next}
                variant={action.variant || "outline"}
                size="sm"
                className="flex-1"
                disabled={!!actionLoading}
                onClick={() => doAction(action.next)}
              >
                {actionLoading === action.next ? (
                  <><Loader2 className="mr-1.5 size-3.5 animate-spin" />{action.label}...</>
                ) : (
                  <><action.icon className="mr-1.5 size-3.5" />{action.label}</>
                )}
              </Button>
            ))}
            {order.status === "draft" && (
              <Button variant="outline" size="sm" className="flex-1" onClick={() => setDeleteConfirm(true)}>
                <Trash2 className="mr-1.5 size-3.5 text-destructive" />Delete
              </Button>
            )}
          </div>
        )}
      </DialogFooter>
    </div>
  )
}

// ── Create Purchase Order Dialog ────────────────────────────────
function CreatePurchaseOrderDialog({
  open, onOpenChange, onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (order: PurchaseOrder) => void
}) {
  const [suppliers, setSuppliers] = useState<Array<{ _id: string; name: string }>>([])
  const [selectedSupplierId, setSelectedSupplierId] = useState("")
  const [items, setItems] = useState<Array<{ drugId: string; drugName: string; quantity: number; unitPrice: number }>>([])
  const [notes, setNotes] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [loadingSuppliers, setLoadingSuppliers] = useState(false)
  const [showDrugModal, setShowDrugModal] = useState(false)

  // Fetch suppliers on open
  useEffect(() => {
    if (open) {
      setLoadingSuppliers(true)
      api.suppliers.all()
        .then((res) => setSuppliers(res.suppliers))
        .catch((err) => toast.error("Failed to load suppliers"))
        .finally(() => setLoadingSuppliers(false))
    } else {
      setSelectedSupplierId("")
      setItems([])
      setNotes("")
    }
  }, [open])

  const addMultipleItems = (drugs: Array<{ drugId: string; drugName: string; quantity: number; unitPrice: number }>) => {
    setItems((prev) => {
      const existing = new Set(prev.map((i) => i.drugId))
      const newItems = drugs.filter((d) => !existing.has(d.drugId))
      return [...prev, ...newItems]
    })
  }

  const removeItem = (drugId: string) => {
    setItems((prev) => prev.filter((i) => i.drugId !== drugId))
  }

  const updateItem = (drugId: string, field: string, value: number) => {
    setItems((prev) => prev.map((i) => {
      if (i.drugId !== drugId) return i
      const updated = { ...i, [field]: value }
      return updated
    }))
  }

  const handleSubmit = async () => {
    if (!selectedSupplierId) { toast.error("Please select a supplier"); return }
    if (items.length === 0) { toast.error("Please add at least one item"); return }
    setSubmitting(true)
    try {
      const res = await api.purchaseOrders.create({
        supplierId: selectedSupplierId,
        items,
        notes: notes || undefined,
      })
      onCreated(res.order)
      toast.success("Purchase order created")
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Create Purchase Order</DialogTitle>
          <DialogDescription>Create a new order to restock inventory from a supplier.</DialogDescription>
        </DialogHeader>

        <div className="overflow-y-auto px-6 py-4 space-y-4 max-h-[60vh]">
          {/* Supplier Selection */}
          <div className="space-y-2">
            <Label>Supplier <span className="text-destructive">*</span></Label>
            {loadingSuppliers ? (
              <Skeleton className="h-9 w-full" />
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {suppliers.map((s) => (
                  <button
                    key={s._id}
                    onClick={() => setSelectedSupplierId(s._id)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                      selectedSupplierId === s._id
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
                {suppliers.length === 0 && (
                  <p className="text-xs text-muted-foreground">No suppliers found. Add one first.</p>
                )}
              </div>
            )}
          </div>

          <Separator />

          {/* Add Drugs — open separate modal */}
          <div className="space-y-2">
            <Label>Drugs <span className="text-destructive">*</span></Label>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => setShowDrugModal(true)}
            >
              <Plus className="mr-2 size-4" />
              {items.length === 0 ? "Add Drugs to Order" : `Manage Items (${items.length})`}
            </Button>
          </div>

          {/* Items List */}
          {items.length > 0 && (
            <div className="rounded-lg border">
              <div className="px-3 py-2 border-b text-xs font-medium text-muted-foreground">Items</div>
              <div className="divide-y">
                {items.map((item) => (
                  <div key={item.drugId} className="flex items-center gap-2 px-3 py-2">
                    <p className="text-sm flex-1 min-w-0 truncate">{item.drugName}</p>
                    <Input
                      type="number" min="1"
                      className="w-16 h-7 text-xs"
                      value={item.quantity}
                      onChange={(e) => updateItem(item.drugId, "quantity", parseInt(e.target.value) || 1)}
                    />
                    <Input
                      type="number" min="0" step="0.01"
                      className="w-20 h-7 text-xs"
                      value={item.unitPrice}
                      onChange={(e) => updateItem(item.drugId, "unitPrice", parseFloat(e.target.value) || 0)}
                    />
                    <p className="text-xs font-medium tabular-nums w-16 text-right">
                      {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(item.unitPrice * item.quantity)}
                    </p>
                    <button onClick={() => removeItem(item.drugId)} className="shrink-0 text-muted-foreground hover:text-destructive transition-colors">
                      <XCircle className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="border-t px-3 py-2 flex justify-between text-sm font-medium">
                <span>Subtotal</span>
                <span className="tabular-nums">{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(subtotal)}</span>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="po-notes">Notes (optional)</Label>
            <Textarea id="po-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Order instructions..." rows={2} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={submitting || !selectedSupplierId || items.length === 0}>
            {submitting ? <><Loader2 className="mr-2 size-4 animate-spin" />Creating...</> : "Create PO"}
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* ── Add Drugs Modal (wider, separate) ───────────────── */}
      <AddDrugsModal
        open={showDrugModal}
        onOpenChange={setShowDrugModal}
        existingItemIds={new Set(items.map((i) => i.drugId))}
        onDrugsAdded={(drugs) => {
          addMultipleItems(drugs)
          setShowDrugModal(false)
        }}
      />
    </Dialog>
  )
}

// ── Add Drugs Modal (wider, with search + add new drug) ─────────
type DrugTab = "search" | "add"

function AddDrugsModal({
  open,
  onOpenChange,
  existingItemIds,
  onDrugsAdded,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  existingItemIds: Set<string>
  onDrugsAdded: (drugs: Array<{ drugId: string; drugName: string; quantity: number; unitPrice: number }>) => void
}) {
  const [activeTab, setActiveTab] = useState<DrugTab>("search")

  useEffect(() => {
    if (open) setActiveTab("search")
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh]">
        <DialogHeader className="pb-0">
          <div className="flex items-center gap-4">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border bg-primary/10">
              <Pill className="size-7 text-primary" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-lg">Add Drugs to Purchase Order</DialogTitle>
              <DialogDescription className="mt-0.5">
                Search existing drugs or add a new one to inventory.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Tabs */}
        <div className="flex gap-1.5 px-6 pt-3 pb-2 border-b">
          <button
            onClick={() => setActiveTab("search")}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              activeTab === "search"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            <Search className="inline size-3.5 mr-1.5 -mt-0.5" />
            Search Drugs
          </button>
          <button
            onClick={() => setActiveTab("add")}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              activeTab === "add"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            <Plus className="inline size-3.5 mr-1.5 -mt-0.5" />
            Add New Drug
          </button>
        </div>

        <div className="flex-1 overflow-y-auto min-h-0 px-6 py-4 max-h-[55vh]">
          {activeTab === "search" ? (
            <SearchDrugsTab
              key={String(open)}
              existingItemIds={existingItemIds}
              onDrugsAdded={(drugs) => {
                onDrugsAdded(drugs)
                onOpenChange(false)
              }}
            />
          ) : (
            <AddDrugTab
              onCreated={(drug) => {
                onDrugsAdded([{ drugId: drug._id, drugName: drug.name, quantity: 1, unitPrice: drug.purchasePrice }])
                onOpenChange(false)
              }}
              onCancel={() => setActiveTab("search")}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}// ── Search Drugs Tab (multi-select with quantity) ───────────────
function SearchDrugsTab({
  existingItemIds,
  onDrugsAdded,
}: {
  existingItemIds: Set<string>
  onDrugsAdded: (drugs: Array<{ drugId: string; drugName: string; quantity: number; unitPrice: number }>) => void
}) {
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<Array<{ _id: string; name: string; purchasePrice: number; sellingPrice: number; stockQuantity: number; unit: string }>>([])
  const [searching, setSearching] = useState(false)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [categories, setCategories] = useState<string[]>([])
  const [selectedCategory, setSelectedCategory] = useState("all")
  const [sortBy, setSortBy] = useState("name")
  const [sortOrder, setSortOrder] = useState("asc")
  const [selected, setSelected] = useState<Map<string, { drugId: string; drugName: string; quantity: number; unitPrice: number }>>(new Map())
  const abortRef = useRef<AbortController | null>(null)

  const fetchDrugs = useCallback(async (q: string, p: number, cat: string, sb: string, so: string) => {
    if (abortRef.current) abortRef.current.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setSearching(true)
    try {
      const res = await api.inventory.list({
        search: q.trim() || undefined,
        category: cat !== "all" ? cat : undefined,
        sortBy: sb,
        sortOrder: so,
        limit: 10,
        page: p,
      })
      if (controller.signal.aborted) return
      setResults(res.drugs.map((d) => ({
        _id: d._id,
        name: d.name,
        purchasePrice: d.purchasePrice,
        sellingPrice: d.sellingPrice,
        stockQuantity: d.stockQuantity,
        unit: d.unit,
      })))
      setTotalPages(res.totalPages)
      setPage(res.page)
    } catch {
      if (controller.signal.aborted) return
    }
    setSearching(false)
  }, [])

  // Load categories on mount
  useEffect(() => {
    api.inventory.categories()
      .then((res) => setCategories(res.categories.sort()))
      .catch(() => {})
  }, [])

  // Load all drugs on mount
  useEffect(() => {
    fetchDrugs("", 1, "all", "name", "asc")
  }, [fetchDrugs])

  // ── Instant search ──────────────────────────────────
  const handleSearchChange = (value: string) => {
    setQuery(value)
    fetchDrugs(value, 1, selectedCategory, sortBy, sortOrder)
  }

  // ── Category filter ─────────────────────────────────
  const handleCategoryChange = (cat: string) => {
    setSelectedCategory(cat)
    fetchDrugs(query, 1, cat, sortBy, sortOrder)
  }

  // ── Sort toggle ─────────────────────────────────────
  const handleSortChange = (field: string) => {
    if (sortBy === field) {
      const newOrder = sortOrder === "asc" ? "desc" : "asc"
      setSortOrder(newOrder)
      fetchDrugs(query, 1, selectedCategory, field, newOrder)
    } else {
      const defaultOrder = field === "name" ? "asc" : "desc"
      setSortBy(field)
      setSortOrder(defaultOrder)
      fetchDrugs(query, 1, selectedCategory, field, defaultOrder)
    }
  }

  // ── Pagination ──────────────────────────────────────
  const handlePageChange = (p: number) => {
    setPage(p)
    fetchDrugs(query, p, selectedCategory, sortBy, sortOrder)
  }

  // ── Multi-select ────────────────────────────────────
  const toggleDrug = (drug: typeof results[number]) => {
    setSelected((prev) => {
      const next = new Map(prev)
      if (next.has(drug._id)) {
        next.delete(drug._id)
      } else {
        next.set(drug._id, { drugId: drug._id, drugName: drug.name, quantity: 1, unitPrice: drug.purchasePrice })
      }
      return next
    })
  }

  const updateQuantity = (drugId: string, quantity: number) => {
    setSelected((prev) => {
      const next = new Map(prev)
      const existing = next.get(drugId)
      if (existing) {
        next.set(drugId, { ...existing, quantity: Math.max(1, quantity) })
      }
      return next
    })
  }

  const clearSelection = () => setSelected(new Map())

  const sortOptions = [
    { field: "name", label: "Name" },
    { field: "stockQuantity", label: "Stock" },
    { field: "purchasePrice", label: "Price" },
  ]

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by drug name, generic name, or manufacturer..."
          className="pl-9"
          value={query}
          onChange={(e) => handleSearchChange(e.target.value)}
          autoFocus
        />
      </div>

      {/* Category + Sort toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => handleCategoryChange("all")}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
              selectedCategory === "all"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            All
          </button>
          {categories.slice(0, 8).map((cat) => (
            <button
              key={cat}
              onClick={() => handleCategoryChange(cat)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                selectedCategory === cat
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {cat}
            </button>
          ))}
          {categories.length > 8 && (
            <span className="text-[11px] text-muted-foreground self-center">+{categories.length - 8}</span>
          )}
        </div>

        <div className="flex-1" />

        <div className="flex items-center gap-1">
          <span className="text-[11px] text-muted-foreground mr-1">Sort:</span>
          {sortOptions.map((opt) => {
            const active = sortBy === opt.field
            const SortIcon = active && sortOrder === "asc" ? ArrowUp : active && sortOrder === "desc" ? ArrowDown : ArrowDown
            return (
              <button
                key={opt.field}
                onClick={() => handleSortChange(opt.field)}
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted/80"
                }`}
              >
                {opt.label}
                <SortIcon className={`size-3 ${active ? "opacity-100" : "opacity-40"}`} />
              </button>
            )
          })}
        </div>
      </div>

      {/* Results */}
      {searching && results.length === 0 ? (
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-lg border">
              <div className="p-3 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : results.length === 0 && selected.size === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 text-center">
          <div className="flex size-14 items-center justify-center rounded-xl border bg-muted/30 mb-4">
            <Pill className="size-7 text-muted-foreground/40" />
          </div>
          <p className="text-sm font-medium">
            {query.trim() ? <>No results for <span className="font-semibold text-foreground">"{query}"</span></> : "No drugs found in inventory"}
          </p>
          <p className="text-xs text-muted-foreground/70 mt-1 max-w-[260px]">
            {query.trim() ? (
              <>Try a different search term or switch to the <span className="font-medium">Add New Drug</span> tab above.</>
            ) : (
              <>Your inventory is empty. Switch to the <span className="font-medium">Add New Drug</span> tab to add one.</>
            )}
          </p>
        </div>
      ) : (
        <>
          {/* Selected count bar */}
          {selected.size > 0 && (
            <div className="flex items-center justify-between rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
              <span className="text-xs font-medium">
                {selected.size} drug{selected.size !== 1 ? "s" : ""} selected
              </span>
              <button
                onClick={clearSelection}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Clear all
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {results.map((drug) => {
              const alreadyAdded = existingItemIds.has(drug._id)
              const isSelected = selected.has(drug._id)
              const sel = selected.get(drug._id)
              return (
                <div
                  key={drug._id}
                  className={`group relative rounded-lg border text-left transition-all ${
                    alreadyAdded
                      ? "border-muted/60 bg-muted/20 opacity-60"
                      : isSelected
                        ? "border-primary/50 bg-primary/[0.03] shadow-sm"
                        : "hover:border-primary/40 hover:bg-primary/[0.03] hover:shadow-sm"
                  }`}
                >
                  {!alreadyAdded ? (
                    <button
                      type="button"
                      onClick={() => toggleDrug(drug)}
                      className="w-full text-left"
                    >
                      <div className="p-4 pb-2">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 flex items-start gap-2">
                            <div className={`mt-0.5 size-4 shrink-0 rounded border flex items-center justify-center transition-colors ${
                              isSelected
                                ? "bg-primary border-primary"
                                : "border-muted-foreground/30 group-hover:border-muted-foreground/60"
                            }`}>
                              {isSelected && <CheckCircle2 className="size-3 text-primary-foreground" />}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium truncate group-hover:text-primary transition-colors">{drug.name}</p>
                              <p className="text-xs text-muted-foreground mt-1">
                                Stock: <span className={`tabular-nums font-medium ${drug.stockQuantity <= 0 ? "text-destructive" : drug.stockQuantity <= 10 ? "text-amber-600" : ""}`}>{drug.stockQuantity}</span> {drug.unit}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-sm font-semibold tabular-nums">{formatCurrency(drug.purchasePrice)}</p>
                            <p className="text-[10px] text-muted-foreground">ea</p>
                          </div>
                        </div>
                      </div>
                    </button>
                  ) : (
                    <div className="p-4 pb-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">{drug.name}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Stock: <span className="tabular-nums font-medium">{drug.stockQuantity}</span> {drug.unit}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-semibold tabular-nums">{formatCurrency(drug.purchasePrice)}</p>
                          <p className="text-[10px] text-muted-foreground">ea</p>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="px-4 pb-4">
                    <div className="pt-3 border-t border-dashed">
                      {alreadyAdded ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                          <CheckCircle2 className="size-3.5 text-emerald-500" />
                          Already in order
                        </span>
                      ) : isSelected ? (
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1.5">
                            <Label className="text-[11px] text-muted-foreground shrink-0">Qty:</Label>
                            <Input
                              type="number"
                              min={1}
                              className="w-16 h-7 text-xs"
                              value={sel?.quantity || 1}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => updateQuantity(drug._id, parseInt(e.target.value) || 1)}
                            />
                          </div>
                          <span className="text-[11px] text-muted-foreground ml-auto">
                            = {formatCurrency((sel?.quantity || 1) * drug.purchasePrice)}
                          </span>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary group-hover:text-primary/80 transition-colors">
                          <Plus className="size-3.5" />
                          Select to add
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-1 pt-4">
              <Button variant="outline" size="icon" className="size-8"
                disabled={page <= 1} onClick={() => handlePageChange(page - 1)}>
                <ChevronLeft className="size-4" />
              </Button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                const start = Math.max(1, page - 2)
                const p = start + i
                if (p > totalPages) return null
                return (
                  <Button key={p} variant={p === page ? "default" : "outline"}
                    size="icon" className="size-8 text-xs" onClick={() => handlePageChange(p)}>
                    {p}
                  </Button>
                )
              })}
              <Button variant="outline" size="icon" className="size-8"
                disabled={page >= totalPages} onClick={() => handlePageChange(page + 1)}>
                <ChevronRight className="size-4" />
              </Button>
            </div>
          )}

          {/* Add Selected footer */}
          {selected.size > 0 && (
            <div className="sticky bottom-0 -mx-6 -mb-4 mt-4 border-t bg-background px-6 py-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {selected.size} drug{selected.size !== 1 ? "s" : ""} · Total: {formatCurrency(
                    Array.from(selected.values()).reduce((s, d) => s + d.quantity * d.unitPrice, 0)
                  )}
                </span>
                <Button onClick={() => onDrugsAdded(Array.from(selected.values()))}>
                  <Plus className="mr-1.5 size-4" />
                  Add to Order
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ── Add New Drug Tab ────────────────────────────────────────────
function AddDrugTab({
  onCreated,
}: {
  onCreated: (drug: { _id: string; name: string; purchasePrice: number }) => void
}) {
  const form = useForm<DrugFormValues>({
    resolver: zodResolver(drugFormSchema),
    defaultValues: {
      name: "", genericName: "", category: "", manufacturer: "",
      dosageForm: "", strength: "", unit: "tablet",
      purchasePrice: 0, sellingPrice: 0,
      stockQuantity: 0, minStockLevel: 10, expiryDate: "",
    },
  })

  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (data: DrugFormValues) => {
    setSubmitting(true)
    try {
      const res = await api.inventory.create(data)
      toast.success(`${res.drug.name} added to inventory`)
      onCreated({ _id: res.drug._id, name: res.drug.name, purchasePrice: res.drug.purchasePrice })
    } catch (err) {
      form.setError("root", { message: (err as Error).message })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-primary/10 bg-primary/[0.02] px-4 py-3">
        <p className="text-xs text-muted-foreground leading-relaxed">
          Add a new drug to your inventory. Once created, it will be immediately added to this purchase order.
        </p>
      </div>
      <DrugForm
        form={form}
        submitting={submitting}
        onSubmit={handleSubmit}
        onCancel={() => {}}
      />
    </div>
  )
}

// ── Drug Form (reusable, matching inventory page style) ─────────
function DrugForm({
  form,
  submitting,
  onSubmit,
  onCancel,
}: {
  form: ReturnType<typeof useForm<DrugFormValues>>
  submitting: boolean
  onSubmit: (data: DrugFormValues) => Promise<void>
  onCancel: () => void
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = form

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="drug-name">
          Drug name <span className="text-destructive">*</span>
        </Label>
        <Input id="drug-name" {...register("name")} placeholder="e.g. Amoxicillin" autoFocus />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="drug-generic">Generic name</Label>
          <Input id="drug-generic" {...register("genericName")} placeholder="e.g. Amoxicillin trihydrate" />
          {errors.genericName && <p className="text-xs text-destructive">{errors.genericName.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="drug-category">Category</Label>
          <Input id="drug-category" {...register("category")} placeholder="e.g. Antibiotic" />
          {errors.category && <p className="text-xs text-destructive">{errors.category.message}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="drug-manufacturer">Manufacturer</Label>
          <Input id="drug-manufacturer" {...register("manufacturer")} placeholder="e.g. Pfizer" />
          {errors.manufacturer && <p className="text-xs text-destructive">{errors.manufacturer.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="drug-dosage">Dosage form</Label>
          <Input id="drug-dosage" {...register("dosageForm")} placeholder="e.g. Capsule, Syrup" />
          {errors.dosageForm && <p className="text-xs text-destructive">{errors.dosageForm.message}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="drug-strength">Strength</Label>
          <Input id="drug-strength" {...register("strength")} placeholder="e.g. 500mg" />
          {errors.strength && <p className="text-xs text-destructive">{errors.strength.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="drug-unit">Unit</Label>
          <Input id="drug-unit" {...register("unit")} placeholder="tablet" />
          {errors.unit && <p className="text-xs text-destructive">{errors.unit.message}</p>}
        </div>
      </div>

      <div className="border-t" />

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="drug-purchase-price">Purchase price ($)</Label>
          <Input id="drug-purchase-price" {...register("purchasePrice")} type="number" step="0.01" min="0" placeholder="0.00" />
          {errors.purchasePrice && <p className="text-xs text-destructive">{errors.purchasePrice.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="drug-selling-price">Selling price ($) <span className="text-destructive">*</span></Label>
          <Input id="drug-selling-price" {...register("sellingPrice")} type="number" step="0.01" min="0" placeholder="0.00" />
          {errors.sellingPrice && <p className="text-xs text-destructive">{errors.sellingPrice.message}</p>}
        </div>
      </div>

      <div className="border-t" />

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="drug-stock">Stock quantity</Label>
          <Input id="drug-stock" {...register("stockQuantity")} type="number" min="0" placeholder="0" />
          {errors.stockQuantity && <p className="text-xs text-destructive">{errors.stockQuantity.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="drug-min-stock">Min stock level</Label>
          <Input id="drug-min-stock" {...register("minStockLevel")} type="number" min="0" placeholder="10" />
          {errors.minStockLevel && <p className="text-xs text-destructive">{errors.minStockLevel.message}</p>}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="drug-expiry">Expiry date</Label>
        <Input id="drug-expiry" {...register("expiryDate")} type="date" />
        {errors.expiryDate && <p className="text-xs text-destructive">{errors.expiryDate.message}</p>}
      </div>

      {errors.root && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400">
          {errors.root.message}
        </div>
      )}

      <div className="flex justify-end gap-3 pt-4 border-t">
        <Button variant="outline" type="button" onClick={onCancel} disabled={submitting}>Cancel</Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? (
            <><Loader2 className="mr-2 size-4 animate-spin" />Adding Drug...</>
          ) : (
            <><Plus className="mr-1.5 size-4" />Add Drug to Inventory</>
          )}
        </Button>
      </div>
    </form>
  )
}

// ── Auto-Generate Dialog ─────────────────────────────────────────
function AutoGenerateDialog({
  open, onOpenChange, onGenerated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onGenerated: () => void
}) {
  const [suggestions, setSuggestions] = useState<Array<{
    drugId: string
    drugName: string
    currentStock: number
    minStockLevel: number
    suggestedQuantity: number
    supplierId: string | null
    supplierName: string
    unitPrice: number
    totalPrice: number
  }> | null>(null)
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [selectedItems, setSelectedItems] = useState<Set<number>>(new Set())
  const [notes, setNotes] = useState("")

  useEffect(() => {
    if (open) {
      setLoading(true)
      setSuggestions(null)
      setSelectedItems(new Set())
      setNotes("")
      api.purchaseOrders.autoGenerate()
        .then((res) => {
          setSuggestions(res.suggestions)
          // Auto-select all items that have a supplier
          const autoSelect = new Set<number>()
          res.suggestions.forEach((s, idx) => {
            if (s.supplierId) autoSelect.add(idx)
          })
          setSelectedItems(autoSelect)
        })
        .catch((err) => toast.error((err as Error).message))
        .finally(() => setLoading(false))
    }
  }, [open])

  const toggleItem = (idx: number) => {
    setSelectedItems((prev) => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx)
      else next.add(idx)
      return next
    })
  }

  const handleGenerate = async () => {
    const selected = Array.from(selectedItems).map((idx) => suggestions![idx])
    if (selected.length === 0) { toast.error("Select at least one item"); return }
    setGenerating(true)
    try {
      await api.purchaseOrders.createFromSuggestions(
        selected.map((s) => ({
          drugId: s.drugId,
          drugName: s.drugName,
          suggestedQuantity: s.suggestedQuantity,
          unitPrice: s.unitPrice,
          supplierId: s.supplierId,
          supplierName: s.supplierName,
        })),
        notes || undefined,
      )
      toast.success(`Created ${selected.length} purchase order${selected.length !== 1 ? "s" : ""}`)
      onGenerated()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setGenerating(false)
    }
  }

  const estimatedTotal = suggestions
    ? Array.from(selectedItems).reduce((s, idx) => s + (suggestions[idx]?.totalPrice || 0), 0)
    : 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <Sparkles className="size-5 text-primary" />
            <div>
              <DialogTitle>Auto-Generate Purchase Orders</DialogTitle>
              <DialogDescription>
                Analyse low-stock items and create POs with the best supplier pricing
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 min-h-0 space-y-4 max-h-[55vh]">
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : suggestions === null ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <AlertTriangle className="mb-3 size-8 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">Failed to analyse stock levels</p>
            </div>
          ) : suggestions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <CheckCircle2 className="mb-3 size-8 text-emerald-500/60" />
              <p className="text-sm font-medium">All stock levels are healthy</p>
              <p className="text-xs text-muted-foreground mt-1">No items need reordering right now</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {suggestions.length} item{suggestions.length !== 1 ? "s" : ""} below minimum stock
                </p>
                <Badge variant="outline" className="text-xs">
                  Est. {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(estimatedTotal)}
                </Badge>
              </div>

              <div className="space-y-2">
                {suggestions.map((s, idx) => {
                  const selected = selectedItems.has(idx)
                  const hasSupplier = !!s.supplierId
                  return (
                    <div
                      key={idx}
                      className={`rounded-lg border p-3 transition-colors ${
                        selected ? "border-primary/50 bg-primary/5" : ""
                      } ${!hasSupplier ? "opacity-60" : "cursor-pointer hover:bg-muted/50"}`}
                      onClick={() => hasSupplier && toggleItem(idx)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {hasSupplier && (
                            <div className={`size-4 shrink-0 rounded border flex items-center justify-center transition-colors ${
                              selected ? "bg-primary border-primary" : "border-muted-foreground/30"
                            }`}>
                              {selected && <CheckCircle2 className="size-3 text-primary-foreground" />}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{s.drugName}</p>
                            <p className="text-xs text-muted-foreground">
                              Stock: <span className="text-amber-600 font-medium tabular-nums">{s.currentStock}</span>
                              {" / "}Min: {s.minStockLevel}
                              {" → "}Order: <span className="font-medium tabular-nums">{s.suggestedQuantity}</span>
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0 ml-3">
                          <p className="text-sm font-medium tabular-nums">
                            {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(s.totalPrice)}
                          </p>
                          <p className="text-xs text-muted-foreground truncate max-w-[120px]">
                            {s.supplierName}
                          </p>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="space-y-2">
                <Label htmlFor="auto-notes">Notes (optional)</Label>
                <Textarea id="auto-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add notes to all generated POs..." rows={2} />
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={generating}>Cancel</Button>
          {suggestions && suggestions.length > 0 && (
            <Button onClick={handleGenerate} disabled={generating || selectedItems.size === 0}>
              {generating ? (
                <><Loader2 className="mr-2 size-4 animate-spin" />Generating...</>
              ) : (
                <><Sparkles className="mr-1.5 size-4" />Generate {selectedItems.size} PO{selectedItems.size !== 1 ? "s" : ""}</>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
