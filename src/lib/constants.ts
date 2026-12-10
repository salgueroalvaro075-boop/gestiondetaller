import type {
  AssignmentStatus, DocType, ItemStatus, OrderStatus, PaymentMethod, Priority, QuoteStatus, Role,
} from '../types'

// Datos del taller que aparecen en el informe PDF. Cámbialos aquí si lo necesitas.
export const WORKSHOP = {
  name: 'Taller de Reparación de Camiones',
  subtitle: 'Mecánica pesada y diagnóstico',
  address: '',
  phone: '',
}

export const CURRENCY = 'Bs'

// Supabase exige un correo para cada cuenta. Para quien entra con "ID de usuario",
// el sistema arma por detrás  id@LOGIN_DOMAIN  (nunca se muestra ni se envían correos).
// Si Supabase rechazara este dominio, cambia solo esta línea por otro dominio real.
export const LOGIN_DOMAIN = 'gmail.com'

export const TRUCK_BRANDS = ['Volvo', 'Volvo VN', 'Renault', 'Otros']

export type Tone = 'gray' | 'blue' | 'amber' | 'green' | 'red' | 'violet'

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrador',
  jefe_taller: 'Jefe de taller',
  recepcionista: 'Recepcionista',
  tecnico: 'Técnico',
}

export const SPECIALTIES = [
  'Mecánica general', 'Motores diésel', 'Electricidad', 'Frenos', 'Transmisión',
  'Suspensión', 'Sistema hidráulico', 'Diagnóstico electrónico',
]

export const PRIORITY_LABELS: Record<Priority, string> = {
  baja: 'Baja', media: 'Media', alta: 'Alta', urgente: 'Urgente',
}
export const PRIORITY_TONE: Record<Priority, Tone> = {
  baja: 'gray', media: 'blue', alta: 'amber', urgente: 'red',
}

export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: Tone }> = {
  pendiente_planificacion: { label: 'Pendiente de planificación', tone: 'gray' },
  en_diagnostico: { label: 'En diagnóstico', tone: 'blue' },
  pendiente_autorizacion: { label: 'Pendiente de autorización', tone: 'violet' },
  en_reparacion: { label: 'En reparación', tone: 'amber' },
  en_espera_repuestos: { label: 'En espera de repuestos', tone: 'violet' },
  en_revision_final: { label: 'En revisión final', tone: 'blue' },
  finalizada: { label: 'Finalizada', tone: 'green' },
  entregada: { label: 'Entregada', tone: 'green' },
  cancelada: { label: 'Cancelada', tone: 'red' },
}
export const ORDER_STATUS_KEYS = Object.keys(ORDER_STATUS) as OrderStatus[]

export const ITEM_STATUS: Record<ItemStatus, { label: string; tone: Tone }> = {
  pendiente_asignacion: { label: 'Pendiente de asignación', tone: 'gray' },
  asignado: { label: 'Asignado', tone: 'blue' },
  en_proceso: { label: 'En proceso', tone: 'amber' },
  en_espera: { label: 'En espera', tone: 'violet' },
  finalizado: { label: 'Finalizado', tone: 'green' },
  rechazado: { label: 'Devuelto para corrección', tone: 'red' },
}

export const ASSIGNMENT_STATUS: Record<AssignmentStatus, { label: string; tone: Tone }> = {
  asignado: { label: 'Asignado', tone: 'blue' },
  en_proceso: { label: 'En proceso', tone: 'amber' },
  en_espera: { label: 'En espera', tone: 'violet' },
  finalizado: { label: 'Finalizado', tone: 'green' },
  rechazado: { label: 'Devuelto para corrección', tone: 'red' },
}

export const QUOTE_STATUS: Record<QuoteStatus, { label: string; tone: Tone }> = {
  borrador: { label: 'Borrador', tone: 'gray' },
  enviada: { label: 'Enviada', tone: 'blue' },
  aprobada: { label: 'Aprobada', tone: 'green' },
  rechazada: { label: 'Rechazada', tone: 'red' },
}

export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  efectivo: 'Efectivo', transferencia: 'Transferencia', tarjeta: 'Tarjeta',
  cheque: 'Cheque', deposito: 'Depósito', otro: 'Otro',
}

export const DOC_TYPES: Record<DocType, string> = {
  tecnico: 'Documento técnico', manual: 'Manual', pdf: 'Archivo PDF', orden: 'Documento de la orden', otro: 'Otro',
}

export const TRUCK_TYPES = ['Tractocamión', 'Camión rígido', 'Volqueta', 'Cisterna', 'Furgón', 'Plataforma', 'Otro']
