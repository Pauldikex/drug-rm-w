import { Routes, Route, Navigate } from "react-router-dom"
import { AuthGuard } from "@/components/auth/auth-guard"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { DashboardPage } from "@/pages/dashboard"
import { CustomersPage } from "@/pages/customers"
import { InventoryPage } from "@/pages/inventory"
import { PrescriptionsPage } from "@/pages/prescriptions"
import { POSPage } from "@/pages/pos"
import { ReportsPage } from "@/pages/reports"
import { SuppliersPage } from "@/pages/suppliers"
import { PurchaseOrdersPage } from "@/pages/purchase-orders"
import { LoginPage } from "@/pages/login"
import { RegisterPage } from "@/pages/register"
import { useAuthStore } from "@/store/auth-store"
import { useEffect } from "react"
import { Loader2 } from "lucide-react"

function AuthLoading() {
  const { checkAuth } = useAuthStore()

  useEffect(() => {
    checkAuth()
  }, [checkAuth])

  return (
    <div className="flex min-h-svh items-center justify-center">
      <div className="flex flex-col items-center gap-2">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Loading...</p>
      </div>
    </div>
  )
}

export function App() {
  const { isLoading, isAuthenticated } = useAuthStore()

  if (isLoading) {
    return <AuthLoading />
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />}
      />
      <Route
        path="/register"
        element={isAuthenticated ? <Navigate to="/" replace /> : <RegisterPage />}
      />
      <Route
        path="/"
        element={
          <AuthGuard>
            <DashboardLayout />
          </AuthGuard>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="inventory" element={<InventoryPage />} />
        <Route path="prescriptions" element={<PrescriptionsPage />} />
        <Route path="pos" element={<POSPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="suppliers" element={<SuppliersPage />} />
        <Route path="purchase-orders" element={<PurchaseOrdersPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
