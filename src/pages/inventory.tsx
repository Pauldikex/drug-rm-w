import { useState, useEffect, useCallback, useRef } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { api, downloadCsv, type Drug } from "@/lib/api"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Plus,
  Search,
  Pill,
  Package,
  AlertTriangle,
  Clock,
  DollarSign,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  Eye,
  Download,
  Archive,
  Building2,
  Beaker,
  Scale,
  Hash,
  Calendar,
  Tag,
  Copy,
  Bell,
} from "lucide-react"

// ── Zod schema for the drug form (matches backend) ──────────────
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
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount)
}

function getStockStatus(drug: Drug): {
  label: string
  variant: "destructive" | "warning" | "success"
  className: string
} {
  if (drug.stockQuantity === 0) {
    return {
      label: "Out of Stock",
      variant: "destructive",
      className: "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400",
    }
  }
  if (drug.stockQuantity <= drug.minStockLevel) {
    return {
      label: "Low Stock",
      variant: "warning",
      className: "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400",
    }
  }
  return {
    label: "In Stock",
    variant: "success",
    className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400",
  }
}

function isExpiringSoon(expiryDate?: string): boolean {
  if (!expiryDate) return false
  const expiry = new Date(expiryDate)
  const thirtyDays = new Date()
  thirtyDays.setDate(thirtyDays.getDate() + 30)
  return expiry <= thirtyDays && expiry >= new Date()
}

function isExpired(expiryDate?: string): boolean {
  if (!expiryDate) return false
  return new Date(expiryDate) < new Date()
}

// ── Dialog mode ──────────────────────────────────────────────────
type DialogMode = "closed" | "view" | "create" | "edit" | "clone"

