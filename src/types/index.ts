export type Role = 'admin' | 'jefe_taller' | 'recepcionista' | 'tecnico'
export type Priority = 'baja' | 'media' | 'alta' | 'urgente'
export type OrderStatus =
  | 'pendiente_planificacion' | 'en_diagnostico' | 'pendiente_autorizacion' | 'en_reparacion'
  | 'en_espera_repuestos' | 'en_revision_final' | 'finalizada' | 'entregada' | 'cancelada'
export type ItemStatus = 'pendiente_asignacion' | 'asignado' | 'en_proceso' | 'en_espera' | 'finalizado' | 'rechazado'
export type AssignmentStatus = 'asignado' | 'en_proceso' | 'en_espera' | 'finalizado' | 'rechazado'
export type QuoteStatus = 'borrador' | 'enviada' | 'aprobada' | 'rechazada'
export type PaymentMethod = 'efectivo' | 'transferencia' | 'tarjeta' | 'cheque' | 'deposito' | 'otro'
export type DocType = 'tecnico' | 'manual' | 'pdf' | 'orden' | 'otro'

export interface Profile {
  id: string
  full_name: string
  email: string | null
  role: Role
  specialty: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Client {
  id: string
  name: string
  document_id: string | null
  phone: string | null
  email: string | null
  address: string | null
  notes: string | null
  created_by: string | null
  created_at: string
  creator?: { full_name: string } | null
}

export interface Truck {
  id: string
  client_id: string
  plate: string
  brand: string
  model: string
  year: number | null
  truck_type: string | null
  mileage: number | null
  notes: string | null
  created_at: string
  client?: { name: string } | null
}

export interface WorkOrder {
  id: string
  order_number: number
  entry_date: string
  client_id: string
  truck_id: string
  entry_mileage: number | null
  reported_problem: string
  initial_diagnosis: string | null
  priority: Priority
  estimated_delivery: string | null
  status: OrderStatus
  notes: string | null
  finished_at: string | null
  delivered_at: string | null
  created_at: string
  client?: { name: string; document_id?: string | null; phone?: string | null; email?: string | null; address?: string | null } | null
  truck?: { plate: string; brand: string; model: string; year?: number | null; truck_type?: string | null } | null
  creator?: { full_name: string } | null
}

export interface Technician { full_name: string; specialty: string | null }

export interface WorkAssignment {
  id: string
  work_item_id: string
  technician_id: string
  status: AssignmentStatus
  assigned_at: string
  started_at: string | null
  finished_at: string | null
  technician_notes: string | null
  result: string | null
  is_active: boolean
  removed_at: string | null
  technician?: Technician | null
}

export interface WorkItem {
  id: string
  order_id: string
  description: string
  specialty: string | null
  priority: Priority
  status: ItemStatus
  estimated_date: string | null
  notes: string | null
  result: string | null
  finished_at: string | null
  created_at: string
  assignments?: WorkAssignment[]
  order?: { order_number: number } | null
}

export interface MyAssignment {
  assignment_id: string
  work_item_id: string
  order_id: string
  order_number: number
  plate: string
  brand: string
  model: string
  truck_type: string | null
  truck_year: number | null
  item_description: string
  item_specialty: string | null
  item_priority: Priority
  item_status: ItemStatus
  item_notes: string | null
  item_estimated_date: string | null
  assignment_status: AssignmentStatus
  assigned_at: string
  started_at: string | null
  finished_at: string | null
  technician_notes: string | null
  result: string | null
}

export interface Part {
  id: string
  order_id: string
  work_item_id: string
  technician_id: string | null
  description: string
  quantity: number
  unit_price: number | null
  amount: number
  created_at: string
  technician?: { full_name: string } | null
  item?: { description: string } | null
}

export interface Quote {
  id: string
  quote_number: number
  order_id: string
  status: QuoteStatus
  labor_subtotal: number
  parts_subtotal: number
  total: number
  notes: string | null
  created_at: string
  order?: { order_number: number; client?: { name: string } | null; truck?: { plate: string } | null } | null
}

export interface QuoteItem {
  id: string
  quote_id: string
  item_type: 'mano_obra' | 'repuesto'
  description: string
  quantity: number
  unit_price: number
  amount: number
}

export interface Payment {
  id: string
  order_id: string
  payment_date: string
  amount: number
  method: PaymentMethod
  reference: string | null
  notes: string | null
  created_at: string
  order?: { order_number: number } | null
  creator?: { full_name: string } | null
}

export interface Attachment {
  id: string
  order_id: string | null
  work_item_id: string | null
  doc_type: DocType
  file_name: string
  storage_path: string
  mime_type: string | null
  size_bytes: number | null
  description: string | null
  created_at: string
  order?: { order_number: number } | null
  uploader?: { full_name: string } | null
}

export interface RepairReport {
  id: string
  order_id: string
  diagnosis_performed: string | null
  final_observations: string | null
  recommendations: string | null
  completed_date: string | null
}

export interface OrderBalance {
  order_id: string
  order_number: number
  client_id: string
  approved_total: number
  paid_total: number
  balance: number
}
