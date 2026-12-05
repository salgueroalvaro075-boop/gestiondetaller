import { supabase } from '../lib/supabase'
import { check } from '../lib/errors'
import type { OrderBalance, Payment, PaymentMethod } from '../types'

export async function listPayments(orderId?: string): Promise<Payment[]> {
  let q = supabase
    .from('payments')
    .select('*, order:work_orders(order_number), creator:profiles!created_by(full_name)')
    .order('payment_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1000)
  if (orderId) q = q.eq('order_id', orderId)
  const { data, error } = await q
  check(error)
  return (data ?? []) as Payment[]
}

export interface PaymentInput {
  order_id: string
  payment_date: string
  amount: number
  method: PaymentMethod
  reference: string | null
  notes: string | null
}

export async function createPayment(input: PaymentInput): Promise<void> {
  const { error } = await supabase.from('payments').insert(input)
  check(error)
}

export async function listBalances(): Promise<OrderBalance[]> {
  const { data, error } = await supabase
    .from('order_balances')
    .select('*')
    .gt('approved_total', 0)
    .order('order_number', { ascending: false })
    .limit(1000)
  check(error)
  return ((data ?? []) as OrderBalance[]).map((b) => ({
    ...b,
    approved_total: Number(b.approved_total),
    paid_total: Number(b.paid_total),
    balance: Number(b.balance),
  }))
}

export async function getBalance(orderId: string): Promise<OrderBalance | null> {
  const { data, error } = await supabase.from('order_balances').select('*').eq('order_id', orderId).maybeSingle()
  check(error)
  if (!data) return null
  const b = data as OrderBalance
  return { ...b, approved_total: Number(b.approved_total), paid_total: Number(b.paid_total), balance: Number(b.balance) }
}
