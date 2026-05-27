import { useState, useEffect } from "react"
import { Outlet, useLocation, useNavigate } from "react-router-dom"
import { useAuthStore } from "@/store/auth-store"
import { useNotificationStore } from "@/store/notification-store"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  Users,
  Pill,
  FileText,
  ShoppingCart,
  BarChart3,
  Building2,
  ClipboardList,
  Menu,
  LogOut,
  User,
  ChevronRight,
  Search,
  Bell,
  AlertTriangle,
  Clock,
  Package,
  X,
  CheckCheck,
  ArrowRight,
} from "lucide-react"

const navItems = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Customers", href: "/customers", icon: Users },
  { label: "Inventory", href: "/inventory", icon: Pill },
  { label: "Prescriptions", href: "/prescriptions", icon: FileText },
  { label: "POS", href: "/pos", icon: ShoppingCart },
  { label: "Suppliers", href: "/suppliers", icon: Building2 },
  { label: "Purchase Orders", href: "/purchase-orders", icon: ClipboardList },
  { label: "Reports", href: "/reports", icon: BarChart3 },
]

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2 border-b px-4">
        <div className="flex size-7 items-center justify-center rounded bg-primary text-primary-foreground">
          <Pill className="size-4" />
        </div>
        <span className="font-medium tracking-tight">DrugRM</span>
      </div>
      <nav className="flex-1 space-y-1 p-2">
        {navItems.map((item) => {
          const isActive = location.pathname === item.href
          return (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => {
                e.preventDefault()
                if (item.href !== location.pathname) {
                  navigate(item.href)
                }
                onNavigate?.()
              }}
              className={cn(
                "flex items-center gap-2.5 rounded-sm px-2.5 py-1.5 text-sm transition-colors",
                isActive
                  ? "bg-primary/10 font-medium text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <item.icon className="size-4 shrink-0" />
              <span>{item.label}</span>
              {isActive && (
                <ChevronRight className="ml-auto size-3.5 text-primary" />
              )}
            </a>
          )
        })}
      </nav>
      <Separator />
      <div className="p-2">
        <div className="flex items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-muted-foreground">
          <div className="size-1.5 rounded-full bg-emerald-500" />
          Pharmacy v1.0
        </div>
      </div>
    </div>
  )
}

function SidebarNav() {
  return (
    <aside className="hidden w-56 shrink-0 border-r bg-sidebar lg:flex lg:flex-col">
      <SidebarContent />
    </aside>
  )
}

// ── Notification Bell Component ─────────────────────────────────
function formatTimeAgo(dateStr: string) {
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  if (diffDays > 30) return `${Math.floor(diffDays / 30)}mo ago`
  if (diffDays > 0) return `${diffDays}d ago`
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
  if (diffHours > 0) return `${diffHours}h ago`
  const diffMinutes = Math.floor(diffMs / (1000 * 60))
  if (diffMinutes > 0) return `${diffMinutes}m ago`
  return "Just now"
}

