import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { Spinner } from './ui'
import type { Role } from '../types'

export function ProtectedRoute({ roles }: { roles?: Role[] }) {
  const { session, profile, loading, signOut } = useAuth()
  if (loading) return <div className="center-screen"><Spinner /></div>
  if (!session) return <Navigate to="/login" replace />
  if (!profile || !profile.is_active) {
    return (
      <div className="center-screen">
        <div className="card narrow">
          <h2>Cuenta no disponible</h2>
          <p>
            {profile ? 'Tu cuenta está desactivada.' : 'Tu usuario todavía no tiene un perfil en el sistema.'}{' '}
            Comunícate con el administrador.
          </p>
          <button className="btn" onClick={() => void signOut()}>Cerrar sesión</button>
        </div>
      </div>
    )
  }
  if (roles && !roles.includes(profile.role)) return <Navigate to="/" replace />
  return <Outlet />
}
