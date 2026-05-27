import { useState, useEffect, useCallback, useRef } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { api, downloadCsv, type Customer, type Prescription, type PointsHistoryEntry } from "@/lib/api"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Plus,
  Search,
  Users,
  Phone,
  Mail,
  MapPin,
  Calendar,
  AlertTriangle,
  StickyNote,
  Award,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  Eye,
  FileText,
  Pill,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  ChevronDown,
  ChevronUp,
  Download,
  PlusCircle,
  MinusCircle,
  ShieldAlert,
  History,
  ArrowUp,
  ArrowDown,
  AlertCircle,
  Activity,
  ExternalLink,
} from "lucide-react"

// ── Zod schema for the customer form (matches backend) ──────────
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

// ── Helpers ─────────────────────────────────────────────────────
function formatDate(dateStr?: string) {
  if (!dateStr) return "—"
  return new Date(dateStr).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400",
  completed: "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400",
  expired: "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400",
}

// ── Dialog mode ──────────────────────────────────────────────────
type DialogMode = "closed" | "view" | "create" | "edit"

// ── Main Page ───────────────────────────────────────────────────
export function CustomersPage() {
  // Data
  const [customers, setCustomers] = useState<Customer[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const searchRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Loading / error
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Dialog state
  const [dialogMode, setDialogMode] = useState<DialogMode>("closed")
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([])
  const [prescriptionsLoading, setPrescriptionsLoading] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Form
  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: { name: "", phone: "", email: "", address: "", dateOfBirth: "", allergies: "", notes: "" },
  })

  // ── Fetch customers ────────────────────────────────────────────
  const fetchCustomers = useCallback(async (p: number, q: string) => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.customers.list({ page: p, limit: 15, search: q || undefined })
      setCustomers(res.customers)
      setTotal(res.total)
      setTotalPages(res.totalPages)
      setPage(res.page)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchCustomers(page, search)
  }, [page, search, fetchCustomers])

  // Debounced search
  const handleSearch = (value: string) => {
    setSearch(value)
    if (searchRef.current) clearTimeout(searchRef.current)
    searchRef.current = setTimeout(() => {
      setPage(1)
      fetchCustomers(1, value)
    }, 300)
  }

  // ── Fetch prescriptions ────────────────────────────────────────
  const fetchPrescriptions = async (customerId: string) => {
    setPrescriptionsLoading(true)
    try {
      const res = await api.customers.prescriptions(customerId)
      setPrescriptions(res.prescriptions)
    } catch {
      setPrescriptions([])
    } finally {
      setPrescriptionsLoading(false)
    }
  }

  // ── Open sheet ─────────────────────────────────────────────────
  const openCreate = () => {
    form.reset()
    setSelectedCustomer(null)
    setDeleteConfirm(false)
    setDialogMode("create")
  }

  const openView = async (customer: Customer) => {
    setSelectedCustomer(customer)
    setDeleteConfirm(false)
    setDialogMode("view")
    await fetchPrescriptions(customer._id)
  }

  const openEdit = () => {
    if (!selectedCustomer) return
    form.reset({
      name: selectedCustomer.name,
      phone: selectedCustomer.phone ?? "",
      email: selectedCustomer.email ?? "",
      address: selectedCustomer.address ?? "",
      dateOfBirth: selectedCustomer.dateOfBirth
        ? new Date(selectedCustomer.dateOfBirth).toISOString().split("T")[0]
        : "",
      allergies: selectedCustomer.allergies ?? "",
      notes: selectedCustomer.notes ?? "",
    })
    setDeleteConfirm(false)
    setDialogMode("edit")
  }

  const closeDialog = () => {
    setDialogMode("closed")
    setSelectedCustomer(null)
    setPrescriptions([])
    setDeleteConfirm(false)
  }

  // ── Submit ─────────────────────────────────────────────────────
  const onSubmit = async (data: CustomerFormValues) => {
    setSubmitting(true)
    try {
      if (dialogMode === "create") {
        const res = await api.customers.create(data)
        setCustomers((prev) => [res.customer, ...prev])
        setTotal((t) => t + 1)
        closeDialog()
      } else if (dialogMode === "edit" && selectedCustomer) {
        const res = await api.customers.update(selectedCustomer._id, data)
        setCustomers((prev) => prev.map((c) => (c._id === selectedCustomer._id ? res.customer : c)))
        setSelectedCustomer(res.customer)
        setDialogMode("view")
      }
    } catch (err) {
      form.setError("root", { message: (err as Error).message })
    } finally {
      setSubmitting(false)
    }
  }

  // ── Delete ─────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!selectedCustomer) return
    setDeleting(true)
    try {
      await api.customers.delete(selectedCustomer._id)
      setCustomers((prev) => prev.filter((c) => c._id !== selectedCustomer._id))
      setTotal((t) => t - 1)
      closeDialog()
    } catch (err) {
      setError((err as Error).message)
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
          <h1 className="text-lg font-medium tracking-tight">Customers</h1>
          <p className="text-sm text-muted-foreground">
            Manage your customer profiles and history
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => api.customers.exportCsv(search || undefined)}>
            <Download className="size-4" />
            Export CSV
          </Button>
          <Button onClick={openCreate}>
            <Plus className="size-4" />
            Add Customer
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by name, phone, or email..."
          className="pl-7"
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
        />
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400">
          {error}
        </div>
      )}

      {/* Customer List */}
      <Card>
        {loading ? (
          <div className="divide-y">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-8 shrink-0 rounded-full" />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <Skeleton className="h-4 w-[180px]" />
                  <Skeleton className="h-3 w-[120px]" />
                </div>
                <Skeleton className="hidden sm:block h-4 w-[100px]" />
                <Skeleton className="hidden md:block h-4 w-[140px]" />
                <Skeleton className="hidden lg:block h-5 w-12 rounded-full" />
                <Skeleton className="size-7 shrink-0 rounded" />
              </div>
            ))}
          </div>
        ) : customers.length === 0 ? (
          <CardContent>
            <div className="flex flex-col items-center justify-center py-12">
              <Users className="mb-3 size-8 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">
                {search ? "No customers match your search" : "Start by adding your first customer"}
              </p>
              {!search && (
                <Button variant="outline" size="sm" className="mt-4" onClick={openCreate}>
                  <Plus className="mr-1.5 size-3.5" />
                  Add Customer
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
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium hidden sm:table-cell">Phone</th>
                    <th className="px-4 py-3 font-medium hidden md:table-cell">Email</th>
                    <th className="px-4 py-3 font-medium hidden lg:table-cell">
                      <div className="flex items-center gap-1">
                        <Award className="size-3" />
                        Points
                      </div>
                    </th>
                    <th className="px-4 py-3 font-medium hidden lg:table-cell">Added</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer) => (
                    <tr
                      key={customer._id}
                      className="border-b last:border-0 hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => openView(customer)}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary shrink-0">
                            {getInitials(customer.name)}
                          </div>
                          <div>
                            <p className="text-sm font-medium">{customer.name}</p>
                            {customer.allergies && (
                              <p className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                                <AlertTriangle className="size-3" />
                                Has allergies
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground hidden sm:table-cell">
                        {customer.phone || "—"}
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground hidden md:table-cell">
                        {customer.email || "—"}
                      </td>
                      <td className="px-4 py-3 text-sm hidden lg:table-cell">
                        <Badge variant="secondary" className="font-mono text-xs">
                          {customer.loyaltyPoints ?? 0} pts
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground hidden lg:table-cell">
                        {formatDate(customer.createdAt)}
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
                                    openView(customer)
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

      {/* ── Dialog / Modal (Create / View / Edit) ──────────────── */}
      <Dialog open={dialogMode !== "closed"} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className="sm:max-w-lg max-h-[90vh]">
          {dialogMode === "create" && (
            <CreateEditForm
              mode="create"
              form={form}
              submitting={submitting}
              onSubmit={onSubmit}
              onCancel={closeDialog}
            />
          )}

          {dialogMode === "edit" && selectedCustomer && (
            <CreateEditForm
              mode="edit"
              form={form}
              submitting={submitting}
              onSubmit={onSubmit}
              onCancel={closeDialog}
            />
          )}

          {dialogMode === "view" && selectedCustomer && (
            <ViewCustomer
              customer={selectedCustomer}
              prescriptions={prescriptions}
              prescriptionsLoading={prescriptionsLoading}
              deleteConfirm={deleteConfirm}
              deleting={deleting}
              onEdit={openEdit}
              onDelete={handleDelete}
              onToggleDelete={() => setDeleteConfirm((d) => !d)}
              onCustomerUpdate={(updated) => {
                setSelectedCustomer(updated)
                setCustomers((prev) => prev.map((c) => (c._id === updated._id ? updated : c)))
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ── Create / Edit Form ──────────────────────────────────────────
function CreateEditForm({
  mode,
  form,
  submitting,
  onSubmit,
  onCancel,
}: {
  mode: "create" | "edit"
  form: ReturnType<typeof useForm<CustomerFormValues>>
  submitting: boolean
  onSubmit: (data: CustomerFormValues) => Promise<void>
  onCancel: () => void
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = form

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <DialogHeader>
        <DialogTitle>{mode === "create" ? "Add Customer" : "Edit Customer"}</DialogTitle>
        <DialogDescription>
          {mode === "create"
            ? "Fill in the details to add a new customer to your pharmacy."
            : "Update the customer\'s information below."}
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4 px-6 py-4 overflow-y-auto">
        <div className="space-y-2">
          <Label htmlFor="name">
            Full name <span className="text-destructive">*</span>
          </Label>
          <Input id="name" {...register("name")} placeholder="John Doe" autoFocus />
          {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" {...register("phone")} placeholder="+1 (555) 123-4567" type="tel" />
            {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" {...register("email")} placeholder="john@example.com" type="email" />
            {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="address">Address</Label>
          <Input id="address" {...register("address")} placeholder="123 Main St, City" />
          {errors.address && <p className="text-xs text-destructive">{errors.address.message}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="dateOfBirth">Date of Birth</Label>
          <Input id="dateOfBirth" {...register("dateOfBirth")} type="date" />
          {errors.dateOfBirth && <p className="text-xs text-destructive">{errors.dateOfBirth.message}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="allergies">Allergies</Label>
          <Input
            id="allergies"
            {...register("allergies")}
            placeholder="List any known allergies (e.g. Penicillin, Aspirin)"
          />
          {errors.allergies && <p className="text-xs text-destructive">{errors.allergies.message}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="notes">Notes</Label>
          <textarea
            id="notes"
            {...register("notes")}
            className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            placeholder="Any additional notes about this customer..."
          />
          {errors.notes && <p className="text-xs text-destructive">{errors.notes.message}</p>}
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
              <Loader2 className="mr-2 size-4 animate-spin" />
              {mode === "create" ? "Creating..." : "Saving..."}
            </>
          ) : mode === "create" ? (
            "Create Customer"
          ) : (
            "Save Changes"
          )}
        </Button>
      </DialogFooter>
    </form>
  )
}

// ── View Customer (redesigned) ──────────────────────────────────
function ViewCustomer({
  customer,
  prescriptions,
  prescriptionsLoading,
  deleteConfirm,
  deleting,
  onEdit,
  onDelete,
  onToggleDelete,
  onCustomerUpdate,
}: {
  customer: Customer
  prescriptions: Prescription[]
  prescriptionsLoading: boolean
  deleteConfirm: boolean
  deleting: boolean
  onEdit: () => void
  onDelete: () => void
  onToggleDelete: () => void
  onCustomerUpdate: (customer: Customer) => void
}) {
  const [prescriptionsModalOpen, setPrescriptionsModalOpen] = useState(false)
  const [pointsOpen, setPointsOpen] = useState(false)
  const [pointsValue, setPointsValue] = useState("")
  const [pointsReason, setPointsReason] = useState("")
  const [pointsSubmitting, setPointsSubmitting] = useState(false)
  const [pointsError, setPointsError] = useState<string | null>(null)
  const [allergiesModalOpen, setAllergiesModalOpen] = useState(false)
  const [pointsHistoryModalOpen, setPointsHistoryModalOpen] = useState(false)

  const handleAdjustPoints = async () => {
    const parsed = parseInt(pointsValue, 10)
    if (isNaN(parsed) || parsed === 0) {
      setPointsError("Enter a valid number of points")
      return
    }
    setPointsSubmitting(true)
    setPointsError(null)
    try {
      const res = await api.customers.adjustPoints(customer._id, parsed, pointsReason || undefined)
      onCustomerUpdate(res.customer)
      setPointsOpen(false)
      setPointsValue("")
      setPointsReason("")
    } catch (err) {
      setPointsError((err as Error).message)
    } finally {
      setPointsSubmitting(false)
    }
  }

  return (
    <>
      <div className="flex flex-col">
        {/* ── Profile Header ── */}
        <DialogHeader className="pb-0">
          <div className="flex items-center gap-4">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border bg-muted text-lg font-semibold text-primary">
              {getInitials(customer.name)}
              {customer.loyaltyPoints >= 100 && (
                <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-amber-400 text-[8px] text-amber-900 shadow-sm">
                  ★
                </span>
              )}
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-lg">{customer.name}</DialogTitle>
              <p className="text-xs text-muted-foreground">
                Customer since {formatDate(customer.createdAt)}
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-4">
          {/* ── Quick Stats Row ── */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border bg-card px-3 py-2.5 text-center">
              <p className="text-lg font-semibold tabular-nums">
                {customer.loyaltyPoints ?? 0}
              </p>
              <p className="text-xs text-muted-foreground">Points</p>
            </div>
            <button
              type="button"
              onClick={() => setPrescriptionsModalOpen(true)}
              className="rounded-lg border bg-card px-3 py-2.5 text-center transition-colors hover:bg-accent/50 cursor-pointer"
            >
              <p className="text-lg font-semibold tabular-nums">
                {prescriptions.length}
              </p>
              <p className="text-xs text-muted-foreground">Prescriptions</p>
            </button>
            <div className="rounded-lg border bg-card px-3 py-2.5 text-center">
              <p className="text-lg font-semibold tabular-nums">
                {customer.allergies ? (
                  <span className="text-amber-500">!</span>
                ) : (
                  <span className="text-emerald-500">✓</span>
                )}
              </p>
              <p className="text-xs text-muted-foreground">Allergies</p>
            </div>
          </div>

          {/* ── Contact Information ── */}
          <div className="rounded-lg border bg-card">
            <div className="border-b px-4 py-2.5">
              <h4 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Contact Information
              </h4>
            </div>
            <div className="divide-y">
              <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <Phone className="size-4 shrink-0 text-muted-foreground" />
                <span
                  className={
                    customer.phone ? "" : "text-muted-foreground italic"
                  }
                >
                  {customer.phone || "No phone number"}
                </span>
              </div>
              <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <Mail className="size-4 shrink-0 text-muted-foreground" />
                <span
                  className={
                    customer.email ? "truncate" : "text-muted-foreground italic"
                  }
                >
                  {customer.email || "No email address"}
                </span>
              </div>
              <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <MapPin className="size-4 shrink-0 text-muted-foreground" />
                <span
                  className={
                    customer.address ? "" : "text-muted-foreground italic"
                  }
                >
                  {customer.address || "No address on file"}
                </span>
              </div>
              <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <Calendar className="size-4 shrink-0 text-muted-foreground" />
                <span
                  className={
                    customer.dateOfBirth ? "" : "text-muted-foreground italic"
                  }
                >
                  {customer.dateOfBirth
                    ? formatDate(customer.dateOfBirth)
                    : "Date of birth not recorded"}
                </span>
              </div>
            </div>
          </div>

          {/* ── Allergies & Notes Grid ── */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setAllergiesModalOpen(true)}
              className="group w-full rounded-lg border bg-card text-left transition-colors hover:bg-accent/50"
            >
              <div className="flex items-center gap-1.5 border-b px-4 py-2.5 transition-colors group-hover:border-border/80">
                <AlertTriangle
                  className={`size-3.5 ${customer.allergies ? "text-amber-500" : "text-emerald-500"}`}
                />
                <h4 className="flex-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Allergies
                </h4>
                <ExternalLink className="size-3 text-muted-foreground/40 transition-colors group-hover:text-muted-foreground/70" />
              </div>
              <div className="px-4 py-2.5 text-sm">
                {customer.allergies ? (
                  <span className="line-clamp-2">{customer.allergies}</span>
                ) : (
                  <span className="flex items-center gap-1.5 text-muted-foreground italic">
                    <CheckCircle2 className="size-3.5 text-emerald-500" />
                    None recorded
                  </span>
                )}
              </div>
            </button>
            <div className="rounded-lg border bg-card">
              <div className="flex items-center gap-1.5 border-b px-4 py-2.5">
                <StickyNote className="size-3.5 text-muted-foreground" />
                <h4 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Notes
                </h4>
              </div>
              <div className="px-4 py-2.5 text-sm">
                {customer.notes ? (
                  <span className="line-clamp-3 whitespace-pre-wrap">
                    {customer.notes}
                  </span>
                ) : (
                  <span className="text-muted-foreground italic">No notes</span>
                )}
              </div>
            </div>
          </div>

          {/* ── Loyalty Points Adjuster ── */}
          <div className="rounded-lg border bg-card">
            <button
              type="button"
              onClick={() => setPointsOpen(!pointsOpen)}
              className="flex w-full items-center gap-3 px-4 py-3"
            >
              <div className="flex size-8 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/50">
                <Award className="size-4 text-amber-600 dark:text-amber-400" />
              </div>{" "}
              <div className="flex-1 text-left">
                <p className="text-sm font-medium">Adjust Loyalty Points</p>
                <p className="text-xs text-muted-foreground">
                  Current balance:{" "}
                  <span className="font-semibold tabular-nums">
                    {customer.loyaltyPoints ?? 0} pts
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-1">
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation()
                    setPointsHistoryModalOpen(true)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.stopPropagation()
                      setPointsHistoryModalOpen(true)
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <History className="size-3" />
                  History
                </span>
                {pointsOpen ? (
                  <ChevronUp className="size-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="size-4 text-muted-foreground" />
                )}
              </div>
            </button>

            {pointsOpen && (
              <div className="space-y-3 border-t px-4 py-3">
                <div className="flex gap-3">
                  <div className="flex-1">
                    <Label htmlFor="points" className="text-xs">
                      Points to add/subtract
                    </Label>
                    <Input
                      id="points"
                      type="number"
                      placeholder="e.g. 50 or -20"
                      value={pointsValue}
                      onChange={(e) => setPointsValue(e.target.value)}
                    />
                  </div>
                  <div className="flex-1">
                    <Label htmlFor="points-reason" className="text-xs">
                      Reason (optional)
                    </Label>
                    <Input
                      id="points-reason"
                      placeholder="e.g. Purchase reward"
                      value={pointsReason}
                      onChange={(e) => setPointsReason(e.target.value)}
                    />
                  </div>
                </div>

                {pointsError && (
                  <p className="text-xs text-destructive">{pointsError}</p>
                )}

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    disabled={pointsSubmitting}
                    onClick={() => {
                      setPointsValue("10")
                      setPointsReason("")
                    }}
                  >
                    <PlusCircle className="mr-1.5 size-3.5 text-emerald-500" />
                    +10
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    disabled={pointsSubmitting}
                    onClick={() => {
                      setPointsValue("-10")
                      setPointsReason("")
                    }}
                  >
                    <MinusCircle className="mr-1.5 size-3.5 text-rose-500" />
                    -10
                  </Button>
                  <Button
                    size="sm"
                    disabled={!pointsValue || pointsSubmitting}
                    onClick={handleAdjustPoints}
                  >
                    {pointsSubmitting ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      "Apply"
                    )}
                  </Button>
                </div>

                <p className="text-[11px] text-muted-foreground">
                  Points are clamped to zero and cannot go negative.
                </p>
              </div>
            )}
          </div>

          {/* ── Prescription History ── */}
          <button
            type="button"
            onClick={() => setPrescriptionsModalOpen(true)}
            className="w-full rounded-lg border bg-card text-left transition-colors hover:bg-accent/50 group"
          >
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="flex size-8 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/50">
                <FileText className="size-4 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium">Prescription History</p>
                <p className="text-xs text-muted-foreground">
                  {prescriptions.length} prescription{prescriptions.length !== 1 ? "s" : ""} on record
                </p>
              </div>
              <ExternalLink className="size-4 text-muted-foreground/40 transition-colors group-hover:text-muted-foreground/70" />
            </div>
          </button>
        </div>

        {/* ── Footer Actions ── */}
        <DialogFooter className="gap-2 border-t p-4">
          {deleteConfirm ? (
            <div className="w-full space-y-2">
              <p className="flex items-center gap-1.5 text-sm text-destructive">
                <AlertTriangle className="size-4 shrink-0" />
                Delete {customer.name}? This cannot be undone.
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
                    <>
                      <Trash2 className="mr-1.5 size-3.5" />
                      Delete
                    </>
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={onToggleDelete}
                  disabled={deleting}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex w-full gap-2">
              <Button
                variant="default"
                size="sm"
                className="flex-1"
                onClick={onEdit}
              >
                <Pencil className="mr-1.5 size-3.5" />
                Edit Profile
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={onToggleDelete}
              >
                <Trash2 className="mr-1.5 size-3.5 text-destructive" />
                Delete
              </Button>
            </div>
          )}
        </DialogFooter>
      </div>

      <AllergiesModal
        open={allergiesModalOpen}
        onClose={() => setAllergiesModalOpen(false)}
        allergies={customer.allergies}
        customerName={customer.name}
      />

      <PointsHistoryModal
        open={pointsHistoryModalOpen}
        onClose={() => setPointsHistoryModalOpen(false)}
        customerId={customer._id}
        currentPoints={customer.loyaltyPoints ?? 0}
      />

      <PrescriptionsModal
        open={prescriptionsModalOpen}
        onClose={() => setPrescriptionsModalOpen(false)}
        customerName={customer.name}
        prescriptions={prescriptions}
        prescriptionsLoading={prescriptionsLoading}
      />
    </>
  )
}

// ── Allergies Modal ─────────────────────────────────────────────
export function AllergiesModal({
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
              <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border bg-amber-50 dark:bg-amber-950/30">
                <ShieldAlert className="size-7 text-amber-600 dark:text-amber-400" />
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
                <div className="flex size-16 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/50 mb-4">
                  <CheckCircle2 className="size-8 text-emerald-600 dark:text-emerald-400" />
                </div>
                <p className="text-base font-semibold text-emerald-600 dark:text-emerald-400">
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
                  <AlertTriangle className="size-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <div>
                    <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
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
                          className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1.5 text-xs font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-400 ring-1 ring-rose-200 dark:ring-rose-800"
                        >
                          <AlertCircle className="size-3" />
                          {allergy}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Raw Notes Card */}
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
                <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50/50 px-4 py-3 dark:border-rose-800 dark:bg-rose-950/20">
                  <Activity className="size-4 shrink-0 mt-0.5 text-rose-500" />
                  <p className="text-xs text-rose-700 dark:text-rose-400 leading-relaxed">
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

// ── Prescriptions Modal ─────────────────────────────────────────
function PrescriptionsModal({
  open,
  onClose,
  customerName,
  prescriptions,
  prescriptionsLoading,
}: {
  open: boolean
  onClose: () => void
  customerName: string
  prescriptions: Prescription[]
  prescriptionsLoading: boolean
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh]">
        <div className="flex flex-col">
          {/* Header */}
          <DialogHeader className="pb-0">
            <div className="flex items-center gap-4">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border bg-blue-50 dark:bg-blue-950/30">
                <FileText className="size-7 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-lg">Prescription History</DialogTitle>
                <DialogDescription className="text-xs mt-0.5">
                  {customerName} &middot; {prescriptions.length} prescription{prescriptions.length !== 1 ? "s" : ""}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto min-h-0 px-6 py-4 space-y-4">
            {prescriptionsLoading ? (
              <div className="space-y-3 py-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="rounded-lg border bg-card overflow-hidden">
                    <div className="flex items-center justify-between border-b bg-muted/30 px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <Skeleton className="size-3.5 rounded-full" />
                        <Skeleton className="h-4 w-28" />
                      </div>
                      <Skeleton className="h-5 w-20 rounded-full" />
                    </div>
                    <div className="px-4 py-3 space-y-2">
                      <Skeleton className="h-3 w-48" />
                      <div className="flex gap-1.5">
                        <Skeleton className="h-6 w-24 rounded-md" />
                        <Skeleton className="h-6 w-20 rounded-md" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : prescriptions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12">
                <Pill className="size-8 text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">No prescriptions on record</p>
                <p className="text-xs text-muted-foreground/60 mt-1">
                  Prescriptions will appear here once the customer receives a prescription.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {prescriptions.map((rx) => (
                  <div
                    key={rx._id}
                    className="rounded-lg border bg-card overflow-hidden"
                  >
                    {/* Prescription Header */}
                    <div className="flex items-center justify-between border-b bg-muted/30 px-4 py-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <User className="size-3.5 shrink-0 text-muted-foreground" />
                        <p className="text-sm font-medium truncate">{rx.doctorName}</p>
                      </div>
                      <span
                        className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                          STATUS_COLORS[rx.status] || ""
                        }`}
                      >
                        {rx.status === "active" && <CheckCircle2 className="size-3" />}
                        {rx.status === "completed" && <Clock className="size-3" />}
                        {rx.status === "expired" && <XCircle className="size-3" />}
                        {rx.status}
                      </span>
                    </div>

                    {/* Prescription Body */}
                    <div className="px-4 py-3 space-y-3">
                      {rx.diagnosis && (
                        <p className="text-sm text-muted-foreground">{rx.diagnosis}</p>
                      )}

                      {/* Items */}
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                          Medications
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {rx.items.map((item, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center rounded-md border bg-card px-2.5 py-1 text-xs"
                            >
                              <Pill className="mr-1.5 size-3 text-muted-foreground" />
                              <span className="font-medium">{item.drugName}</span>
                              <span className="mx-1 text-muted-foreground">&middot;</span>
                              <span className="text-muted-foreground">{item.dosage}</span>
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Dates */}
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="size-3" />
                          Issued {formatDate(rx.issuedDate)}
                        </span>
                        {rx.expiryDate && (
                          <span className="flex items-center gap-1">
                            <Clock className="size-3" />
                            Expires {formatDate(rx.expiryDate)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter className="border-t p-4">
            <Button variant="outline" className="w-full" onClick={onClose}>
              Close
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Points History Modal ────────────────────────────────────────
function PointsHistoryModal({
  open,
  onClose,
  customerId,
  currentPoints,
}: {
  open: boolean
  onClose: () => void
  customerId: string
  currentPoints: number
}) {
  const [history, setHistory] = useState<PointsHistoryEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setLoading(true)
    setError(null)
    api.customers.pointsHistory(customerId)
      .then((res) => setHistory(res.history))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false))
  }, [open, customerId])

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh]">
        <div className="flex flex-col">
          {/* Header */}
          <DialogHeader className="pb-0">
            <div className="flex items-center gap-4">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border bg-amber-50 dark:bg-amber-950/30">
                <Award className="size-7 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-lg">Points History</DialogTitle>
                <DialogDescription className="text-xs mt-0.5">
                  Loyalty points adjustment log
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto min-h-0 px-6 py-4 space-y-4">
            {/* Current Balance Summary */}
            <div className="flex items-center justify-between rounded-lg border bg-card px-4 py-3.5">
              <div>
                <p className="text-xs text-muted-foreground">Current Balance</p>
                <p className="text-xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
                  {currentPoints} pts
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Total Adjustments</p>
                <p className="text-lg font-semibold tabular-nums text-muted-foreground">
                  {history.length}
                </p>
              </div>
            </div>

            {/* Timeline */}
            {loading ? (
              <div className="space-y-3 py-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex items-start gap-4 pb-6">
                    <Skeleton className="size-3 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-3 w-48" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400">
                {error}
              </div>
            ) : history.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12">
                <History className="size-8 text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">No points adjustments yet</p>
                <p className="text-xs text-muted-foreground/60 mt-1">
                  Points history will appear here as adjustments are made.
                </p>
              </div>
            ) : (
              <div className="relative">
                {/* Vertical timeline line */}
                <div className="absolute left-[23px] top-2 bottom-2 w-px bg-border" />

                <div className="space-y-0">
                  {history.map((entry, idx) => {
                    const isPositive = entry.action === "points_added"
                    const date = new Date(entry.createdAt)
                    const isLast = idx === history.length - 1

                    return (
                      <div key={entry._id} className="relative flex gap-4 pb-6 last:pb-0">
                        {/* Timeline dot */}
                        <div className="relative z-10 flex shrink-0 items-start pt-0.5">
                          <div className={`flex size-[11px] items-center justify-center rounded-full ring-2 ring-background ${
                            isPositive
                              ? "bg-emerald-500"
                              : "bg-rose-500"
                          }`} />
                        </div>

                        {/* Content */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                              isPositive
                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                                : "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400"
                            }`}>
                              {isPositive ? (
                                <ArrowUp className="size-3" />
                              ) : (
                                <ArrowDown className="size-3" />
                              )}
                              {isPositive ? "+" : ""}{entry.points}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              {date.toLocaleDateString("en-US", {
                                month: "short", day: "numeric", year: "numeric",
                              })}
                            </span>
                          </div>
                          {entry.reason && (
                            <p className="text-sm text-foreground mt-0.5">{entry.reason}</p>
                          )}
                          <p className="text-[11px] text-muted-foreground/70 mt-0.5">
                            Balance: <span className="font-medium tabular-nums">{entry.newBalance}</span> pts
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="border-t p-4">
            <Button variant="outline" className="w-full" onClick={onClose}>
              Close
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
