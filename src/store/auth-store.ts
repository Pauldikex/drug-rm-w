import { create } from "zustand"
import { api } from "@/lib/api"

export interface User {
  id: string
  email: string
  name: string
  role: "admin" | "pharmacist"
}

interface AuthState {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  error: string | null

  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, name: string) => Promise<void>
  logout: () => Promise<void>
  checkAuth: () => Promise<void>
  clearError: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  error: null,

  login: async (email, password) => {
    set({ isLoading: true, error: null })
    try {
      const { user } = await api.auth.login(email, password)
      set({ user: user as User, isAuthenticated: true, isLoading: false })
    } catch (err) {
      set({ error: (err as Error).message, isLoading: false })
      throw err
    }
  },

  register: async (email, password, name) => {
    set({ isLoading: true, error: null })
    try {
      const { user } = await api.auth.register(email, password, name)
      set({ user: user as User, isAuthenticated: true, isLoading: false })
    } catch (err) {
      set({ error: (err as Error).message, isLoading: false })
      throw err
    }
  },

  logout: async () => {
    set({ isLoading: true })
    try {
      await api.auth.logout()
      set({ user: null, isAuthenticated: false, isLoading: false, error: null })
    } catch {
      set({ user: null, isAuthenticated: false, isLoading: false, error: null })
    }
  },

  checkAuth: async () => {
    set({ isLoading: true })
    try {
      const { user } = await api.auth.me()
      set({ user: user as User, isAuthenticated: true, isLoading: false })
    } catch {
      set({ user: null, isAuthenticated: false, isLoading: false })
    }
  },

  clearError: () => set({ error: null }),
}))