// ── Main Page ───────────────────────────────────────────────────
export function InventoryPage() {
  // Data
  const [drugs, setDrugs] = useState<Drug[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [categories, setCategories] = useState<string[]>([])
  const searchRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Loading / error
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Alert data
  const [lowStockCount, setLowStockCount] = useState(0)
  const [expiringCount, setExpiringCount] = useState(0)
  const [alertsLoading, setAlertsLoading] = useState(true)
  const [alertsError, setAlertsError] = useState(false)

  // Dialog state
  const [dialogMode, setDialogMode] = useState<DialogMode>("closed")
  const [selectedDrug, setSelectedDrug] = useState<Drug | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [togglingTaxExempt, setTogglingTaxExempt] = useState(false)

  // Form
  const form = useForm<DrugFormValues>({
    resolver: zodResolver(drugFormSchema),
    defaultValues: {
      name: "", genericName: "", category: "", manufacturer: "",
      dosageForm: "", strength: "", unit: "tablet",
      purchasePrice: 0, sellingPrice: 0,
      stockQuantity: 0, minStockLevel: 10, expiryDate: "",
    },
  })

  // ── Fetch drugs ────────────────────────────────────────────────
  const fetchDrugs = useCallback(async (p: number, q: string, cat: string) => {
    setLoading(true)
    setError(false)
    try {
      const res = await api.inventory.list({
        page: p, limit: 15, search: q || undefined,
        category: cat !== "all" ? cat : undefined,
      })
      setDrugs(res.drugs)
      setTotal(res.total)
      setTotalPages(res.totalPages)
      setPage(res.page)
    } catch (err) {
      console.error("Failed to fetch drugs:", (err as Error).message)
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDrugs(page, search, categoryFilter)
  }, [page, search, categoryFilter, fetchDrugs])

  // Debounced search
  const handleSearch = (value: string) => {
    setSearch(value)
    if (searchRef.current) clearTimeout(searchRef.current)
    searchRef.current = setTimeout(() => {
      setPage(1)
      fetchDrugs(1, value, categoryFilter)
    }, 300)
  }

  // ── Fetch categories + alerts on mount ─────────────────────────
  useEffect(() => {
    Promise.all([
      api.inventory.categories(),
      api.inventory.lowStock(),
      api.inventory.expiring(),
    ]).then(([catRes, lowRes, expRes]) => {
      setCategories(catRes.categories)
      setLowStockCount(lowRes.total)
      setExpiringCount(expRes.total)

      // Show toast notifications for alerts (only if there are alerts)
      if (lowRes.total > 0) {
        toast.warning(`${lowRes.total} drug${lowRes.total !== 1 ? "s are" : " is"} running low on stock`, {
          description: lowRes.drugs.slice(0, 3).map((d) => d.name).join(", ") + (lowRes.drugs.length > 3 ? ` +${lowRes.drugs.length - 3} more` : ""),
          duration: 6000,
          icon: <AlertTriangle className="size-4" />,
        })
      }
      if (expRes.total > 0) {
        toast.error(`${expRes.total} drug${expRes.total !== 1 ? "s are" : " is"} expiring within 30 days`, {
          description: expRes.drugs.slice(0, 3).map((d) => d.name).join(", ") + (expRes.drugs.length > 3 ? ` +${expRes.drugs.length - 3} more` : ""),
          duration: 6000,
          icon: <Clock className="size-4" />,
        })
      }
    }).catch((err) => {
      console.error("Failed to fetch alerts/categories:", (err as Error).message)
      setAlertsError(true)
    }).finally(() => setAlertsLoading(false))
  }, [])

  // ── Open dialog ────────────────────────────────────────────────
  const openCreate = () => {
    form.reset({
      name: "", genericName: "", category: "", manufacturer: "",
      dosageForm: "", strength: "", unit: "tablet",
      purchasePrice: 0, sellingPrice: 0,
      stockQuantity: 0, minStockLevel: 10, expiryDate: "",
    })
    setSelectedDrug(null)
    setDeleteConfirm(false)
    setDialogMode("create")
  }

  const openView = (drug: Drug) => {
    setSelectedDrug(drug)
    setDeleteConfirm(false)
    setDialogMode("view")
  }

  const openClone = (drug: Drug) => {
    form.reset({
      name: drug.name,
      genericName: drug.genericName ?? "",
      category: drug.category ?? "",
      manufacturer: drug.manufacturer ?? "",
      dosageForm: drug.dosageForm ?? "",
      strength: drug.strength ?? "",
      unit: drug.unit,
      purchasePrice: drug.purchasePrice,
      sellingPrice: drug.sellingPrice,
      stockQuantity: drug.stockQuantity,
      minStockLevel: drug.minStockLevel,
      expiryDate: drug.expiryDate
        ? new Date(drug.expiryDate).toISOString().split("T")[0]
        : "",
    })
    setSelectedDrug(null)
    setDeleteConfirm(false)
    setDialogMode("clone")
  }

  const openEdit = () => {
    if (!selectedDrug) return
    form.reset({
      name: selectedDrug.name,
      genericName: selectedDrug.genericName ?? "",
      category: selectedDrug.category ?? "",
      manufacturer: selectedDrug.manufacturer ?? "",
      dosageForm: selectedDrug.dosageForm ?? "",
      strength: selectedDrug.strength ?? "",
      unit: selectedDrug.unit,
      purchasePrice: selectedDrug.purchasePrice,
      sellingPrice: selectedDrug.sellingPrice,
      stockQuantity: selectedDrug.stockQuantity,
      minStockLevel: selectedDrug.minStockLevel,
      expiryDate: selectedDrug.expiryDate
        ? new Date(selectedDrug.expiryDate).toISOString().split("T")[0]
        : "",
    })
    setDeleteConfirm(false)
    setDialogMode("edit")
  }

  const closeDialog = () => {
    setDialogMode("closed")
    setSelectedDrug(null)
    setDeleteConfirm(false)
  }

  // ── Submit ─────────────────────────────────────────────────────
  const onSubmit = async (data: DrugFormValues) => {
    setSubmitting(true)
    try {
      if (dialogMode === "create" || dialogMode === "clone") {
        const res = await api.inventory.create(data)
        setDrugs((prev) => [res.drug, ...prev])
        setTotal((t) => t + 1)
        closeDialog()
      } else if (dialogMode === "edit" && selectedDrug) {
        const res = await api.inventory.update(selectedDrug._id, data)
        setDrugs((prev) => prev.map((d) => (d._id === selectedDrug._id ? res.drug : d)))
        setSelectedDrug(res.drug)
        setDialogMode("view")
      }
    } catch (err) {
      form.setError("root", { message: (err as Error).message })
    } finally {
      setSubmitting(false)
    }
  }

  // ── Toggle Tax Exempt ─────────────────────────────────────────
  const handleToggleTaxExempt = async () => {
    if (!selectedDrug) return
    setTogglingTaxExempt(true)
    try {
      const res = await api.inventory.update(selectedDrug._id, {
        isTaxExempt: !selectedDrug.isTaxExempt,
      })
      setSelectedDrug(res.drug)
      setDrugs((prev) => prev.map((d) => (d._id === selectedDrug._id ? res.drug : d)))
      toast.success(res.drug.isTaxExempt ? "Drug marked as tax-exempt" : "Tax exemption removed")
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setTogglingTaxExempt(false)
    }
  }

  // ── Delete ─────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!selectedDrug) return
    setDeleting(true)
    try {
      await api.inventory.delete(selectedDrug._id)
      setDrugs((prev) => prev.filter((d) => d._id !== selectedDrug._id))
      setTotal((t) => t - 1)
      closeDialog()
    } catch (err) {
      console.error("Failed to delete drug:", (err as Error).message)
      setError(true)
    } finally {
      setDeleting(false)
    }
  }

  // ── Render ─────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-medium tracking-tight">Inventory</h1>
          <p className="text-sm text-muted-foreground">
            Track and manage your drug stock
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => api.inventory.exportCsv(search || undefined, categoryFilter !== "all" ? categoryFilter : undefined)}>
            <Download className="size-4" />
            Export CSV
          </Button>
          <Button onClick={openCreate}>
            <Plus className="size-4" />
            Add Drug
          </Button>
        </div>
      </div>

      {/* Alert Banners */}
      {alertsError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300">
          Something went wrong
        </div>
      )}
      {!alertsLoading && !alertsError && (lowStockCount > 0 || expiringCount > 0) && (
        <div className="flex flex-col gap-2 sm:flex-row">
          {lowStockCount > 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300 flex-1">
              <AlertTriangle className="size-4 shrink-0" />
              <span>
                <strong>{lowStockCount}</strong> drug{lowStockCount !== 1 ? "s are" : " is"} running low on stock
              </span>
            </div>
          )}
          {expiringCount > 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300 flex-1">
              <Clock className="size-4 shrink-0" />
              <span>
                <strong>{expiringCount}</strong> drug{expiringCount !== 1 ? "s are" : " is"} expiring within 30 days
              </span>
            </div>
          )}
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, generic, or manufacturer..."
            className="pl-7"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
        </div>
        {categories.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              onClick={() => { setCategoryFilter("all"); setPage(1) }}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                categoryFilter === "all"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => { setCategoryFilter(cat); setPage(1) }}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  categoryFilter === cat
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400">
          Something went wrong
        </div>
      )}

      {/* Drug List */}
      <Card>
        {loading ? (
          <div className="divide-y">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-8 shrink-0 rounded-lg" />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <Skeleton className="h-4 w-[180px]" />
                  <Skeleton className="h-3 w-[120px]" />
                </div>
                <Skeleton className="hidden sm:block h-4 w-[80px]" />
                <Skeleton className="hidden md:block h-5 w-20 rounded-full" />
                <Skeleton className="hidden lg:block h-4 w-16" />
                <Skeleton className="hidden lg:block h-4 w-20" />
                <Skeleton className="size-7 shrink-0 rounded" />
              </div>
            ))}
          </div>
        ) : drugs.length === 0 ? (
          <CardContent>
            <div className="flex flex-col items-center justify-center py-12">
              <Pill className="mb-3 size-8 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">
                {search ? "No drugs match your search" : "Start by adding your first drug"}
              </p>
              {!search && (
                <Button variant="outline" size="sm" className="mt-4" onClick={openCreate}>
                  <Plus className="mr-1.5 size-3.5" />
                  Add Drug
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
                    <th className="px-4 py-3 font-medium">Drug</th>
                    <th className="px-4 py-3 font-medium hidden sm:table-cell">Category</th>
                    <th className="px-4 py-3 font-medium hidden md:table-cell">Stock</th>
                    <th className="px-4 py-3 font-medium hidden lg:table-cell">Price</th>
                    <th className="px-4 py-3 font-medium hidden lg:table-cell">Expiry</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {drugs.map((drug) => {
                    const stockStatus = getStockStatus(drug)
                    const expiring = isExpiringSoon(drug.expiryDate)
                    const expired = isExpired(drug.expiryDate)
                    return (
                      <tr
                        key={drug._id}
                        className="border-b last:border-0 hover:bg-muted/50 cursor-pointer transition-colors"
                        onClick={() => openView(drug)}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className={`flex size-8 items-center justify-center rounded-lg text-xs font-medium shrink-0 ${
                              stockStatus.variant === "destructive"
                                ? "bg-rose-100 text-rose-600 dark:bg-rose-900/50 dark:text-rose-400"
                                : stockStatus.variant === "warning"
                                ? "bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-400"
                                : "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400"
                            }`}>
                              <Pill className="size-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate">{drug.name}</p>
                              {drug.genericName && (
                                <p className="text-xs text-muted-foreground truncate">{drug.genericName}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground hidden sm:table-cell">
                          {drug.category || "—"}
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          <div className="flex items-center gap-2">
                            <span className="text-sm tabular-nums">{drug.stockQuantity}</span>
                            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${stockStatus.className}`}>
                              {stockStatus.label}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm tabular-nums hidden lg:table-cell">
                          {formatCurrency(drug.sellingPrice)}
                        </td>
                        <td className="px-4 py-3 text-sm hidden lg:table-cell">
                          {drug.expiryDate ? (
                            <span className={`${expired ? "text-destructive font-medium" : expiring ? "text-amber-600 dark:text-amber-400" : ""}`}>
                              {formatDate(drug.expiryDate)}
                              {expired && " (Expired)"}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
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
                                      openView(drug)
                                    }}
                                  >
                                    <Eye className="size-3.5" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>View details</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-7"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setSelectedDrug(drug)
                                      openEdit()
                                    }}
                                  >
                                    <Pencil className="size-3.5" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Edit</TooltipContent>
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

      {/* ── Dialog / Modal ────────────────────────────────────── */}
      <Dialog open={dialogMode !== "closed"} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent
          className={dialogMode === "view"
            ? "sm:max-w-lg max-h-[90vh]"
            : "sm:max-w-xl max-h-[90vh]"
          }
        >
          {(dialogMode === "create" || dialogMode === "clone") && (
            <CreateEditDrugForm
              mode={dialogMode}
              form={form}
              submitting={submitting}
              onSubmit={onSubmit}
              onCancel={closeDialog}
            />
          )}

          {dialogMode === "edit" && selectedDrug && (
            <CreateEditDrugForm
              mode="edit"
              form={form}
              submitting={submitting}
              onSubmit={onSubmit}
              onCancel={closeDialog}
            />
          )}

          {dialogMode === "view" && selectedDrug && (
            <ViewDrug
              drug={selectedDrug}
              deleteConfirm={deleteConfirm}
              deleting={deleting}
              onEdit={openEdit}
              onClone={() => openClone(selectedDrug)}
              onDelete={handleDelete}
              onToggleDelete={() => setDeleteConfirm((d) => !d)}
              onToggleTaxExempt={handleToggleTaxExempt}
              togglingTaxExempt={togglingTaxExempt}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ── Create / Edit Drug Form ─────────────────────────────────────
function CreateEditDrugForm({
  mode,
  form,
  submitting,
  onSubmit,
  onCancel,
}: {
  mode: "create" | "edit" | "clone"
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

  const title = mode === "create" ? "Add Drug" : mode === "clone" ? "Clone Drug" : "Edit Drug"
  const description = mode === "create"
    ? "Add a new medication to your pharmacy inventory."
    : mode === "clone"
    ? "Create a new drug based on an existing one. Adjust the fields below."
    : "Update the drug's information below."

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>

      <div className="overflow-y-auto px-6 py-4 space-y-4 max-h-[60vh]">
        {/* Name (required) */}
        <div className="space-y-2">
          <Label htmlFor="name">
            Drug name <span className="text-destructive">*</span>
          </Label>
          <Input id="name" {...register("name")} placeholder="e.g. Amoxicillin" autoFocus />
          {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="genericName">Generic name</Label>
            <Input id="genericName" {...register("genericName")} placeholder="e.g. Amoxicillin trihydrate" />
            {errors.genericName && <p className="text-xs text-destructive">{errors.genericName.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="category">Category</Label>
            <Input id="category" {...register("category")} placeholder="e.g. Antibiotic" />
            {errors.category && <p className="text-xs text-destructive">{errors.category.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="manufacturer">Manufacturer</Label>
            <Input id="manufacturer" {...register("manufacturer")} placeholder="e.g. Pfizer" />
            {errors.manufacturer && <p className="text-xs text-destructive">{errors.manufacturer.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="dosageForm">Dosage form</Label>
            <Input id="dosageForm" {...register("dosageForm")} placeholder="e.g. Capsule, Syrup" />
            {errors.dosageForm && <p className="text-xs text-destructive">{errors.dosageForm.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="strength">Strength</Label>
            <Input id="strength" {...register("strength")} placeholder="e.g. 500mg" />
            {errors.strength && <p className="text-xs text-destructive">{errors.strength.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="unit">Unit</Label>
            <Input id="unit" {...register("unit")} placeholder="tablet" />
            {errors.unit && <p className="text-xs text-destructive">{errors.unit.message}</p>}
          </div>
        </div>

        <SeparatorLabel />

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="purchasePrice">
              Purchase price ($)
            </Label>
            <Input id="purchasePrice" {...register("purchasePrice")} type="number" step="0.01" min="0" placeholder="0.00" />
            {errors.purchasePrice && <p className="text-xs text-destructive">{errors.purchasePrice.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="sellingPrice">
              Selling price ($) <span className="text-destructive">*</span>
            </Label>
            <Input id="sellingPrice" {...register("sellingPrice")} type="number" step="0.01" min="0" placeholder="0.00" />
            {errors.sellingPrice && <p className="text-xs text-destructive">{errors.sellingPrice.message}</p>}
          </div>
        </div>

        <SeparatorLabel />

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="stockQuantity">Stock quantity</Label>
            <Input id="stockQuantity" {...register("stockQuantity")} type="number" min="0" placeholder="0" />
            {errors.stockQuantity && <p className="text-xs text-destructive">{errors.stockQuantity.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="minStockLevel">Min stock level</Label>
            <Input id="minStockLevel" {...register("minStockLevel")} type="number" min="0" placeholder="10" />
            {errors.minStockLevel && <p className="text-xs text-destructive">{errors.minStockLevel.message}</p>}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="expiryDate">Expiry date</Label>
          <Input id="expiryDate" {...register("expiryDate")} type="date" />
          {errors.expiryDate && <p className="text-xs text-destructive">{errors.expiryDate.message}</p>}
        </div>

        {errors.root && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400">
            {errors.root.message}
          </div>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" type="button" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />            {mode === "create" || mode === "clone" ? "Adding..." : "Saving..."}
          </>
          ) : mode === "create" || mode === "clone" ? (
            mode === "clone" ? "Create Clone" : "Add Drug"
          ) : (
            "Save Changes"
          )}
        </Button>
      </DialogFooter>
    </form>
  )
}

// Small inline label separator
function SeparatorLabel() {
  return <div className="border-t" />
}

// ── View Drug ───────────────────────────────────────────────────
function ViewDrug({
  drug,
  deleteConfirm,
  deleting,
  onEdit,
  onClone,
  onDelete,
  onToggleDelete,
  onToggleTaxExempt,
  togglingTaxExempt,
}: {
  drug: Drug
  deleteConfirm: boolean
  deleting: boolean
  onEdit: () => void
  onClone: () => void
  onDelete: () => void
  onToggleDelete: () => void
  onToggleTaxExempt: () => void
  togglingTaxExempt: boolean
}) {
  const status = getStockStatus(drug)
  const expired = isExpired(drug.expiryDate)
  const expiring = isExpiringSoon(drug.expiryDate) && !expired

  const marginAmount = drug.sellingPrice - drug.purchasePrice
  const marginPercent = drug.purchasePrice > 0
    ? Math.round((marginAmount / drug.purchasePrice) * 100)
    : null

  const statusBg = status.variant === "destructive"
    ? "bg-rose-100 dark:bg-rose-900/50"
    : status.variant === "warning"
    ? "bg-amber-100 dark:bg-amber-900/50"
    : "bg-emerald-100 dark:bg-emerald-900/50"

  const statusIcon = status.variant === "destructive"
    ? "text-rose-600 dark:text-rose-400"
    : status.variant === "warning"
    ? "text-amber-600 dark:text-amber-400"
    : "text-emerald-600 dark:text-emerald-400"

  return (
    <div className="flex flex-col">
      {/* ── Profile Header ── */}
      <DialogHeader className="pb-0">
        <div className="flex items-center gap-4">
          <div className={`flex size-14 shrink-0 items-center justify-center rounded-xl border ${statusBg}`}>
            <Pill className={`size-7 ${statusIcon}`} />
          </div>
          <div className="min-w-0">
            <DialogTitle className="text-lg">{drug.name}</DialogTitle>
            {drug.genericName && (
              <p className="text-xs text-muted-foreground">{drug.genericName}</p>
            )}
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Added {formatDate(drug.createdAt)}
            </p>
          </div>
        </div>
      </DialogHeader>

      <div className="flex-1 overflow-y-auto min-h-0 px-6 py-4 space-y-5">
        {/* ── Quick Stats Row ── */}
        <div className="grid grid-cols-4 gap-3">
          <div className="rounded-lg border bg-card px-2 py-2.5 text-center">
            <p className="text-lg font-semibold tabular-nums">{drug.stockQuantity}</p>
            <p className="text-xs text-muted-foreground">Stock</p>
          </div>
          <div className="rounded-lg border bg-card px-2 py-2.5 text-center">
            <p className="text-sm font-semibold tabular-nums">{formatCurrency(drug.sellingPrice)}</p>
            <p className="text-xs text-muted-foreground">Sell Price</p>
          </div>
          <div className="rounded-lg border bg-card px-2 py-2.5 text-center">
            <p className="text-sm font-semibold tabular-nums">{formatCurrency(drug.purchasePrice)}</p>
            <p className="text-xs text-muted-foreground">Cost</p>
          </div>
          <div className="rounded-lg border bg-card px-2 py-2.5 text-center">
            <p className={`text-sm font-semibold tabular-nums ${marginAmount > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}>
              {marginAmount > 0 ? formatCurrency(marginAmount) : "—"}
            </p>
            <p className="text-xs text-muted-foreground">Margin</p>
          </div>
        </div>

        {/* ── Status Badges ── */}
        <div className="flex flex-wrap gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${status.className}`}>
            <Package className="size-3" />
            {status.label}
          </span>
          {expiring && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
              <Clock className="size-3" />
              Expiring Soon
            </span>
          )}
          {expired && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-400">
              <AlertTriangle className="size-3" />
              Expired
            </span>
          )}
        </div>

        {/* ── Drug Details Card ── */}
        <div className="rounded-lg border bg-card">
          <div className="px-4 py-2.5 border-b">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Drug Details
            </h4>
          </div>
          <div className="divide-y">
            {drug.category && (
              <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <Tag className="size-4 shrink-0 text-muted-foreground" />
                <span>{drug.category}</span>
              </div>
            )}
            {drug.manufacturer && (
              <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <Building2 className="size-4 shrink-0 text-muted-foreground" />
                <span>{drug.manufacturer}</span>
              </div>
            )}
            {drug.dosageForm && (
              <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <Beaker className="size-4 shrink-0 text-muted-foreground" />
                <span>{drug.dosageForm}</span>
              </div>
            )}
            {drug.strength && (
              <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <Scale className="size-4 shrink-0 text-muted-foreground" />
                <span>{drug.strength}</span>
              </div>
            )}
            <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <Hash className="size-4 shrink-0 text-muted-foreground" />
              <span>Unit: <span className="font-medium">{drug.unit}</span></span>
            </div>
            <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <Archive className="size-4 shrink-0 text-muted-foreground" />
              <span>
                Min stock: <span className="font-medium tabular-nums">{drug.minStockLevel}</span>
              </span>
            </div>
            {drug.expiryDate && (
              <div className={`flex items-center gap-3 px-4 py-2.5 text-sm ${
                expired ? "text-destructive" : expiring ? "text-amber-600 dark:text-amber-400" : ""
              }`}>
                <Calendar className="size-4 shrink-0" />
                <span>
                  Expires: <span className="font-medium">{formatDate(drug.expiryDate)}</span>
                  {expired && " (Expired)"}
                </span>
              </div>
            )}
            <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <DollarSign className="size-4 shrink-0 text-muted-foreground" />
              <span>
                Margin: <span className={`font-medium ${marginAmount > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}>
                  {marginAmount > 0 ? formatCurrency(marginAmount) : "—"}
                </span>
                {marginPercent !== null && (
                  <span className="ml-1 text-xs text-muted-foreground">
                    ({marginPercent > 0 ? "+" : ""}{marginPercent}%)
                  </span>
                )}
              </span>
            </div>
            <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <Tag className="size-4 shrink-0 text-muted-foreground" />
              <span className="flex items-center gap-2">
                Tax exempt
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    onToggleTaxExempt()
                  }}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                    drug.isTaxExempt ? "bg-amber-500" : "bg-muted"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block size-4 rounded-full bg-white shadow-sm ring-0 transition-transform ${
                      drug.isTaxExempt ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </button>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Footer Actions ── */}
      <DialogFooter className="gap-2 border-t p-4">
        {deleteConfirm ? (
          <div className="space-y-2 w-full">
            <p className="text-sm text-destructive flex items-center gap-1.5">
              <AlertTriangle className="size-4 shrink-0" />
              Delete {drug.name}? This cannot be undone.
            </p>
            <div className="flex gap-2">
              <Button
                variant="destructive"
                size="sm"
                className="flex-1"
                disabled={deleting}
                onClick={onDelete}
              >
                {deleting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <><Trash2 className="mr-1.5 size-3.5" />Delete</>
                )}
              </Button>
              <Button variant="outline" size="sm" className="flex-1" onClick={onToggleDelete} disabled={deleting}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2 w-full">
            <Button variant="default" size="sm" className="flex-[2]" onClick={onEdit}>
              <Pencil className="mr-1.5 size-3.5" />
              Edit Drug
            </Button>
            <Button variant="secondary" size="sm" className="flex-1" onClick={onClone}>
              <Copy className="mr-1.5 size-3.5" />
              Clone
            </Button>
            <Button variant="outline" size="sm" className="flex-1" onClick={onToggleDelete}>
              <Trash2 className="mr-1.5 size-3.5 text-destructive" />
              Delete
            </Button>
          </div>
        )}
      </DialogFooter>
    </div>
  )
}
