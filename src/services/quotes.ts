import { supabase } from '../lib/supabase'
import { check } from '../lib/errors'
import type { Quote, QuoteItem, QuoteStatus } from '../types'

export async function listQuotes(): Promise<Quote[]> {
  const { data, error } = await supabase
    .from('quotes')
    .select('*, order:work_orders(order_number, client:clients(name), truck:trucks(plate))')
    .order('quote_number', { ascending: false })
    .limit(1000)
  check(error)
  return (data ?? []) as Quote[]
}

export async function listQuotesByOrder(orderId: string): Promise<Quote[]> {
  const { data, error } = await supabase.from('quotes').select('*').eq('order_id', orderId).order('quote_number')
  check(error)
  return (data ?? []) as Quote[]
}

export async function getQuote(id: string): Promise<Quote> {
  const { data, error } = await supabase
    .from('quotes')
    .select('*, order:work_orders(order_number, client:clients(name), truck:trucks(plate))')
    .eq('id', id)
    .single()
  check(error)
  return data as Quote
}

export async function createQuote(orderId: string, notes: string | null): Promise<Quote> {
  const { data, error } = await supabase.from('quotes').insert({ order_id: orderId, notes }).select().single()
  check(error)
  return data as Quote
}

export async function updateQuote(id: string, input: { status?: QuoteStatus; notes?: string | null }): Promise<void> {
  const { error } = await supabase.from('quotes').update(input).eq('id', id)
  check(error)
}

export async function listQuoteItems(quoteId: string): Promise<QuoteItem[]> {
  const { data, error } = await supabase.from('quote_items').select('*').eq('quote_id', quoteId).order('created_at')
  check(error)
  return (data ?? []) as QuoteItem[]
}

export interface QuoteItemInput {
  item_type: 'mano_obra' | 'repuesto'
  description: string
  quantity: number
  unit_price: number
}

export async function addQuoteItem(quoteId: string, input: QuoteItemInput): Promise<void> {
  const { error } = await supabase.from('quote_items').insert({ ...input, quote_id: quoteId })
  check(error)
}

export async function updateQuoteItem(id: string, input: QuoteItemInput): Promise<void> {
  const { error } = await supabase.from('quote_items').update(input).eq('id', id)
  check(error)
}

export async function deleteQuoteItem(id: string): Promise<void> {
  const { error } = await supabase.from('quote_items').delete().eq('id', id)
  check(error)
}
