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
import { api, type Supplier } from "@/lib/api"
import {
  Plus,
  Search,
  Building2,
  Phone,
  Mail,
  MapPin,
  Clock,
  DollarSign,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  Eye,
  Package,
  Star,
  AlertTriangle,
  Truck,
} from "lucide-react"

// ── Zod schema ──────────────────────────────────────────────────
const supplierFormSchema = z.object({
  name: z.string().min(1, "Supplier name is required").max(200).trim(),
  contactPerson: z.string().max(200).trim().optional().or(z.literal("")),
  email: z.string().max(255).email("Invalid email").trim().optional().or(z.literal("")),
  phone: z.string().max(30).trim().optional().or(z.literal("")),
  address: z.string().max(500).trim().optional().or(z.literal("")),
  leadTimeDays: z.coerce.number().int().min(0, "Lead time cannot be negative").default(7),
  notes: z.string().max(1000).trim().optional().or(z.literal("")),
})

type SupplierFormValues = z.infer<typeof supplierFormSchema>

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

// ── Dialog mode ─────────────────────────────────────────────────
type DialogMode = "closed" | "view" | "create" | "edit"

// ── Main Page ───────────────────────────────────────────────────
export function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const searchRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [dialogMode, setDialogMode] = useState<DialogMode>("closed")
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const form = useForm<SupplierFormValues>({
    resolver: zodResolver(supplierFormSchema),
    defaultValues: {
      name: "", contactPerson: "", email: "", phone: "",
      address: "", leadTimeDays: 7, notes: "",
    },
  })

  const fetchSuppliers = useCallback(async (p: number, q: string) => {
    setLoading(true)
    setError(false)
    try {
      const res = await api.suppliers.list({ page: p, limit: 15, search: q || undefined })
      setSuppliers(res.suppliers)
      setTotal(res.total)
      setTotalPages(res.totalPages)
      setPage(res.page)
    } catch (err) {
      console.error("Failed to fetch suppliers:", (err as Error).message)
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchSuppliers(page, search) }, [page, search, fetchSuppliers])

  const handleSearch = (value: string) => {
    setSearch(value)
    if (searchRef.current) clearTimeout(searchRef.current)
    searchRef.current = setTimeout(() => {
      setPage(1)
      fetchSuppliers(1, value)
    }, 300)
  }

  const openCreate = () => {
    form.reset({ name: "", contactPerson: "", email: "", phone: "", address: "", leadTimeDays: 7, notes: "" })
    setSelectedSupplier(null)
    setDeleteConfirm(false)
    setDialogMode("create")
  }

  const openView = (supplier: Supplier) => {
    setSelectedSupplier(supplier)
    setDeleteConfirm(false)
    setDialogMode("view")
  }

  const openEdit = () => {
    if (!selectedSupplier) return
    form.reset({
      name: selectedSupplier.name,
      contactPerson: selectedSupplier.contactPerson ?? "",
      email: selectedSupplier.email ?? "",
      phone: selectedSupplier.phone ?? "",
      address: selectedSupplier.address ?? "",
      leadTimeDays: selectedSupplier.leadTimeDays,
      notes: selectedSupplier.notes ?? "",
    })
    setDeleteConfirm(false)
    setDialogMode("edit")
  }

  const closeDialog = () => {
    setDialogMode("closed")
    setSelectedSupplier(null)
    setDeleteConfirm(false)
  }

  const onSubmit = async (data: SupplierFormValues) => {
    setSubmitting(true)
    try {
      if (dialogMode === "create") {
        const res = await api.suppliers.create(data)
        setSuppliers((prev) => [res.supplier, ...prev])
        setTotal((t) => t + 1)
        closeDialog()
        toast.success("Supplier created")
      } else if (dialogMode === "edit" && selectedSupplier) {
        const res = await api.suppliers.update(selectedSupplier._id, data)
        setSuppliers((prev) => prev.map((s) => (s._id === selectedSupplier._id ? res.supplier : s)))
        setSelectedSupplier(res.supplier)
        setDialogMode("view")
        toast.success("Supplier updated")
      }
    } catch (err) {
      form.setError("root", { message: (err as Error).message })
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedSupplier) return
    setDeleting(true)
    try {
      await api.suppliers.delete(selectedSupplier._id)
      setSuppliers((prev) => prev.filter((s) => s._id !== selectedSupplier._id))
      setTotal((t) => t - 1)
      closeDialog()
      toast.success("Supplier deleted")
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-medium tracking-tight">Suppliers</h1>
          <p className="text-sm text-muted-foreground">
            Manage wholesalers, distributors, and their pricing
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4" />
          Add Supplier
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by name, contact, or email..."
          className="pl-7"
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
        />
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400">
          Something went loading suppliers
        </div>
      )}

      {/* Supplier List */}
      <Card>
        {loading ? (
          <div className="divide-y">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-9 shrink-0 rounded-lg" />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <Skeleton className="h-4 w-[180px]" />
                  <Skeleton className="h-3 w-[120px]" />
                </div>
                <Skeleton className="hidden sm:block h-4 w-[100px]" />
                <Skeleton className="hidden md:block h-5 w-20 rounded-full" />
                <Skeleton className="size-7 shrink-0 rounded" />
              </div>
            ))}
          </div>
        ) : suppliers.length === 0 ? (
          <CardContent>
            <div className="flex flex-col items-center justify-center py-12">
              <Building2 className="mb-3 size-8 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">
                {search ? "No suppliers match your search" : "Start by adding your first supplier"}
              </p>
              {!search && (
                <Button variant="outline" size="sm" className="mt-4" onClick={openCreate}>
                  <Plus className="mr-1.5 size-3.5" />
                  Add Supplier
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
                    <th className="px-4 py-3 font-medium">Supplier</th>
                    <th className="px-4 py-3 font-medium hidden sm:table-cell">Contact</th>
                    <th className="px-4 py-3 font-medium hidden md:table-cell">Drugs Supplied</th>
                    <th className="px-4 py-3 font-medium hidden lg:table-cell">Lead Time</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {suppliers.map((supplier) => (
                    <tr
                      key={supplier._id}
                      className="border-b last:border-0 hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => openView(supplier)}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                            <Building2 className="size-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{supplier.name}</p>
                            {supplier.contactPerson && (
                              <p className="text-xs text-muted-foreground truncate">{supplier.contactPerson}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell">
                        <div className="space-y-0.5">
                          {supplier.phone && <p className="text-xs text-muted-foreground">{supplier.phone}</p>}
                          {supplier.email && <p className="text-xs text-muted-foreground truncate max-w-[160px]">{supplier.email}</p>}
                          {!supplier.phone && !supplier.email && <span className="text-xs text-muted-foreground">—</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <div className="flex items-center gap-1">
                          <Package className="size-3.5 text-muted-foreground" />
                          <span className="text-sm tabular-nums">{supplier.suppliedDrugs?.length || 0}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell">
                        <div className="flex items-center gap-1.5">
                          <Clock className="size-3.5 text-muted-foreground" />
                          <span className="text-sm">{supplier.leadTimeDays} days</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost" size="icon" className="size-7"
                                  onClick={(e) => { e.stopPropagation(); openView(supplier) }}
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
                                  variant="ghost" size="icon" className="size-7"
                                  onClick={(e) => { e.stopPropagation(); setSelectedSupplier(supplier); openEdit() }}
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
                  ))}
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

      {/* ── Dialog ─────────────────────────────────────────────── */}
      <Dialog open={dialogMode !== "closed"} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className={dialogMode === "view" ? "sm:max-w-lg max-h-[90vh]" : "sm:max-w-xl max-h-[90vh]"}>
          {(dialogMode === "create" || dialogMode === "edit") && (
            <SupplierForm
              mode={dialogMode}
              form={form}
              submitting={submitting}
              onSubmit={onSubmit}
              onCancel={closeDialog}
            />
          )}
          {dialogMode === "view" && selectedSupplier && (
            <ViewSupplier
              supplier={selectedSupplier}
              deleteConfirm={deleteConfirm}
              deleting={deleting}
              onEdit={openEdit}
              onDelete={handleDelete}
              onToggleDelete={() => setDeleteConfirm((d) => !d)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ── Supplier Form ───────────────────────────────────────────────
function SupplierForm({
  mode, form, submitting, onSubmit, onCancel,
}: {
  mode: "create" | "edit"
  form: ReturnType<typeof useForm<SupplierFormValues>>
  submitting: boolean
  onSubmit: (data: SupplierFormValues) => Promise<void>
  onCancel: () => void
}) {
  const { register, handleSubmit, formState: { errors } } = form
  const title = mode === "create" ? "Add Supplier" : "Edit Supplier"
  const description = mode === "create"
    ? "Register a new wholesaler or distributor."
    : "Update the supplier's information below."

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <div className="overflow-y-auto px-6 py-4 space-y-4 max-h-[60vh]">
        <div className="space-y-2">
          <Label htmlFor="name">Supplier name <span className="text-destructive">*</span></Label>
          <Input id="name" {...register("name")} placeholder="e.g. MedSupply Co." autoFocus />
          {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="contactPerson">Contact person</Label>
            <Input id="contactPerson" {...register("contactPerson")} placeholder="e.g. John Smith" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="leadTimeDays">Lead time (days)</Label>
            <Input id="leadTimeDays" {...register("leadTimeDays")} type="number" min="0" placeholder="7" />
            {errors.leadTimeDays && <p className="text-xs text-destructive">{errors.leadTimeDays.message}</p>}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" {...register("email")} type="email" placeholder="orders@medsupply.com" />
            {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" {...register("phone")} placeholder="+1 (555) 123-4567" />
            {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="address">Address</Label>
          <Textarea id="address" {...register("address")} placeholder="Street, city, state, ZIP" rows={2} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea id="notes" {...register("notes")} placeholder="Payment terms, special instructions..." rows={2} />
        </div>
        {errors.root && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400">
            {errors.root.message}
          </div>
        )}
      </div>
      <DialogFooter>
        <Button variant="outline" type="button" onClick={onCancel} disabled={submitting}>Cancel</Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? <><Loader2 className="mr-2 size-4 animate-spin" />Saving...</> : mode === "create" ? "Add Supplier" : "Save Changes"}
        </Button>
      </DialogFooter>
    </form>
  )
}

// ── View Supplier ───────────────────────────────────────────────
function ViewSupplier({
  supplier, deleteConfirm, deleting, onEdit, onDelete, onToggleDelete,
}: {
  supplier: Supplier
  deleteConfirm: boolean
  deleting: boolean
  onEdit: () => void
  onDelete: () => void
  onToggleDelete: () => void
}) {
  const totalDrugsCost = supplier.suppliedDrugs?.reduce((s, d) => s + d.price, 0) || 0

  return (
    <div className="flex flex-col">
      <DialogHeader className="pb-0">
        <div className="flex items-center gap-4">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border bg-primary/10">
            <Building2 className="size-7 text-primary" />
          </div>
          <div className="min-w-0">
            <DialogTitle className="text-lg">{supplier.name}</DialogTitle>
            {supplier.contactPerson && (
              <p className="text-xs text-muted-foreground">{supplier.contactPerson}</p>
            )}
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Added {formatDate(supplier.createdAt)}
            </p>
          </div>
        </div>
      </DialogHeader>

      <div className="flex-1 overflow-y-auto min-h-0 px-6 py-4 space-y-5">
        {/* Quick Stats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border bg-card px-2 py-2.5 text-center">
            <p className="text-lg font-semibold tabular-nums flex items-center justify-center gap-1">
              <Package className="size-4 text-muted-foreground" />
              {supplier.suppliedDrugs?.length || 0}
            </p>
            <p className="text-xs text-muted-foreground">Drugs Supplied</p>
          </div>
          <div className="rounded-lg border bg-card px-2 py-2.5 text-center">
            <p className="text-lg font-semibold tabular-nums flex items-center justify-center gap-1">
              <Clock className="size-4 text-muted-foreground" />
              {supplier.leadTimeDays}d
            </p>
            <p className="text-xs text-muted-foreground">Lead Time</p>
          </div>
          <div className="rounded-lg border bg-card px-2 py-2.5 text-center">
            <p className="text-sm font-semibold tabular-nums">{formatCurrency(totalDrugsCost)}</p>
            <p className="text-xs text-muted-foreground">Avg. Price</p>
          </div>
        </div>

        {/* Contact Info */}
        <div className="rounded-lg border bg-card">
          <div className="px-4 py-2.5 border-b">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Contact</h4>
          </div>
          <div className="divide-y">
            {supplier.phone && (
              <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <Phone className="size-4 shrink-0 text-muted-foreground" />
                <span>{supplier.phone}</span>
              </div>
            )}
            {supplier.email && (
              <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <Mail className="size-4 shrink-0 text-muted-foreground" />
                <span className="truncate">{supplier.email}</span>
              </div>
            )}
            {supplier.address && (
              <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <MapPin className="size-4 shrink-0 text-muted-foreground" />
                <span>{supplier.address}</span>
              </div>
            )}
            {!supplier.phone && !supplier.email && !supplier.address && (
              <div className="px-4 py-3 text-sm text-muted-foreground">No contact info available</div>
            )}
          </div>
        </div>

        {/* Supplied Drugs */}
        <div className="rounded-lg border bg-card">
          <div className="px-4 py-2.5 border-b flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Supplied Drugs
            </h4>
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
              {supplier.suppliedDrugs?.length || 0} items
            </Badge>
          </div>
          {supplier.suppliedDrugs?.length > 0 ? (
            <div className="divide-y">
              {supplier.suppliedDrugs.map((drug, idx) => (
                <div key={idx} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    {drug.isPreferred && <Star className="size-3.5 fill-amber-400 text-amber-400 shrink-0" />}
                    <span className="truncate font-medium">{drug.drugName}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 ml-3">
                    <span className="tabular-nums text-muted-foreground">{formatCurrency(drug.price)}</span>
                    {drug.minOrderQuantity > 0 && (
                      <span className="text-xs text-muted-foreground">min {drug.minOrderQuantity}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <Package className="mb-2 size-6 text-muted-foreground/40" />
              <p className="text-xs text-muted-foreground">No drug prices configured yet</p>
            </div>
          )}
        </div>

        {supplier.notes && (
          <div className="rounded-lg border bg-card">
            <div className="px-4 py-2.5 border-b">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Notes</h4>
            </div>
            <div className="px-4 py-2.5 text-sm">{supplier.notes}</div>
          </div>
        )}
      </div>

      {/* Footer */}
      <DialogFooter className="gap-2 border-t p-4">
        {deleteConfirm ? (
          <div className="space-y-2 w-full">
            <p className="text-sm text-destructive flex items-center gap-1.5">
              <AlertTriangle className="size-4 shrink-0" />
              Delete {supplier.name}? This cannot be undone.
            </p>
            <div className="flex gap-2">
              <Button variant="destructive" size="sm" className="flex-1" disabled={deleting} onClick={onDelete}>
                {deleting ? <><Loader2 className="mr-2 size-4 animate-spin" />Deleting...</> : <><Trash2 className="mr-1.5 size-3.5" />Delete</>}
              </Button>
              <Button variant="outline" size="sm" className="flex-1" onClick={onToggleDelete} disabled={deleting}>Cancel</Button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2 w-full">
            <Button variant="default" size="sm" className="flex-[2]" onClick={onEdit}>
              <Pencil className="mr-1.5 size-3.5" />Edit Supplier
            </Button>
            <Button variant="outline" size="sm" className="flex-1" onClick={onToggleDelete}>
              <Trash2 className="mr-1.5 size-3.5 text-destructive" />Delete
            </Button>
          </div>
        )}
      </DialogFooter>
    </div>
  )
}