function NotificationBell() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const {
    lowStock,
    expiring,
    totalAlerts,
    fetchAlerts,
    startPolling,
    stopPolling,
    dismissNotification,
    dismissAll,
  } = useNotificationStore()

  useEffect(() => {
    startPolling()
    return () => stopPolling()
  }, [startPolling, stopPolling])

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="relative"
        onClick={() => {
          setOpen(true)
          fetchAlerts()
        }}
      >
        <Bell className="size-4" />
        {totalAlerts > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground ring-2 ring-background">
            {totalAlerts > 99 ? "99+" : totalAlerts}
          </span>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col">
          <DialogHeader>
            <div className="flex items-center justify-between pr-8">
              <div className="flex items-center gap-2">
                <DialogTitle className="text-base">Notifications</DialogTitle>
                {totalAlerts > 0 && (
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                    {totalAlerts}
                  </Badge>
                )}
              </div>
              {totalAlerts > 0 && (
                <button
                  onClick={dismissAll}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <CheckCheck className="size-3" />
                  Dismiss all
                </button>
              )}
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-6 py-4 min-h-0 space-y-4">
            {totalAlerts === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Package className="mb-3 size-10 text-muted-foreground/30" />
                <p className="text-sm font-medium text-foreground">All clear</p>
                <p className="text-xs text-muted-foreground mt-1">No low stock or expiring items to worry about</p>
              </div>
            ) : (
              <>
                {/* Low Stock Section */}
                {lowStock.length > 0 && (
                  <div className="rounded-lg border">
                    <div className="flex items-center gap-1.5 px-4 py-2 bg-amber-50/80 dark:bg-amber-950/20 border-b">
                      <AlertTriangle className="size-3.5 text-amber-600 dark:text-amber-400" />
                      <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                        Low Stock — {lowStock.length} item{lowStock.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className="divide-y">
                      {lowStock.map((drug) => (
                        <div
                          key={drug._id}
                          className="flex items-center justify-between px-4 py-2.5 hover:bg-muted/50 transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium truncate">{drug.name}</p>
                            <p className="text-xs text-muted-foreground">
                              Stock: <span className="font-medium tabular-nums text-amber-600 dark:text-amber-400">{drug.stockQuantity}</span>
                              {" / "}Min: {drug.minStockLevel} {drug.unit || "units"}
                            </p>
                          </div>
                          <button
                            onClick={() => dismissNotification(`low-stock-${drug._id}`)}
                            className="shrink-0 ml-3 rounded p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                            title="Dismiss"
                          >
                            <X className="size-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Expiring Section */}
                {expiring.length > 0 && (
                  <div className="rounded-lg border">
                    <div className="flex items-center gap-1.5 px-4 py-2 bg-rose-50/80 dark:bg-rose-950/20 border-b">
                      <Clock className="size-3.5 text-rose-600 dark:text-rose-400" />
                      <span className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                        Expiring Within 30 Days — {expiring.length} item{expiring.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className="divide-y">
                      {expiring.map((drug) => {
                        const expiryDate = drug.expiryDate ? new Date(drug.expiryDate) : null
                        const daysLeft = expiryDate ? Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : null
                        return (
                          <div
                            key={drug._id}
                            className="flex items-center justify-between px-4 py-2.5 hover:bg-muted/50 transition-colors"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium truncate">{drug.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {daysLeft !== null && (
                                  <span className={`font-medium ${daysLeft <= 7 ? "text-rose-600 dark:text-rose-400" : ""}`}>
                                    {daysLeft === 0 ? "Expires today" : daysLeft === 1 ? "Expires tomorrow" : `${daysLeft} days left`}
                                  </span>
                                )}
                                {drug.expiryDate && (
                                  <span className="ml-1">
                                    ({new Date(drug.expiryDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })})
                                  </span>
                                )}
                              </p>
                            </div>
                            <button
                              onClick={() => dismissNotification(`expiring-${drug._id}`)}
                              className="shrink-0 ml-3 rounded p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                              title="Dismiss"
                            >
                              <X className="size-3.5" />
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="border-t px-6 py-3">
            <button
              onClick={() => {
                setOpen(false)
                navigate("/inventory")
              }}
              className="flex w-full items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              View all inventory
              <ArrowRight className="size-3" />
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

function MobileNav() {
  const [open, setOpen] = useState(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden">
          <Menu className="size-4" />
          <span className="sr-only">Toggle navigation</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" showCloseButton={false} className="w-56 p-0">
        <SidebarContent onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  )
}

export function DashboardLayout() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const initials = user?.name
    ?.split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) ?? "U"

  const handleLogout = async () => {
    await logout()
    navigate("/login")
  }

  return (
    <div className="flex min-h-svh">
      <SidebarNav />
      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-14 items-center gap-4 border-b bg-background/80 px-4 backdrop-blur-sm sm:px-6">
          <MobileNav />
          <div className="flex flex-1 items-center gap-2">
            <div className="relative hidden sm:flex">
              <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                placeholder="Search..."
                className="h-8 w-48 rounded-sm border bg-background pl-7 pr-2 text-xs outline-none ring-0 focus:w-64 focus:border-ring transition-all"
              />
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {/* Notification Bell */}
            <NotificationBell />
            <Badge variant="outline" className="hidden sm:inline-flex capitalize">
              {user?.role}
            </Badge>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full">
                  <Avatar size="sm">
                    <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel>
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">{user?.name}</span>
                    <span className="text-xs text-muted-foreground">{user?.email}</span>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate("/")}>
                  <User className="size-3.5" />
                  Profile
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} variant="destructive">
                  <LogOut className="size-3.5" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
