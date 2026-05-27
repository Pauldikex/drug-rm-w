import { create } from "zustand"
import { api, type InventoryAlert } from "@/lib/api"

export interface NotificationItem {
  id: string
  type: "low_stock" | "expiring"
  drug: InventoryAlert
  dismissed: boolean
}

interface NotificationState {
  lowStock: InventoryAlert[]
  expiring: InventoryAlert[]
  notifications: NotificationItem[]
  totalAlerts: number
  unreadCount: number
  isPolling: boolean

  fetchAlerts: () => Promise<void>
  startPolling: () => void
  stopPolling: () => void
  dismissNotification: (id: string) => void
  dismissAll: () => void
}

export const useNotificationStore = create<NotificationState>((set, get) => {
  let pollingInterval: ReturnType<typeof setInterval> | null = null

  return {
    lowStock: [],
    expiring: [],
    notifications: [],
    totalAlerts: 0,
    unreadCount: 0,
    isPolling: false,

    fetchAlerts: async () => {
      try {
        const data = await api.inventory.alerts()

        const prevLowStock = get().lowStock
        const prevExpiring = get().expiring

        const newNotifications: NotificationItem[] = []

        // Check for new low stock items
        for (const drug of data.lowStock.drugs) {
          const existed = prevLowStock.find((d) => d._id === drug._id)
          if (!existed && drug.stockQuantity !== undefined && drug.minStockLevel !== undefined) {
            // New low stock alert - only if we had previous data (avoid initial flood)
            if (prevLowStock.length > 0) {
              newNotifications.push({
                id: `low-stock-${drug._id}`,
                type: "low_stock",
                drug,
                dismissed: false,
              })
            }
          }
        }

        // Check for newly expiring items (within 7 days specifically)
        for (const drug of data.expiring.drugs) {
          const existed = prevExpiring.find((d) => d._id === drug._id)
          if (!existed && drug.expiryDate) {
            const expiryDate = new Date(drug.expiryDate)
            const sevenDays = new Date()
            sevenDays.setDate(sevenDays.getDate() + 7)
            if (prevExpiring.length > 0 && expiryDate <= sevenDays) {
              newNotifications.push({
                id: `expiring-${drug._id}`,
                type: "expiring",
                drug,
                dismissed: false,
              })
            }
          }
        }

        const existingNotifications = get().notifications.filter((n) => !n.dismissed)
        const allNotifications = [...newNotifications, ...existingNotifications]
        const unreadCount = allNotifications.filter((n) => !n.dismissed).length

        set({
          lowStock: data.lowStock.drugs,
          expiring: data.expiring.drugs,
          notifications: allNotifications,
          totalAlerts: data.lowStock.total + data.expiring.total,
          unreadCount,
        })

        return newNotifications
      } catch {
        return []
      }
    },

    startPolling: () => {
      if (get().isPolling) return
      set({ isPolling: true })

      get().fetchAlerts()

      pollingInterval = setInterval(() => {
        get().fetchAlerts()
      }, 60000)
    },

    stopPolling: () => {
      if (pollingInterval) {
        clearInterval(pollingInterval)
        pollingInterval = null
      }
      set({ isPolling: false })
    },

    dismissNotification: (id: string) => {
      set((state) => ({
        notifications: state.notifications.filter((n) => n.id !== id),
        unreadCount: Math.max(0, state.unreadCount - 1),
      }))
    },

    dismissAll: () => {
      set((state) => ({
        notifications: [],
        unreadCount: 0,
        totalAlerts: 0,
      }))
    },
  }
})
