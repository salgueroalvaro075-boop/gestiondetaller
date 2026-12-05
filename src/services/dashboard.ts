import { supabase } from '../lib/supabase'
import { check } from '../lib/errors'
import type { Role } from '../types'

export interface DashboardData {
  orders: Record<string, number>
  items: Record<string, number>
  perTech: { name: string; pending: number; inProgress: number; done: number }[]
  quotes: Record<string, number>
  quotesApprovedTotal: number
  paymentsTotal: number
  balanceTotal: number
  mine: Record<string, number>
}

function tally(rows: { status: string }[]): Record<string, number> {
  const r: Record<string, number> = {}
  for (const x of rows) r[x.status] = (r[x.status] ?? 0) + 1
  return r
}

export async function loadDashboard(role: Role): Promise<DashboardData> {
  const d: DashboardData = {
    orders: {}, items: {}, perTech: [], quotes: {}, quotesApprovedTotal: 0, paymentsTotal: 0, balanceTotal: 0, mine: {},
  }

  if (role === 'tecnico') {
    const { data, error } = await supabase.rpc('my_assignments')
    check(error)
    d.mine = tally(((data ?? []) as { assignment_status: string }[]).map((x) => ({ status: x.assignment_status })))
    return d
  }

  const { data: o, error: e1 } = await supabase.from('work_orders').select('status')
  check(e1)
  d.orders = tally((o ?? []) as { status: string }[])

  const { data: q, error: e2 } = await supabase.from('quotes').select('status, total')
  check(e2)
  d.quotes = tally((q ?? []) as { status: string }[])
  d.quotesApprovedTotal = ((q ?? []) as { status: string; total: number }[])
    .filter((x) => x.status === 'aprobada').reduce((s, x) => s + Number(x.total), 0)

  if (role === 'admin' || role === 'jefe_taller') {
    const { data: i, error: e3 } = await supabase.from('work_items').select('status')
    check(e3)
    d.items = tally((i ?? []) as { status: string }[])

    const { data: a, error: e4 } = await supabase
      .from('work_assignments')
      .select('technician_id, status, technician:profiles!technician_id(full_name)')
      .eq('is_active', true)
    check(e4)
    const map = new Map<string, { name: string; pending: number; inProgress: number; done: number }>()
    for (const row of (a ?? []) as unknown as { technician_id: string; status: string; technician: { full_name: string } | null }[]) {
      const cur = map.get(row.technician_id) ?? { name: row.technician?.full_name ?? '—', pending: 0, inProgress: 0, done: 0 }
      if (row.status === 'finalizado') cur.done++
      else if (row.status === 'en_proceso') cur.inProgress++
      else cur.pending++
      map.set(row.technician_id, cur)
    }
    d.perTech = [...map.values()].sort((x, y) => x.name.localeCompare(y.name))
  }

  if (role === 'admin') {
    const { data: p, error: e5 } = await supabase.from('payments').select('amount')
    check(e5)
    d.paymentsTotal = ((p ?? []) as { amount: number }[]).reduce((s, x) => s + Number(x.amount), 0)
    const { data: b, error: e6 } = await supabase.from('order_balances').select('balance').gt('approved_total', 0)
    check(e6)
    d.balanceTotal = ((b ?? []) as { balance: number }[]).reduce((s, x) => s + Math.max(0, Number(x.balance)), 0)
  }
  return d
}
