import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router-dom"
import { Toaster } from "sonner"

import "./index.css"
import App from "./App.tsx"
import { ThemeProvider } from "@/components/theme-provider.tsx"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <App />
        <Toaster
          position="top-right"
          richColors
          closeButton
          duration={5000}
          visibleToasts={5}
          toastOptions={{
            style: { fontSize: "0.875rem" },
          }}
        />
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>,
)
