import type { Role } from '../types'

export const STAFF: Role[] = ['admin', 'jefe_taller']
export const FRONT: Role[] = ['admin', 'jefe_taller', 'recepcionista']
export const ALL: Role[] = ['admin', 'jefe_taller', 'recepcionista', 'tecnico']

export interface NavItem { to: string; label: string; roles: Role[] }

export const NAV: NavItem[] = [
  { to: '/', label: 'Panel de control', roles: ALL },
  { to: '/mis-trabajos', label: 'Mis trabajos', roles: ['tecnico'] },
  { to: '/ordenes', label: 'Órdenes de trabajo', roles: FRONT },
  { to: '/clientes', label: 'Clientes', roles: ALL },
  { to: '/camiones', label: 'Camiones', roles: ALL },
  { to: '/cotizaciones', label: 'Cotizaciones', roles: FRONT },
  { to: '/pagos', label: 'Cobros y pagos', roles: ['admin'] },
  { to: '/documentos', label: 'Documentos', roles: ALL },
  { to: '/historial', label: 'Historiales', roles: FRONT },
  { to: '/reportes', label: 'Reportes', roles: STAFF },
  { to: '/usuarios', label: 'Usuarios', roles: ['admin'] },
  { to: '/perfil', label: 'Mi perfil', roles: ALL },
]

export const can = {
  manageOrders: (r?: Role) => r === 'admin' || r === 'jefe_taller',
  createOrders: (r?: Role) => r === 'admin' || r === 'jefe_taller' || r === 'recepcionista',
  quotes: (r?: Role) => r === 'admin' || r === 'jefe_taller' || r === 'recepcionista',
  payments: (r?: Role) => r === 'admin',
  editClients: (r?: Role) => r === 'admin' || r === 'jefe_taller' || r === 'recepcionista',
}
