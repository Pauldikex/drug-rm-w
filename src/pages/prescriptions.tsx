import { useState, useEffect, useCallback, useRef } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { api, type Prescription, type Customer, type Drug } from "@/lib/api"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Plus,
  Search,
  FileText,
  Pill,
  User,
  Calendar,
  Clock,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Stethoscope,
  ClipboardList,
  Trash2,
  PlusCircle,
} from "lucide-react"

// ── Helpers ─────────────────────────────────────────────────────
function formatDate(dateStr?: string) {
  if (!dateStr) return "—"
  return new Date(dateStr).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

function getCustomerName(rx: Prescription): string {
  if (typeof rx.customerId === "object" && rx.customerId !== null) {
    return (rx.customerId as { name: string }).name || "Unknown"
  }
  return "Unknown"
}

function getCustomerId(rx: Prescription): string {
  if (typeof rx.customerId === "object" && rx.customerId !== null) {
    return (rx.customerId as { _id: string })._id || String(rx.customerId)
  }
  return String(rx.customerId)
}

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400",
  completed: "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400",
  expired: "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400",
}

const STATUS_ICONS: Record<string, typeof CheckCircle2> = {
  active: CheckCircle2,
  completed: Clock,
  expired: XCircle,
}

function getDaysUntilExpiry(expiryDate?: string): number | null {
  if (!expiryDate) return null
  const now = new Date()
  const expiry = new Date(expiryDate)
  return Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
}

function parseDurationToDays(duration: string): number | null {
  if (!duration.trim()) return null
  const match = duration.match(/(\d+)/)
  if (!match) return null
  const num = parseInt(match[1])
  if (num <= 0) return null
  const lower = duration.toLowerCase()
  if (lower.includes("month")) return num * 30
  if (lower.includes("week")) return num * 7
  return num
}

// ── Item form values type ──────────────────────────────────────
interface ItemFormValues {
  drugId: string
  drugName: string
  dosage: string
  quantity: number
  frequency?: string
  duration?: string
  instructions?: string
}

// ── Dialog mode ──────────────────────────────────────────────────
type DialogMode = "closed" | "create" | "view" | "edit"

