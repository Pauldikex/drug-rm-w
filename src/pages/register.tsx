import { useState, useEffect, useRef } from "react"
import { useNavigate, Link } from "react-router-dom"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useAuthStore } from "@/store/auth-store"
import { registerSchema, type RegisterInput } from "@/lib/validations"
import { Pill, Eye, EyeOff, Loader2, CheckCircle2 } from "lucide-react"

export function RegisterPage() {
  const navigate = useNavigate()
  const { register: registerUser, isLoading, error, clearError } = useAuthStore()
  const [showPassword, setShowPassword] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [countdown, setCountdown] = useState(3)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
  })

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  const onSubmit = async (data: RegisterInput) => {
    clearError()
    try {
      await registerUser(data.email, data.password, data.name)
      setSuccessMessage("Account created successfully!")

      // Start 3-second countdown before redirect
      let count = 3
      setCountdown(count)
      timerRef.current = setInterval(() => {
        count--
        setCountdown(count)
        if (count <= 0) {
          if (timerRef.current) clearInterval(timerRef.current)
          navigate("/")
        }
      }, 1000)
    } catch {
      // error is set in store
    }
  }

  const busy = isLoading || isSubmitting || !!successMessage

  return (
    <div className="flex min-h-svh items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="space-y-1 text-center">
          <div className="mb-2 flex justify-center">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Pill className="size-5" />
            </div>
          </div>
          <CardTitle className="text-xl">Create account</CardTitle>
          <CardDescription>Set up your pharmacy account</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Full name</Label>
              <Input
                id="name"
                type="text"
                placeholder="Dr. Smith"
                {...register("name")}
                autoComplete="name"
                autoFocus
                aria-invalid={!!errors.name}
                disabled={!!successMessage}
              />
              {errors.name && (
                <p className="text-xs text-destructive">{errors.name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="name@pharmacy.com"
                {...register("email")}
                autoComplete="email"
                aria-invalid={!!errors.email}
                disabled={!!successMessage}
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="At least 12 characters"
                  {...register("password")}
                  minLength={12}
                  autoComplete="new-password"
                  className="pr-9"
                  aria-invalid={!!errors.password}
                  disabled={!!successMessage}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {errors.password ? (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              ) : (
                <p className="text-xs text-muted-foreground">Must be at least 12 characters</p>
              )}
            </div>
            {successMessage ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-400">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>
                  {successMessage}{" "}
                  <span className="font-medium">Redirecting in {countdown}s...</span>
                </span>
              </div>
            ) : error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : null}
            <Button type="submit" className="w-full" disabled={busy}>
              {successMessage ? (
                <>
                  <CheckCircle2 className="mr-2 size-4" />
                  Redirecting...
                </>
              ) : busy ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Creating account...
                </>
              ) : (
                "Create account"
              )}
            </Button>
          </form>
        </CardContent>
        <Separator />
        <CardFooter className="justify-center py-3">
          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-foreground hover:text-primary transition-colors">
              Sign in
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  )
}
