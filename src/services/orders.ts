import { supabase } from '../lib/supabase'
import { check } from '../lib/errors'
import type {
  MyAssignment, OrderStatus, Part, Priority, Profile, RepairReport, WorkAssignment, WorkItem, WorkOrder,
} from '../types'

const ORDER_SELECT =
  '*, client:clients(name, phone), truck:trucks(plate, brand, model, year, truck_type), creator:profiles!created_by(full_name)'

export async function listOrders(): Promise<WorkOrder[]> {
  const { data, error } = await supabase
    .from('work_orders')
    .select('*, client:clients(name), truck:trucks(plate, brand, model)')
    .order('order_number', { ascending: false })
    .limit(1000)
  check(error)
  return (data ?? []) as WorkOrder[]
}

export async function listOrdersByTruck(truckId: string): Promise<WorkOrder[]> {
  const { data, error } = await supabase
    .from('work_orders')
    .select('*, client:clients(name), truck:trucks(plate, brand, model)')
    .eq('truck_id', truckId)
    .order('order_number', { ascending: false })
  check(error)
  return (data ?? []) as WorkOrder[]
}

export async function listOrdersByClient(clientId: string): Promise<WorkOrder[]> {
  const { data, error } = await supabase
    .from('work_orders')
    .select('*, client:clients(name), truck:trucks(plate, brand, model)')
    .eq('client_id', clientId)
    .order('order_number', { ascending: false })
  check(error)
  return (data ?? []) as WorkOrder[]
}

export async function getOrder(id: string): Promise<WorkOrder> {
  const { data, error } = await supabase.from('work_orders').select(ORDER_SELECT).eq('id', id).single()
  check(error)
  return data as WorkOrder
}

export async function findOrderByNumber(n: number): Promise<WorkOrder | null> {
  const { data, error } = await supabase.from('work_orders').select(ORDER_SELECT).eq('order_number', n).maybeSingle()
  check(error)
  return (data as WorkOrder | null) ?? null
}

export interface OrderInput {
  client_id: string
  truck_id: string
  entry_date: string
  entry_mileage: number | null
  reported_problem: string
  initial_diagnosis: string | null
  priority: Priority
  estimated_delivery: string | null
  notes: string | null
}

export async function createOrder(input: OrderInput): Promise<WorkOrder> {
  const { data, error } = await supabase.from('work_orders').insert(input).select().single()
  check(error)
  return data as WorkOrder
}

export async function updateOrder(id: string, input: Partial<OrderInput>): Promise<void> {
  const { error } = await supabase.from('work_orders').update(input).eq('id', id)
  check(error)
}

export async function setOrderStatus(id: string, status: OrderStatus): Promise<void> {
  const { error } = await supabase.from('work_orders').update({ status }).eq('id', id)
  check(error)
}

// ---------- Trabajos individuales ----------
export async function listItems(orderId: string): Promise<WorkItem[]> {
  const { data, error } = await supabase
    .from('work_items')
    .select('*, assignments:work_assignments(*, technician:profiles!technician_id(full_name, specialty))')
    .eq('order_id', orderId)
    .order('created_at')
  check(error)
  return (data ?? []) as WorkItem[]
}

export interface ItemInput {
  description: string
  priority: Priority
  price: number | null
  notes: string | null
  result?: string | null
}

export async function createItem(orderId: string, input: ItemInput): Promise<string> {
  const { data, error } = await supabase.from('work_items').insert({ ...input, order_id: orderId }).select('id').single()
  check(error)
  return (data as { id: string }).id
}

export async function updateItem(id: string, input: Partial<ItemInput>): Promise<void> {
  const { error } = await supabase.from('work_items').update(input).eq('id', id)
  check(error)
}

// ---------- Asignaciones ----------
export async function assignTechnician(itemId: string, technicianId: string): Promise<void> {
  const { error } = await supabase.from('work_assignments').insert({ work_item_id: itemId, technician_id: technicianId })
  check(error)
}

export async function removeAssignment(id: string): Promise<void> {
  const { error } = await supabase.from('work_assignments').update({ is_active: false }).eq('id', id)
  check(error)
}

export async function returnForCorrection(itemId: string): Promise<void> {
  const { error } = await supabase
    .from('work_assignments')
    .update({ status: 'rechazado' })
    .eq('work_item_id', itemId)
    .eq('is_active', true)
  check(error)
}