// ── Main Page ───────────────────────────────────────────────────
export function PrescriptionsPage() {
  // Data
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("")
  const searchRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Loading / error
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  // Expiry alerts
  const [expiringCount, setExpiringCount] = useState(0)

  // Dialog state
  const [dialogMode, setDialogMode] = useState<DialogMode>("closed")
  const [selectedPrescription, setSelectedPrescription] = useState<Prescription | null>(null)

  // ── Fetch expiring count ───────────────────────────────────────
  useEffect(() => {
    api.prescriptions.list({ status: "active", limit: 100 })
      .then((allRes) => {
        const expiring = allRes.prescriptions.filter((rx) => {
          const days = getDaysUntilExpiry(rx.expiryDate)
          return days !== null && days >= 0 && days <= 7
        }).length
        setExpiringCount(expiring)
      })
      .catch(() => {})
  }, [])

  // ── Fetch prescriptions ────────────────────────────────────────
  const fetchPrescriptions = useCallback(async (p: number, q: string, status: string) => {
    setLoading(true)
    setError(false)
    try {
      const res = await api.prescriptions.list({
        page: p,
        limit: 15,
        search: q || undefined,
        status: status || undefined,
      })
      setPrescriptions(res.prescriptions)
      setTotal(res.total)
      setTotalPages(res.totalPages)
      setPage(res.page)
    } catch (err) {
      console.error("Failed to fetch prescriptions:", (err as Error).message)
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchPrescriptions(page, search, statusFilter)
  }, [page, search, statusFilter, fetchPrescriptions])

  // Debounced search
  const handleSearch = (value: string) => {
    setSearch(value)
    if (searchRef.current) clearTimeout(searchRef.current)
    searchRef.current = setTimeout(() => {
      setPage(1)
      fetchPrescriptions(1, value, statusFilter)
    }, 300)
  }

  // ── Dialog handlers ────────────────────────────────────────────
  const openCreate = () => {
    setSelectedPrescription(null)
    setDialogMode("create")
  }

  const openView = (rx: Prescription) => {
    setSelectedPrescription(rx)
    setDialogMode("view")
  }

  const openEdit = () => {
    if (!selectedPrescription) return
    setDialogMode("edit")
  }

  const closeDialog = () => {
    setDialogMode("closed")
    setSelectedPrescription(null)
  }

  // ── Callback after create/update ───────────────────────────────
  const handleCreated = (rx: Prescription) => {
    setPrescriptions((prev) => [rx, ...prev])
    setTotal((t) => t + 1)
    setTotalPages((prev) => Math.ceil((total + 1) / 15))
    closeDialog()
  }

  const handleUpdated = (rx: Prescription) => {
    setPrescriptions((prev) => prev.map((p) => (p._id === rx._id ? rx : p)))
    setSelectedPrescription(rx)
    setDialogMode("view")
  }

  // ── Render ─────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-medium tracking-tight">Prescriptions</h1>
          <p className="text-sm text-muted-foreground">
            Manage patient prescriptions and dosage tracking
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4" />
          New Prescription
        </Button>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { key: "", label: "All" },
            { key: "active", label: "Active" },
            { key: "completed", label: "Completed" },
            { key: "expired", label: "Expired" },
          ] as const
        ).map(({ key, label }) => (
          <button
            key={key}
            onClick={() => {
              setStatusFilter(key)
              setPage(1)
            }}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              statusFilter === key
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Expiry Alert Banner */}
      {expiringCount > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
          <AlertTriangle className="size-4 shrink-0" />
          <span>
            <strong>{expiringCount}</strong> active prescription{expiringCount !== 1 ? "s are" : " is"} expiring within 7 days
          </span>
        </div>
      )}

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by doctor or diagnosis..."
          className="pl-7"
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
        />
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400">
          Something went wrong
        </div>
      )}

      {/* Prescription List */}
      <Card>
        {loading ? (
          <div className="divide-y">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-8 shrink-0 rounded-full" />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <Skeleton className="h-4 w-[160px]" />
                  <Skeleton className="h-3 w-[100px]" />
                </div>
                <Skeleton className="hidden sm:block h-4 w-[120px]" />
                <Skeleton className="hidden md:block h-4 w-12" />
                <Skeleton className="h-5 w-24 rounded-full" />
                <Skeleton className="size-7 shrink-0 rounded" />
              </div>
            ))}
          </div>
        ) : prescriptions.length === 0 ? (
          <CardContent>
            <div className="flex flex-col items-center justify-center py-12">
              <FileText className="mb-3 size-8 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">
                {search || statusFilter
                  ? "No prescriptions match your filters"
                  : "Start by creating your first prescription"}
              </p>
              {!search && !statusFilter && (
                <Button variant="outline" size="sm" className="mt-4" onClick={openCreate}>
                  <Plus className="mr-1.5 size-3.5" />
                  New Prescription
                </Button>
              )}
            </div>
          </CardContent>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b text-left text-xs font-medium text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium hidden sm:table-cell">Doctor</th>
                    <th className="px-4 py-3 font-medium hidden md:table-cell">Items</th>
                    <th className="px-4 py-3 font-medium hidden lg:table-cell">Issued</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {prescriptions.map((rx) => {
                    const StatusIcon = STATUS_ICONS[rx.status] || Clock
                    const expiringSoon =
                      rx.status === "active" &&
                      getDaysUntilExpiry(rx.expiryDate) !== null &&
                      getDaysUntilExpiry(rx.expiryDate)! <= 7
                    const expiredRx =
                      rx.status === "active" &&
                      getDaysUntilExpiry(rx.expiryDate) !== null &&
                      getDaysUntilExpiry(rx.expiryDate)! <= 0

                    return (
                      <tr
                        key={rx._id}
                        className="border-b last:border-0 hover:bg-muted/50 cursor-pointer transition-colors"
                        onClick={() => openView(rx)}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                              {getCustomerName(rx)
                                .split(" ")
                                .map((n) => n[0])
                                .join("")
                                .toUpperCase()
                                .slice(0, 2)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate">
                                {getCustomerName(rx)}
                              </p>
                              {rx.diagnosis && (
                                <p className="text-xs text-muted-foreground truncate">
                                  {rx.diagnosis}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground hidden sm:table-cell">
                          <div className="flex items-center gap-1.5">
                            <Stethoscope className="size-3.5 shrink-0" />
                            <span className="truncate">{rx.doctorName}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground hidden md:table-cell">
                          <span className="tabular-nums">{rx.items.length}</span>{" "}
                          <span className="text-xs">item{rx.items.length !== 1 ? "s" : ""}</span>
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground hidden lg:table-cell">
                          {formatDate(rx.issuedDate)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                                STATUS_COLORS[rx.status] || ""
                              }`}
                            >
                              <StatusIcon className="size-3" />
                              {rx.status}
                            </span>
                            {expiringSoon && !expiredRx && (
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <span className="inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
                                      <AlertTriangle className="size-3" />
                                    </span>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    Expiring in {getDaysUntilExpiry(rx.expiryDate)} day
                                    {getDaysUntilExpiry(rx.expiryDate)! !== 1 ? "s" : ""}
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            )}
                            {expiredRx && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-400">
                                <XCircle className="size-3" />
                                Expired
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-7"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      openView(rx)
                                    }}
                                  >
                                    <Eye className="size-3.5" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>View details</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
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
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                  {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                    const start = Math.max(1, page - 2)
                    const p = start + i
                    if (p > totalPages) return null
                    return (
                      <Button
                        key={p}
                        variant={p === page ? "default" : "outline"}
                        size="icon"
                        className="size-8 text-xs"
                        onClick={() => setPage(p)}
                      >
                        {p}
                      </Button>
                    )
                  })}
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {/* ── Create Modal ──────────────────────────────────────── */}
      <Dialog
        open={dialogMode === "create"}
        onOpenChange={(open) => !open && closeDialog()}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-3xl max-h-[90vh]">
          <CreatePrescriptionForm
            onSuccess={handleCreated}
            onCancel={closeDialog}
          />
        </DialogContent>
      </Dialog>

      {/* ── View Modal ────────────────────────────────────────── */}
      <Dialog
        open={dialogMode === "view" && selectedPrescription !== null}
        onOpenChange={(open) => !open && closeDialog()}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-2xl max-h-[90vh]">
          {selectedPrescription && (
            <ViewPrescription
              prescription={selectedPrescription}
              onEdit={openEdit}
              onClose={closeDialog}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* ── Edit Modal ────────────────────────────────────────── */}
      <Dialog
        open={dialogMode === "edit" && selectedPrescription !== null}
        onOpenChange={(open) => !open && closeDialog()}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-3xl max-h-[90vh]">
          {selectedPrescription && (
            <EditPrescriptionForm
              prescription={selectedPrescription}
              onSuccess={handleUpdated}
              onCancel={() => setDialogMode("view")}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ── Create Prescription Form ────────────────────────────────────
function CreatePrescriptionForm({
  onSuccess,
  onCancel,
}: {
  onSuccess: (prescription: Prescription) => void
  onCancel: () => void
}) {
  const [allDrugs, setAllDrugs] = useState<Drug[]>([])
  const [allDrugsLoading, setAllDrugsLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Customer selection
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customersLoading, setCustomersLoading] = useState(false)
  const [customerSelected, setCustomerSelected] = useState<Customer | null>(null)
  const [customerModalOpen, setCustomerModalOpen] = useState(false)

  // Items
  const [items, setItems] = useState<ItemFormValues[]>([])
  const [itemErrors, setItemErrors] = useState<Record<number, string>>({})

  // Add Drug modal state
  const [addDrugModalOpen, setAddDrugModalOpen] = useState(false)

  // Form fields
  const [doctorName, setDoctorName] = useState("")
  const [diagnosis, setDiagnosis] = useState("")
  const [notes, setNotes] = useState("")
  const [expiryDate, setExpiryDate] = useState("")

  // Fetch customers and drugs on mount
  useEffect(() => {
    setCustomersLoading(true)
    api.customers.list({ limit: 50 })
      .then((res) => setCustomers(res.customers))
      .catch(() => {})
      .finally(() => setCustomersLoading(false))
  }, [])

  useEffect(() => {
    setAllDrugsLoading(true)
    api.inventory.list({ limit: 100 })
      .then((res) => setAllDrugs(res.drugs))
      .catch(() => {})
      .finally(() => setAllDrugsLoading(false))
  }, [])

  const handleAddDrug = (item: ItemFormValues) => {
    // Auto-set expiry date from duration
    if (item.duration) {
      const days = parseDurationToDays(item.duration)
      if (days !== null) {
        const expiry = new Date()
        expiry.setDate(expiry.getDate() + days)
        setExpiryDate(expiry.toISOString().split("T")[0])
      }
    }
    // Validate quantity against stock
    const drug = allDrugs.find((d) => d._id === item.drugId)
    if (drug && item.quantity > drug.stockQuantity) {
      setItemErrors((prev) => ({ ...prev, [items.length]: `Only ${drug.stockQuantity} in stock` }))
      return
    }
    setItemErrors((prev) => {
      const next = { ...prev }
      delete next[items.length]
      return next
    })
    setItems((prev) => [...prev, item])
    setAddDrugModalOpen(false)
  }

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSubmit = async () => {
    // Validate
    if (!customerSelected) {
      setError("Please select a customer")
      return
    }
    if (!doctorName.trim()) {
      setError("Doctor name is required")
      return
    }
    if (items.length === 0) {
      setError("At least one medication item is required")
      return
    }

    // Validate items
    const newErrors: Record<number, string> = {}
    items.forEach((item, idx) => {
      if (!item.drugId) newErrors[idx] = "Select a drug"
      else if (!item.dosage) newErrors[idx] = "Dosage is required"
      else if (!item.quantity || item.quantity < 1) newErrors[idx] = "Quantity must be at least 1"
      else if (item.quantity > 0) {
        const drug = allDrugs.find((d) => d._id === item.drugId)
        if (drug && item.quantity > drug.stockQuantity) {
          newErrors[idx] = `Only ${drug.stockQuantity} in stock`
        }
      }
    })
    if (Object.keys(newErrors).length > 0) {
      setItemErrors(newErrors)
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      const res = await api.prescriptions.create({
        customer_id: customerSelected._id,
        doctor_name: doctorName.trim(),
        diagnosis: diagnosis.trim() || undefined,
        notes: notes.trim() || undefined,
        items: items.map((item) => ({
          drugId: item.drugId,
          drugName: item.drugName,
          dosage: item.dosage,
          quantity: item.quantity,
          frequency: item.frequency || undefined,
          duration: item.duration || undefined,
          instructions: item.instructions || undefined,
        })),
        expiry_date: expiryDate || undefined,
      })
      toast.success("Prescription created successfully")
      onSuccess(res.prescription)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex h-full flex-col">
      {/* ── Header with buttons at top right ──────────────────── */}
      <div className="flex items-start justify-between gap-4 border-b px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-blue-50 dark:bg-blue-950/30">
            <FileText className="size-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <DialogTitle className="text-base">New Prescription</DialogTitle>
            <DialogDescription className="text-xs mt-0.5">
              Record a new prescription for a patient
            </DialogDescription>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSubmit} disabled={submitting}>
            {submitting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              "Save"
            )}
          </Button>
        </div>
      </div>

      {/* ── Scrollable content ────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
        {/* Customer Selector */}
        <div className="space-y-2">
          <Label>
            Customer <span className="text-destructive">*</span>
          </Label>
          {customerSelected ? (
            <div className="flex items-center justify-between rounded-lg border bg-card px-3 py-2.5">
              <div className="flex items-center gap-2.5">
                <div className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                  {customerSelected.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                </div>
                <div>
                  <p className="text-sm font-medium">{customerSelected.name}</p>
                  {customerSelected.phone && (
                    <p className="text-xs text-muted-foreground">{customerSelected.phone}</p>
                  )}
                </div>
              </div>
              <Button variant="ghost" size="sm" className="shrink-0 text-xs" onClick={() => setCustomerModalOpen(true)}>
                Change
              </Button>
            </div>
          ) : (
            <Button variant="outline" className="w-full justify-start gap-2 text-muted-foreground" onClick={() => setCustomerModalOpen(true)}>
              <User className="size-4" />
              Select Customer
            </Button>
          )}
        </div>

        {/* Doctor Name */}
        <div className="space-y-2">
          <Label htmlFor="doctorName">Doctor Name <span className="text-destructive">*</span></Label>
          <Input
            id="doctorName"
            placeholder="e.g. Dr. John Smith"
            value={doctorName}
            onChange={(e) => setDoctorName(e.target.value)}
          />
        </div>

        {/* Diagnosis */}
        <div className="space-y-2">
          <Label htmlFor="diagnosis">Diagnosis</Label>              <Textarea
            id="diagnosis"
            rows={2}
            placeholder="e.g. Upper respiratory tract infection"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
          />
        </div>

        {/* Medications */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>Medications <span className="text-destructive">*</span></Label>
            <Button variant="outline" size="sm" onClick={() => setAddDrugModalOpen(true)} type="button">
              <PlusCircle className="mr-1.5 size-3.5" />
              Add Drug
            </Button>
          </div>

          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-6">
              <Pill className="size-6 text-muted-foreground/40 mb-2" />
              <p className="text-xs text-muted-foreground">No medications added yet</p>
              <p className="text-[11px] text-muted-foreground/60 mt-0.5">Click "Add Drug" to add prescription items</p>
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between rounded-lg border bg-card px-3 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <Pill className="size-4 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{item.drugName}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.dosage} &middot; Qty: {item.quantity}
                        {item.frequency && <> &middot; {item.frequency}</>}
                        {item.duration && <> &middot; {item.duration}</>}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {itemErrors[idx] && (
                      <span className="text-[11px] text-destructive mr-1">{itemErrors[idx]}</span>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => removeItem(idx)}
                      type="button"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Expiry Date */}
        <div className="space-y-2">
          <Label htmlFor="expiryDate">Prescription Expiry Date</Label>
          <Input
            id="expiryDate"
            type="date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
          />
          <p className="text-[11px] text-muted-foreground">After this date, the prescription will be considered expired</p>
        </div>

        {/* Notes */}
        <div className="space-y-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea
            id="notes"
            rows={2}
            placeholder="Additional notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {/* Error */}
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400">
            {error}
          </div>
        )}
      </div>

      {/* ── Customer Search Modal ────────────────────────────── */}
      <CustomerSearchModal
        open={customerModalOpen}
        customers={customers}
        loading={customersLoading}
        onSelect={(customer) => {
          setCustomerSelected(customer)
          setCustomerModalOpen(false)
        }}
        onClose={() => setCustomerModalOpen(false)}
      />

      {/* ── Add Drug Modal ───────────────────────────────────── */}
      <AddDrugModal
        open={addDrugModalOpen}
        drugs={allDrugs}
        drugsLoading={allDrugsLoading}
        onAdd={handleAddDrug}
        onClose={() => setAddDrugModalOpen(false)}
      />
    </div>
  )
}

// ── Customer Search Modal ────────────────────────────────────────
function CustomerSearchModal({
  open,
  customers,
  loading,
  onSelect,
  onClose,
}: {
  open: boolean
  customers: Customer[]
  loading: boolean
  onSelect: (customer: Customer) => void
  onClose: () => void
}) {
  const [search, setSearch] = useState("")

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.phone && c.phone.includes(search))
  )

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent showCloseButton={false} className="sm:max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="text-lg flex items-center gap-2">
            <User className="size-5" />
            Select Customer
          </DialogTitle>
          <DialogDescription>
            Search and select the customer for this prescription
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 space-y-3 min-h-0">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name or phone..."
              className="pl-7"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-2 p-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-2.5 rounded-lg border bg-card px-3 py-2.5">
                  <Skeleton className="size-8 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
              <User className="size-6 mb-2 opacity-40" />
              <p className="text-sm">No customers found</p>
              <p className="text-xs">Try a different search term</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 rounded-lg border p-2">
              {filtered.map((c) => (
                <button
                  key={c._id}
                  type="button"
                  className="flex items-center gap-2.5 rounded-lg border bg-card px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent"
                  onClick={() => onSelect(c)}
                >
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                    {c.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate leading-tight">{c.name}</p>
                    {c.phone && (
                      <p className="text-xs text-muted-foreground truncate">{c.phone}</p>
                    )}
                    {c.loyaltyPoints > 0 && (
                      <p className="text-[10px] text-amber-600 dark:text-amber-400 tabular-nums">
                        {c.loyaltyPoints} pts
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Add Drug Modal ────────────────────────────────────────────────
function AddDrugModal({
  open,
  drugs,
  drugsLoading,
  onAdd,
  onClose,
}: {
  open: boolean
  drugs: Drug[]
  drugsLoading: boolean
  onAdd: (item: ItemFormValues) => void
  onClose: () => void
}) {
  const [drugSelected, setDrugSelected] = useState<Drug | null>(null)
  const [drugSearchOpen, setDrugSearchOpen] = useState(false)
  const [dosage, setDosage] = useState("")
  const [quantity, setQuantity] = useState(1)
  const [frequency, setFrequency] = useState("")
  const [duration, setDuration] = useState("")
  const [instructions, setInstructions] = useState("")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      setDrugSelected(null)
      setDosage("")
      setQuantity(1)
      setFrequency("")
      setDuration("")
      setInstructions("")
      setError(null)
    }
  }, [open])

  const handleAdd = () => {
    if (!drugSelected) {
      setError("Please select a drug")
      return
    }
    if (!dosage.trim()) {
      setError("Dosage is required")
      return
    }
    if (quantity < 1) {
      setError("Quantity must be at least 1")
      return
    }
    onAdd({
      drugId: drugSelected._id,
      drugName: drugSelected.name,
      dosage: dosage.trim(),
      quantity,
      frequency: frequency.trim() || undefined,
      duration: duration.trim() || undefined,
      instructions: instructions.trim() || undefined,
    })
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent showCloseButton={false} className="sm:max-w-lg max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-2">
            <Pill className="size-4" />
            Add Medication
          </DialogTitle>
          <DialogDescription>
            Select a drug and enter the prescription details
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 space-y-4 min-h-0">
          {/* Drug Selector */}
          <div className="space-y-2">
            <Label>Drug <span className="text-destructive">*</span></Label>
            {drugSelected ? (
              <div className="flex items-center justify-between rounded-lg border bg-card px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  <Pill className="size-4 shrink-0 text-primary" />
                  <div>
                    <p className="text-sm font-medium">{drugSelected.name}</p>
                    {drugSelected.genericName && (
                      <p className="text-xs text-muted-foreground">{drugSelected.genericName}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground tabular-nums">{drugSelected.stockQuantity} in stock</span>
                  <Button variant="ghost" size="sm" className="text-xs" onClick={() => setDrugSelected(null)}>
                    Change
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                variant="outline"
                className="w-full justify-start gap-2 text-muted-foreground"
                onClick={() => setDrugSearchOpen(true)}
                type="button"
              >
                <Search className="size-4" />
                Search for a drug
              </Button>
            )}
          </div>

          {/* Dosage & Quantity */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="add-dosage">Dosage <span className="text-destructive">*</span></Label>
              <Input
                id="add-dosage"
                placeholder="e.g. 500mg"
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-quantity">Quantity</Label>
              <Input
                id="add-quantity"
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
              />
            </div>
          </div>

          {/* Frequency & Duration */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="add-frequency">Frequency</Label>
              <Input
                id="add-frequency"
                placeholder="e.g. Twice daily"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-duration">Duration</Label>
              <Input
                id="add-duration"
                placeholder="e.g. 7 days"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
            </div>
          </div>

          {/* Instructions */}
          <div className="space-y-2">
            <Label htmlFor="add-instructions">Instructions</Label>
            <Textarea
              id="add-instructions"
              rows={2}
              placeholder="e.g. Take with food"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
            />
          </div>

          {/* Error */}
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleAdd}>
            <PlusCircle className="mr-1.5 size-3.5" />
            Add to Prescription
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* ── Drug Search Modal ───────────────────────────────── */}
      <DrugSearchModal
        open={drugSearchOpen}
        drugs={drugs}
        loading={drugsLoading}
        onSelect={(drug) => {
          setDrugSelected(drug)
          setDrugSearchOpen(false)
        }}
        onClose={() => setDrugSearchOpen(false)}
      />
    </Dialog>
  )
}

// ── Drug Search Modal ─────────────────────────────────────────────
function DrugSearchModal({
  open,
  drugs,
  loading,
  onSelect,
  onClose,
}: {
  open: boolean
  drugs: Drug[]
  loading: boolean
  onSelect: (drug: Drug) => void
  onClose: () => void
}) {
  const [search, setSearch] = useState("")

  const filtered = drugs.filter(
    (d) =>
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      (d.genericName && d.genericName.toLowerCase().includes(search.toLowerCase())) ||
      (d.category && d.category.toLowerCase().includes(search.toLowerCase()))
  )

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent showCloseButton={false} className="sm:max-w-xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-2">
            <Pill className="size-4" />
            Search Drug
          </DialogTitle>
          <DialogDescription>
            Select a drug to add to the prescription
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 space-y-3 min-h-0">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name, generic name, or category..."
              className="pl-7"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
          </div>

          <div className="rounded-lg border">
          {loading ? (
            <div className="space-y-0">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 border-b last:border-0 px-4 py-3">
                  <Skeleton className="size-4 shrink-0" />
                  <div className="flex-1 min-w-0 space-y-1">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-4 w-16 shrink-0" />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
              <Pill className="size-6 mb-2 opacity-40" />
              <p className="text-sm">No drugs found</p>
              <p className="text-xs">Try a different search term</p>
            </div>
          ) : (
            filtered.map((d) => (
              <button
                key={d._id}
                type="button"
                className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition-colors hover:bg-accent border-b last:border-0"
                onClick={() => onSelect(d)}
              >
                <Pill className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{d.name}</p>
                  {d.genericName && (
                    <p className="text-xs text-muted-foreground truncate">{d.genericName}</p>
                  )}
                </div>
                {d.stockQuantity > 0 ? (
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{d.stockQuantity} in stock</span>
                ) : (
                  <span className="shrink-0 text-xs text-rose-500">Out of stock</span>
                )}
              </button>
            ))
          )}
        </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── View Prescription ───────────────────────────────────────────
function ViewPrescription({
  prescription,
  onEdit,
  onClose,
}: {
  prescription: Prescription
  onEdit: () => void
  onClose: () => void
}) {
  const StatusIcon = STATUS_ICONS[prescription.status] || Clock
  const expiryDays = getDaysUntilExpiry(prescription.expiryDate)
  const isExpiringSoon = prescription.status === "active" && expiryDays !== null && expiryDays <= 7 && expiryDays > 0
  const isExpiredRx = prescription.status === "active" && expiryDays !== null && expiryDays <= 0

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <DialogHeader className="pb-0">
        <div className="flex items-center gap-4">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border bg-blue-50 dark:bg-blue-950/30">
            <FileText className="size-7 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="min-w-0">
            <DialogTitle className="text-lg">Prescription Details</DialogTitle>
            <DialogDescription className="text-xs mt-0.5">
              Created {formatDate(prescription.createdAt)}
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <div className="flex-1 overflow-y-auto min-h-0 px-6 py-4 space-y-5">
        {/* Status Banner */}
        <div className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm ${
          prescription.status === "active"
            ? "bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800"
            : prescription.status === "completed"
            ? "bg-blue-50 border border-blue-200 dark:bg-blue-950/20 dark:border-blue-800"
            : "bg-rose-50 border border-rose-200 dark:bg-rose-950/20 dark:border-rose-800"
        }`}>
          <StatusIcon className={`size-4 ${
            prescription.status === "active"
              ? "text-emerald-600 dark:text-emerald-400"
              : prescription.status === "completed"
              ? "text-blue-600 dark:text-blue-400"
              : "text-rose-600 dark:text-rose-400"
          }`} />
          <span className={`font-medium capitalize ${
            prescription.status === "active"
              ? "text-emerald-800 dark:text-emerald-300"
              : prescription.status === "completed"
              ? "text-blue-800 dark:text-blue-300"
              : "text-rose-800 dark:text-rose-300"
          }`}>
            {prescription.status}
          </span>
          {isExpiringSoon && (
            <span className="ml-auto flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
              <AlertTriangle className="size-3.5" />
              Expires in {expiryDays} day{expiryDays !== 1 ? "s" : ""}
            </span>
          )}
          {isExpiredRx && (
            <span className="ml-auto flex items-center gap-1 text-xs text-rose-700 dark:text-rose-400">
              <XCircle className="size-3.5" />
              Expired
            </span>
          )}
        </div>

        {/* Customer Info */}
        <div className="rounded-lg border bg-card">
          <div className="flex items-center gap-2 border-b px-4 py-2.5">
            <User className="size-3.5 text-muted-foreground" />
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Customer
            </h4>
          </div>
          <div className="px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-sm font-medium text-primary">
                {getCustomerName(prescription)
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .toUpperCase()
                  .slice(0, 2)}
              </div>
              <div>
                <p className="text-sm font-medium">{getCustomerName(prescription)}</p>
                {typeof prescription.customerId === "object" && (prescription.customerId as { phone?: string }).phone && (
                  <p className="text-xs text-muted-foreground">
                    {(prescription.customerId as { phone?: string }).phone}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Prescription Info */}
        <div className="rounded-lg border bg-card">
          <div className="flex items-center gap-2 border-b px-4 py-2.5">
            <ClipboardList className="size-3.5 text-muted-foreground" />
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Prescription Info
            </h4>
          </div>
          <div className="divide-y">
            <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <Stethoscope className="size-4 shrink-0 text-muted-foreground" />
              <span>
                Doctor: <span className="font-medium">{prescription.doctorName}</span>
              </span>
            </div>
            {prescription.diagnosis && (
              <div className="px-4 py-2.5 text-sm">
                <p className="text-xs text-muted-foreground mb-1">Diagnosis</p>
                <p>{prescription.diagnosis}</p>
              </div>
            )}
            {prescription.notes && (
              <div className="px-4 py-2.5 text-sm">
                <p className="text-xs text-muted-foreground mb-1">Notes</p>
                <p className="text-muted-foreground">{prescription.notes}</p>
              </div>
            )}
            <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <Calendar className="size-4 shrink-0 text-muted-foreground" />
              <span>Issued: <span className="font-medium">{formatDate(prescription.issuedDate)}</span></span>
            </div>
            {prescription.expiryDate && (
              <div className={`flex items-center gap-3 px-4 py-2.5 text-sm ${
                isExpiredRx ? "text-destructive" : isExpiringSoon ? "text-amber-600 dark:text-amber-400" : ""
              }`}>
                <Clock className="size-4 shrink-0" />
                <span>
                  Expires: <span className="font-medium">{formatDate(prescription.expiryDate)}</span>
                  {isExpiredRx && " (Expired)"}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Medications */}
        <div className="rounded-lg border bg-card">
          <div className="flex items-center gap-2 border-b px-4 py-2.5">
            <Pill className="size-3.5 text-muted-foreground" />
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Medications ({prescription.items.length})
            </h4>
          </div>
          <div className="divide-y">
            {prescription.items.map((item, idx) => (
              <div key={idx} className="px-4 py-3 space-y-2">
                <div className="flex items-center gap-2">
                  <Pill className="size-3.5 shrink-0 text-primary" />
                  <p className="text-sm font-medium">{item.drugName}</p>
                  <span className="text-xs text-muted-foreground">
                    &mdash; {item.dosage}
                  </span>
                </div>
                <div className="ml-5.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>Qty: <span className="font-medium tabular-nums">{item.quantity}</span></span>
                  {item.frequency && <span>Freq: <span className="font-medium">{item.frequency}</span></span>}
                  {item.duration && <span>Duration: <span className="font-medium">{item.duration}</span></span>}
                </div>
                {item.instructions && (
                  <p className="ml-5.5 text-xs text-muted-foreground italic">
                    {item.instructions}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <DialogFooter className="border-t p-4">
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
        <Button onClick={onEdit}>
          <Pencil className="mr-1.5 size-3.5" />
          Edit Prescription
        </Button>
      </DialogFooter>
    </div>
  )
}

// ── Edit Prescription Form ──────────────────────────────────────
function EditPrescriptionForm({
  prescription,
  onSuccess,
  onCancel,
}: {
  prescription: Prescription
  onSuccess: (prescription: Prescription) => void
  onCancel: () => void
}) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Drugs for DrugSelector
  const [allDrugs, setAllDrugs] = useState<Drug[]>([])
  const [allDrugsLoading, setAllDrugsLoading] = useState(false)

  useEffect(() => {
    setAllDrugsLoading(true)
    api.inventory.list({ limit: 100 })
      .then((res) => setAllDrugs(res.drugs))
      .catch(() => {})
      .finally(() => setAllDrugsLoading(false))
  }, [])

  // Form fields
  const [status, setStatus] = useState(prescription.status)
  const [diagnosis, setDiagnosis] = useState(prescription.diagnosis || "")
  const [notes, setNotes] = useState(prescription.notes || "")
  const [expiryDate, setExpiryDate] = useState(
    prescription.expiryDate
      ? new Date(prescription.expiryDate).toISOString().split("T")[0]
      : ""
  )

  // Items
  const [items, setItems] = useState<ItemFormValues[]>(
    prescription.items.map((item) => ({
      drugId: typeof item.drugId === "object" ? (item.drugId as { _id: string })._id : String(item.drugId),
      drugName: item.drugName,
      dosage: item.dosage,
      quantity: item.quantity,
      frequency: item.frequency || "",
      duration: item.duration || "",
      instructions: item.instructions || "",
    }))
  )
  const [addDrugModalOpen, setAddDrugModalOpen] = useState(false)
  const [itemErrors, setItemErrors] = useState<Record<number, string>>({})

  const handleAddDrug = (item: ItemFormValues) => {
    // Auto-set expiry date from duration
    if (item.duration) {
      const days = parseDurationToDays(item.duration)
      if (days !== null) {
        const expiry = new Date()
        expiry.setDate(expiry.getDate() + days)
        setExpiryDate(expiry.toISOString().split("T")[0])
      }
    }
    // Validate quantity against stock
    const drug = allDrugs.find((d) => d._id === item.drugId)
    if (drug && item.quantity > drug.stockQuantity) {
      setItemErrors((prev) => ({ ...prev, [items.length]: `Only ${drug.stockQuantity} in stock` }))
      return
    }
    setItemErrors((prev) => {
      const next = { ...prev }
      delete next[items.length]
      return next
    })
    setItems((prev) => [...prev, item])
    setAddDrugModalOpen(false)
  }

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSubmit = async () => {
    // Validate items
    const newErrors: Record<number, string> = {}
    items.forEach((item, idx) => {
      if (!item.drugId) newErrors[idx] = "Select a drug"
      else if (!item.dosage) newErrors[idx] = "Dosage is required"
      else if (!item.quantity || item.quantity < 1) newErrors[idx] = "Quantity must be at least 1"
      else if (item.quantity > 0) {
        const drug = allDrugs.find((d) => d._id === item.drugId)
        if (drug && item.quantity > drug.stockQuantity) {
          newErrors[idx] = `Only ${drug.stockQuantity} in stock`
        }
      }
    })
    if (Object.keys(newErrors).length > 0) {
      setItemErrors(newErrors)
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      const res = await api.prescriptions.update(prescription._id, {
        status,
        diagnosis: diagnosis.trim() || undefined,
        notes: notes.trim() || undefined,
        expiryDate: expiryDate || undefined,
        items: items.map((item) => ({
          drugId: item.drugId,
          drugName: item.drugName,
          dosage: item.dosage,
          quantity: item.quantity,
          frequency: item.frequency || undefined,
          duration: item.duration || undefined,
          instructions: item.instructions || undefined,
        })),
      })
      toast.success("Prescription updated successfully")
      onSuccess(res.prescription)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex h-full flex-col">
      {/* ── Header with buttons at top right ──────────────────── */}
      <div className="flex items-start justify-between gap-4 border-b px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-blue-50 dark:bg-blue-950/30">
            <Pencil className="size-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <DialogTitle className="text-base">Edit Prescription</DialogTitle>
            <DialogDescription className="text-xs mt-0.5">
              {getCustomerName(prescription)} &middot; {prescription.doctorName}
            </DialogDescription>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSubmit} disabled={submitting}>
            {submitting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              "Save"
            )}
          </Button>
        </div>
      </div>

      {/* ── Scrollable content ────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
        {/* Status */}
        <div className="space-y-2">
          <Label htmlFor="edit-status">Status</Label>
          <select
            id="edit-status"
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            value={status}
            onChange={(e) => setStatus(e.target.value as "active" | "completed" | "expired")}
          >
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="expired">Expired</option>
          </select>
        </div>

        {/* Diagnosis */}
        <div className="space-y-2">
          <Label htmlFor="edit-diagnosis">Diagnosis</Label>
          <Textarea
            id="edit-diagnosis"
            rows={2}
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
          />
        </div>

        {/* Medications */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>Medications</Label>
            <Button variant="outline" size="sm" onClick={() => setAddDrugModalOpen(true)} type="button">
              <PlusCircle className="mr-1.5 size-3.5" />
              Add Drug
            </Button>
          </div>

          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-6">
              <Pill className="size-6 text-muted-foreground/40 mb-2" />
              <p className="text-xs text-muted-foreground">No medications added yet</p>
              <p className="text-[11px] text-muted-foreground/60 mt-0.5">Click "Add Drug" to add prescription items</p>
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between rounded-lg border bg-card px-3 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <Pill className="size-4 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{item.drugName}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.dosage} &middot; Qty: {item.quantity}
                        {item.frequency && <> &middot; {item.frequency}</>}
                        {item.duration && <> &middot; {item.duration}</>}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {itemErrors[idx] && (
                      <span className="text-[11px] text-destructive mr-1">{itemErrors[idx]}</span>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => removeItem(idx)}
                      type="button"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Expiry Date */}
        <div className="space-y-2">
          <Label htmlFor="edit-expiryDate">Prescription Expiry Date</Label>
          <Input
            id="edit-expiryDate"
            type="date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
          />
        </div>

        {/* Notes */}
        <div className="space-y-2">
          <Label htmlFor="edit-notes">Notes</Label>
          <Textarea
            id="edit-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {/* Error */}
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400">
            {error}
          </div>
        )}
      </div>

      {/* ── Add Drug Modal ───────────────────────────────────── */}
      <AddDrugModal
        open={addDrugModalOpen}
        drugs={allDrugs}
        drugsLoading={allDrugsLoading}
        onAdd={handleAddDrug}
        onClose={() => setAddDrugModalOpen(false)}
      />
    </div>
  )
}
