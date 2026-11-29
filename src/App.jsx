import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { OfflineProvider } from './context/OfflineContext'
import ErrorBoundary from './components/ErrorBoundary'
import Layout from './components/Layout'
import Login from './pages/Login'
import Panel from './pages/Panel'
import Compras from './pages/Compras'
import Ventas from './pages/Ventas'
import Inventario from './pages/Inventario'
import Fondos from './pages/Fondos'
import BloqueoBiometrico from './components/BloqueoBiometrico'

// Reportes (y recharts) se cargan solo cuando se abren, para que la app
// arranque rápido en el celular. Si el chunk falla, el ErrorBoundary del Layout lo captura.
const Reportes = lazy(() => import('./pages/Reportes'))

function PantallaCargando() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3">
      <span className="flex h-14 w-14 animate-pulse items-center justify-center rounded-2xl bg-brand-500 text-2xl">
        🍗
      </span>
      <p className="text-sm font-medium text-slate-500">Cargando Foxpatata…</p>
    </div>
  )
}

function RutaProtegida({ children }) {
  const { session, cargando } = useAuth()
  if (cargando) return <PantallaCargando />
  if (!session) return <Navigate to="/login" replace />
  return children
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <OfflineProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route
                element={
                  <RutaProtegida>
                    <Layout />
                  </RutaProtegida>
                }
              >
                <Route index element={<Panel />} />
                <Route path="/compras" element={<Compras />} />
                <Route path="/ventas" element={<Ventas />} />
                <Route path="/inventario" element={<Inventario />} />
                <Route path="/fondos" element={<Fondos />} />
                <Route
                  path="/reportes"
                  element={
                    <Suspense
                      fallback={
                        <p className="py-10 text-center text-sm text-slate-500">
                          Cargando reportes…
                        </p>
                      }
                    >
                      <Reportes />
                    </Suspense>
                  }
                />
                <Route
                  element={
                    <RutaProtegida>
                      <BloqueoBiometrico>
                        <Layout />
                      </BloqueoBiometrico>
                    </RutaProtegida>
                  }
                ></Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </OfflineProvider>
      </AuthProvider>
    </ErrorBoundary>
  )
}
