import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './hooks/useAuth'
import { UIProvider } from './hooks/useUI'
import { Layout } from './components/Layout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { isConfigured } from './lib/supabase'
import { FRONT, STAFF } from './lib/permissions'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Clients from './pages/Clients'
import Trucks from './pages/Trucks'
import Orders from './pages/Orders'
import OrderDetail from './pages/OrderDetail'
import MyJobs from './pages/MyJobs'
import Quotes from './pages/Quotes'
import QuoteDetail from './pages/QuoteDetail'
import Payments from './pages/Payments'
import Documents from './pages/Documents'
import History from './pages/History'
import Reports from './pages/Reports'
import Users from './pages/Users'
import Profile from './pages/Profile'

export default function App() {
  if (!isConfigured) {
    return (
      <div className="center-screen">
        <div className="card narrow">
          <h2>Falta conectar Supabase</h2>
          <p>
            La aplicación no encontró las variables <strong>VITE_SUPABASE_URL</strong> y <strong>VITE_SUPABASE_ANON_KEY</strong>.
            Agrégalas en Vercel (Settings → Environment Variables) y vuelve a desplegar.
          </p>
        </div>
      </div>
    )
  }
  return (
    <UIProvider>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="clientes" element={<Clients />} />
              <Route path="camiones" element={<Trucks />} />
              <Route path="documentos" element={<Documents />} />
              <Route path="perfil" element={<Profile />} />
              <Route element={<ProtectedRoute roles={['tecnico']} />}>
                <Route path="mis-trabajos" element={<MyJobs />} />
              </Route>
              <Route element={<ProtectedRoute roles={FRONT} />}>
                <Route path="ordenes" element={<Orders />} />
                <Route path="ordenes/:id" element={<OrderDetail />} />
                <Route path="cotizaciones" element={<Quotes />} />
                <Route path="cotizaciones/:id" element={<QuoteDetail />} />
                <Route path="historial" element={<History />} />
              </Route>
              <Route element={<ProtectedRoute roles={STAFF} />}>
                <Route path="reportes" element={<Reports />} />
              </Route>
              <Route element={<ProtectedRoute roles={['admin']} />}>
                <Route path="pagos" element={<Payments />} />
                <Route path="usuarios" element={<Users />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </UIProvider>
  )
}
