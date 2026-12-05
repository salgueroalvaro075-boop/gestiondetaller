import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { NAV } from '../lib/permissions'
import { ROLE_LABELS, WORKSHOP } from '../lib/constants'
import { InstallButton } from './PwaUI'

export function Layout() {
  const { profile, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  if (!profile) return null
  const items = NAV.filter((n) => n.roles.includes(profile.role))

  return (
    <div className="shell">
      <header className="topbar">
        <button className="icon-btn light" onClick={() => setOpen(true)} aria-label="Abrir menú">☰</button>
        <strong className="topbar-title">{WORKSHOP.name}</strong>
      </header>

      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-stripe" aria-hidden="true" />
          <div className="brand-name">{WORKSHOP.name}</div>
          <div className="brand-sub">{WORKSHOP.subtitle}</div>
        </div>
        <nav className="nav" aria-label="Navegación principal">
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              onClick={() => setOpen(false)}
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="who">
            <strong>{profile.full_name || profile.email}</strong>
            <span>{ROLE_LABELS[profile.role]}{profile.specialty ? ` · ${profile.specialty}` : ''}</span>
          </div>
          <InstallButton />
          <button className="btn btn-sm btn-ghost" onClick={() => void signOut()}>Cerrar sesión</button>
        </div>
      </aside>

      <main className="content" key={loc.pathname}>
        <Outlet />
      </main>
    </div>
  )
}