// Cualquier usuario activo puede asignarse a un trabajo (administrador, jefe, recepcionista o técnico)
export async function listAssignable(): Promise<(Profile & { pending: number })[]> {
  const { data: people, error } = await supabase
    .from('profiles').select('*').eq('is_active', true).order('full_name')
  check(error)
  const { data: act, error: e2 } = await supabase
    .from('work_assignments').select('technician_id, status').eq('is_active', true).neq('status', 'finalizado')
  check(e2)
  const counts = new Map<string, number>()
  for (const a of (act ?? []) as { technician_id: string }[]) counts.set(a.technician_id, (counts.get(a.technician_id) ?? 0) + 1)
  return ((people ?? []) as Profile[]).map((t) => ({ ...t, pending: counts.get(t.id) ?? 0 }))
}

// ---------- Mis trabajos (técnico) ----------
export async function listMyAssignments(): Promise<MyAssignment[]> {
  const { data, error } = await supabase.rpc('my_assignments')
  check(error)
  return (data ?? []) as MyAssignment[]
}

export async function updateMyAssignment(
  id: string,
  input: { status: WorkAssignment['status']; technician_notes: string | null; result: string | null },
): Promise<void> {
  const { error } = await supabase.from('work_assignments').update(input).eq('id', id)
  check(error)
}

// ---------- Repuestos ----------
export async function listPartsByOrder(orderId: string): Promise<Part[]> {
  const { data, error } = await supabase
    .from('parts_used')
    .select('*, technician:profiles!technician_id(full_name), item:work_items(description)')
    .eq('order_id', orderId)
    .order('created_at')
  check(error)
  return (data ?? []) as Part[]
}

export async function listPartsByItem(itemId: string): Promise<Part[]> {
  const { data, error } = await supabase
    .from('parts_used')
    .select('*, technician:profiles!technician_id(full_name)')
    .eq('work_item_id', itemId)
    .order('created_at')
  check(error)
  return (data ?? []) as Part[]
}

// Administración / jefe de taller: con precios
export interface PartInput { description: string; quantity: number; unit_price: number | null }

export async function addPart(itemId: string, input: PartInput): Promise<void> {
  // order_id lo completa la base de datos a partir del trabajo
  const { error } = await supabase.from('parts_used').insert({ ...input, work_item_id: itemId })
  check(error)
}

export async function updatePart(id: string, input: PartInput): Promise<void> {
  const { error } = await supabase.from('parts_used').update(input).eq('id', id)
  check(error)
}

export async function deletePart(id: string): Promise<void> {
  const { error } = await supabase.from('parts_used').delete().eq('id', id)
  check(error)
}

// Quien ejecuta el trabajo: solo descripción y cantidad, sin precios
export async function listMyParts(itemId: string): Promise<Part[]> {
  const { data, error } = await supabase.rpc('my_parts', { p_item: itemId })
  check(error)
  return ((data ?? []) as { id: string; description: string; quantity: number; technician_id: string | null; technician_name: string | null; created_at: string }[])
    .map((r) => ({
      id: r.id, order_id: '', work_item_id: itemId, technician_id: r.technician_id,
      description: r.description, quantity: Number(r.quantity), unit_price: null, amount: 0,
      created_at: r.created_at, technician: r.technician_name ? { full_name: r.technician_name } : null,
    }))
}

export async function addMyPart(itemId: string, description: string, quantity: number): Promise<void> {
  const { error } = await supabase.rpc('add_my_part', { p_item: itemId, p_description: description, p_quantity: quantity })
  check(error)
}

export async function updateMyPart(partId: string, description: string, quantity: number): Promise<void> {
  const { error } = await supabase.rpc('update_my_part', { p_part: partId, p_description: description, p_quantity: quantity })
  check(error)
}

// Suma unidades a un repuesto ya anotado (5 + 3 = 8). Sirve para todos los roles.
export async function addPartQuantity(partId: string, extra: number): Promise<number> {
  const { data, error } = await supabase.rpc('add_part_quantity', { p_part: partId, p_extra: extra })
  check(error)
  return Number(data)
}

// ---------- Informe de reparación ----------
export async function getReport(orderId: string): Promise<RepairReport | null> {
  const { data, error } = await supabase.from('repair_reports').select('*').eq('order_id', orderId).maybeSingle()
  check(error)
  return (data as RepairReport | null) ?? null
}

export async function saveReport(
  orderId: string,
  input: { diagnosis_performed: string | null; final_observations: string | null; recommendations: string | null; completed_date: string | null },
): Promise<RepairReport> {
  const { data, error } = await supabase
    .from('repair_reports')
    .upsert({ ...input, order_id: orderId }, { onConflict: 'order_id' })
    .select()
    .single()
  check(error)
  return data as RepairReport
}
